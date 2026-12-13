const { Analysis } = require('../models');
const fs = require('fs/promises');
const path = require('path');
const { uploadDir } = require('../config/env');

/**
 * Construit le filtre selon le rôle de l'utilisateur.
 * Le super administrateur accède à toutes les analyses.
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
 * Récupère la liste des analyses autorisées.
 * Les plus récentes apparaissent en premier.
 */
async function getHistory(req, res) {
    try {
        const analyses = await Analysis.findAll({
            where: getOwnershipFilter(req.user),

            attributes: [
                'id',
                'filename',
                'imagePath',
                'modelName',
                'totalDescriptions',
                'createdAt'
            ],

            order: [
                ['createdAt', 'DESC']
            ]
        });

        return res.status(200).json({
            success: true,
            total: analyses.length,
            analyses
        });

    } catch (error) {
        console.error(
            'Erreur récupération historique :',
            error.message
        );

        return res.status(500).json({
            success: false,
            message: 'Impossible de récupérer l’historique des analyses.'
        });
    }
}

/**
 * Récupère les détails d'une analyse autorisée.
 */
async function getHistoryById(req, res) {
    try {
        const { id } = req.params;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Identifiant d’analyse invalide.'
            });
        }

        const analysis = await Analysis.findOne({
            where: {
                id: Number(id),
                ...getOwnershipFilter(req.user)
            }
        });

        if (!analysis) {
            return res.status(404).json({
                success: false,
                message: 'Analyse introuvable.'
            });
        }

        return res.status(200).json({
            success: true,
            analysis
        });

    } catch (error) {
        console.error(
            'Erreur récupération détail analyse :',
            error.message
        );

        return res.status(500).json({
            success: false,
            message: 'Impossible de récupérer les détails de cette analyse.'
        });
    }
}

/**
 * Supprime une analyse autorisée et son image associée.
 */
async function deleteHistory(req, res) {
    try {
        const { id } = req.params;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Identifiant d’analyse invalide.'
            });
        }

        const analysis = await Analysis.findOne({
            where: {
                id: Number(id),
                ...getOwnershipFilter(req.user)
            }
        });

        if (!analysis) {
            return res.status(404).json({
                success: false,
                message: 'Analyse introuvable.'
            });
        }

        // Dossier autorisé contenant les images.
        const uploadDirectory = uploadDir;

        const imageFilename = path.basename(analysis.imagePath);

        const imagePath = path.resolve(
            uploadDirectory,
            imageFilename
        );

        // Vérification du chemin.
        if (path.dirname(imagePath) !== uploadDirectory) {
            return res.status(400).json({
                success: false,
                message: 'Chemin de fichier invalide.'
            });
        }

        // Suppression de l'enregistrement dans MySQL.
        await analysis.destroy();

        // Suppression de l'image sur le disque.
        try {
            await fs.unlink(imagePath);
        } catch (fileError) {
            if (fileError.code !== 'ENOENT') {
                console.error(
                    'Erreur suppression image :',
                    fileError.message
                );
            }
        }

        return res.status(200).json({
            success: true,
            message: 'Analyse supprimée avec succès.'
        });

    } catch (error) {
        console.error(
            'Erreur suppression analyse :',
            error.message
        );

        return res.status(500).json({
            success: false,
            message: 'Impossible de supprimer cette analyse.'
        });
    }
}

/**
 * Retourne l'image d'une analyse après vérification des droits d'accès.
 */
async function getHistoryImage(req, res) {
    try {
        const { id } = req.params;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Identifiant d’analyse invalide.'
            });
        }

        const analysis = await Analysis.findOne({
            where: {
                id: Number(id),
                ...getOwnershipFilter(req.user)
            }
        });

        if (!analysis) {
            return res.status(404).json({
                success: false,
                message: 'Image introuvable ou accès non autorisé.'
            });
        }

        const uploadDirectory = uploadDir;

        const imageFilename = path.basename(analysis.imagePath);

        const imagePath = path.resolve(
            uploadDirectory,
            imageFilename
        );

        if (path.dirname(imagePath) !== uploadDirectory) {
            return res.status(400).json({
                success: false,
                message: 'Chemin de fichier invalide.'
            });
        }

        try {
            await fs.access(imagePath);
        } catch {
            return res.status(404).json({
                success: false,
                message: 'Fichier image introuvable.'
            });
        }

        return res.sendFile(imagePath);

    } catch (error) {
        console.error(
            'Erreur récupération image :',
            error.message
        );

        return res.status(500).json({
            success: false,
            message: 'Impossible de récupérer cette image.'
        });
    }
}

module.exports = {
    getHistory,
    getHistoryById,
    deleteHistory,
    getHistoryImage
};
