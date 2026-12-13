const { ExperimentalCase, Analysis } = require('../models');
const { randomUUID } = require('crypto');

/**
 * Filtre les cas selon le rôle de l'utilisateur connecté.
 * Le super_admin peut accéder à tous les cas.
 */
function getOwnershipFilter(user) {
    if (user.role === 'super_admin') {
        return {};
    }

    return {
        userId: user.id
    };
}


/**
 * Crée un nouveau cas expérimental.
 */
async function createCase(req, res) {
    try {
        const { title, description, observations } = req.body;

        if (!title || !title.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Le titre du cas est obligatoire.'
            });
        }

        // Génération automatique d'un code anonyme
        const caseCode = `CASE-${randomUUID()
            .slice(0, 8)
            .toUpperCase()}`;

        const experimentalCase = await ExperimentalCase.create({
            caseCode,
            title: title.trim(),
            description: description?.trim() || null,
            observations: observations?.trim() || null,
            userId: req.user.id
        });

        return res.status(201).json({
            success: true,
            message: 'Cas expérimental créé avec succès.',
            experimentalCase
        });

    } catch (error) {
        console.error('Erreur création cas :', error.message);

        return res.status(500).json({
            success: false,
            message: 'Impossible de créer le cas expérimental.'
        });
    }
}

/**
 * Récupère les cas expérimentaux accessibles à l'utilisateur.
 */
async function getCases(req, res) {
    try {
        const cases = await ExperimentalCase.findAll({
            where: getOwnershipFilter(req.user),

            include: [
                {
                    model: Analysis,
                    as: 'analyses',
                    attributes: ['id'],
                    required: false
                }
            ],

            order: [
                ['createdAt', 'DESC']
            ]
        });

        const formattedCases = cases.map((item) => {
            const experimentalCase = item.toJSON();

            return {
                ...experimentalCase,
                totalAnalyses: experimentalCase.analyses.length,
                analyses: undefined
            };
        });

        return res.status(200).json({
            success: true,
            total: formattedCases.length,
            cases: formattedCases
        });

    } catch (error) {
        console.error('Erreur récupération cas :', error.message);

        return res.status(500).json({
            success: false,
            message: 'Impossible de récupérer les cas expérimentaux.'
        });
    }
}

/**
 * Récupère un cas avec ses analyses accessibles à l'utilisateur.
 */
async function getCaseById(req, res) {
    try {
        const { id } = req.params;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Identifiant du cas invalide.'
            });
        }

        const experimentalCase = await ExperimentalCase.findOne({
            where: {
                id: Number(id),
                ...getOwnershipFilter(req.user)
            },

            include: [
                {
                    model: Analysis,
                    as: 'analyses',
                    where: getOwnershipFilter(req.user),
                    required: false
                }
            ],

            order: [
                [{ model: Analysis, as: 'analyses' }, 'createdAt', 'DESC']
            ]
        });

        if (!experimentalCase) {
            return res.status(404).json({
                success: false,
                message: 'Cas expérimental introuvable.'
            });
        }

        return res.status(200).json({
            success: true,
            experimentalCase
        });

    } catch (error) {
        console.error('Erreur détail cas :', error.message);

        return res.status(500).json({
            success: false,
            message: 'Impossible de récupérer ce cas expérimental.'
        });
    }
}

/**
 * Modifie les informations d'un cas.
 */
async function updateCase(req, res) {
    try {
        const { id } = req.params;
        const { title, description, observations, status } = req.body;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Identifiant du cas invalide.'
            });
        }

        const experimentalCase = await ExperimentalCase.findOne({
            where: {
                id: Number(id),
                ...getOwnershipFilter(req.user)
            }
        });

        if (!experimentalCase) {
            return res.status(404).json({
                success: false,
                message: 'Cas expérimental introuvable.'
            });
        }

        if (title !== undefined) {
            if (typeof title !== 'string' || !title.trim()) {
                return res.status(400).json({
                    success: false,
                    message: 'Le titre ne peut pas être vide.'
                });
            }

            experimentalCase.title = title.trim();
        }

        if (description !== undefined) {
            experimentalCase.description =
                typeof description === 'string'
                    ? description.trim() || null
                    : null;
        }

        if (observations !== undefined) {
            experimentalCase.observations =
                typeof observations === 'string'
                    ? observations.trim() || null
                    : null;
        }

        if (status !== undefined) {
            if (!['active', 'archived'].includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: 'Statut invalide.'
                });
            }

            experimentalCase.status = status;
        }

        await experimentalCase.save();

        return res.status(200).json({
            success: true,
            message: 'Cas expérimental modifié avec succès.',
            experimentalCase
        });

    } catch (error) {
        console.error('Erreur modification cas :', error.message);

        return res.status(500).json({
            success: false,
            message: 'Impossible de modifier ce cas expérimental.'
        });
    }
}

/**
 * Supprime un cas expérimental.
 * Les analyses associées sont conservées.
 */
async function deleteCase(req, res) {
    try {
        const { id } = req.params;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Identifiant du cas invalide.'
            });
        }

        const experimentalCase = await ExperimentalCase.findOne({
            where: {
                id: Number(id),
                ...getOwnershipFilter(req.user)
            }
        });

        if (!experimentalCase) {
            return res.status(404).json({
                success: false,
                message: 'Cas expérimental introuvable.'
            });
        }

        await experimentalCase.destroy();

        return res.status(200).json({
            success: true,
            message: 'Cas supprimé. Les analyses associées ont été conservées.'
        });

    } catch (error) {
        console.error('Erreur suppression cas :', error.message);

        return res.status(500).json({
            success: false,
            message: 'Impossible de supprimer ce cas expérimental.'
        });
    }
}

module.exports = {
    createCase,
    getCases,
    getCaseById,
    updateCase,
    deleteCase
};