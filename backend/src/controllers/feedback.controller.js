const { createHash } = require('crypto');
const { Analysis, AnalysisFeedback, User } = require('../models');

const COMMENT_MAX_LENGTH = 1000;

function hashDescription(description) {
    return createHash('sha256').update(description, 'utf8').digest('hex');
}

/**
 * Retrouve l'analyse si l'utilisateur y a accès
 * (mêmes règles que l'historique : auteur ou super_admin).
 */
async function findAccessibleAnalysis(req, res) {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({
            success: false,
            message: 'Identifiant d’analyse invalide.'
        });
        return null;
    }

    const where = { id };

    if (req.user.role !== 'super_admin') {
        where.userId = req.user.id;
    }

    const analysis = await Analysis.findOne({ where });

    if (!analysis) {
        res.status(404).json({
            success: false,
            message: 'Analyse introuvable.'
        });
        return null;
    }

    return analysis;
}

/**
 * Descriptions réellement évaluées par le modèle pour cette analyse.
 */
function analysisDescriptions(analysis) {
    const results = analysis.results?.response?.results;

    if (!Array.isArray(results)) {
        return [];
    }

    return results.map(result => result.description);
}

function formatFeedback(feedback, currentUser) {
    return {
        id: feedback.id,
        description: feedback.description,
        verdict: feedback.verdict,
        comment: feedback.comment,
        createdAt: feedback.createdAt,
        updatedAt: feedback.updatedAt,
        userId: feedback.userId,
        user: feedback.user
            ? {
                id: feedback.user.id,
                nom: feedback.user.nom,
                prenom: feedback.user.prenom
            }
            : null,
        isMine: feedback.userId === currentUser.id
    };
}

/**
 * GET /api/history/:id/feedback
 * Tous les avis donnés sur une analyse (les siens et ceux des autres experts).
 */
async function getFeedback(req, res) {
    try {
        const analysis = await findAccessibleAnalysis(req, res);

        if (!analysis) {
            return;
        }

        const feedbacks = await AnalysisFeedback.findAll({
            where: { analysisId: analysis.id },
            include: [
                {
                    model: User,
                    as: 'user',
                    attributes: ['id', 'nom', 'prenom']
                }
            ],
            order: [['createdAt', 'ASC']]
        });

        return res.status(200).json({
            success: true,
            total: feedbacks.length,
            verdicts: AnalysisFeedback.VERDICTS,
            feedbacks: feedbacks.map(feedback => formatFeedback(feedback, req.user))
        });

    } catch (error) {
        console.error('Erreur récupération avis :', error.message);

        return res.status(500).json({
            success: false,
            message: 'Impossible de récupérer les avis de cette analyse.'
        });
    }
}

/**
 * PUT /api/history/:id/feedback
 * Crée ou remplace l'avis de l'utilisateur connecté sur une description.
 * Corps : { description, verdict, comment? }
 */
async function saveFeedback(req, res) {
    try {
        const analysis = await findAccessibleAnalysis(req, res);

        if (!analysis) {
            return;
        }

        const { description, verdict } = req.body;
        let { comment } = req.body;

        if (typeof description !== 'string' || !description) {
            return res.status(400).json({
                success: false,
                message: 'La description évaluée est obligatoire.'
            });
        }

        if (!analysisDescriptions(analysis).includes(description)) {
            return res.status(400).json({
                success: false,
                message: 'Cette description ne fait pas partie des résultats de l’analyse.'
            });
        }

        if (!AnalysisFeedback.VERDICTS.includes(verdict)) {
            return res.status(400).json({
                success: false,
                message: 'Avis invalide : pertinent, non_pertinent ou incertain.'
            });
        }

        if (comment !== undefined && comment !== null && typeof comment !== 'string') {
            return res.status(400).json({
                success: false,
                message: 'Le commentaire doit être un texte.'
            });
        }

        comment = typeof comment === 'string' ? comment.trim() || null : null;

        if (comment && comment.length > COMMENT_MAX_LENGTH) {
            return res.status(400).json({
                success: false,
                message: `Le commentaire ne doit pas dépasser ${COMMENT_MAX_LENGTH} caractères.`
            });
        }

        const key = {
            analysisId: analysis.id,
            userId: req.user.id,
            descriptionHash: hashDescription(description)
        };

        let feedback = await AnalysisFeedback.findOne({ where: key });
        const created = !feedback;

        if (created) {
            feedback = await AnalysisFeedback.create({
                ...key,
                description,
                verdict,
                comment
            });
        } else {
            await feedback.update({ verdict, comment });
        }

        feedback.user = req.user;

        return res.status(created ? 201 : 200).json({
            success: true,
            message: created ? 'Avis enregistré.' : 'Avis modifié.',
            feedback: formatFeedback(feedback, req.user)
        });

    } catch (error) {
        console.error('Erreur enregistrement avis :', error.message);

        return res.status(500).json({
            success: false,
            message: 'Impossible d’enregistrer cet avis.'
        });
    }
}

/**
 * DELETE /api/history/:id/feedback
 * Retire l'avis de l'utilisateur connecté sur une description.
 * Corps : { description }
 */
async function deleteFeedback(req, res) {
    try {
        const analysis = await findAccessibleAnalysis(req, res);

        if (!analysis) {
            return;
        }

        const { description } = req.body || {};

        if (typeof description !== 'string' || !description) {
            return res.status(400).json({
                success: false,
                message: 'La description évaluée est obligatoire.'
            });
        }

        const deleted = await AnalysisFeedback.destroy({
            where: {
                analysisId: analysis.id,
                userId: req.user.id,
                descriptionHash: hashDescription(description)
            }
        });

        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: 'Aucun avis à retirer pour cette description.'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Avis retiré.'
        });

    } catch (error) {
        console.error('Erreur suppression avis :', error.message);

        return res.status(500).json({
            success: false,
            message: 'Impossible de retirer cet avis.'
        });
    }
}

module.exports = {
    getFeedback,
    saveFeedback,
    deleteFeedback
};
