const aiService = require('../services/ai.service');
const {
    Analysis,
    ExperimentalCase,
    MedicalDescription
} = require('../models');
const fs = require('fs/promises');
const path = require('path');
const { uploadDir } = require('../config/env');
const { randomUUID } = require('crypto');

/**
 * Analyse une radiographie avec plusieurs descriptions.
 * Enregistre uniquement les analyses réussies.
 */
async function analyze(req, res) {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'Veuillez fournir une image.'
            });
        }

        let descriptions = req.body.descriptions || [];
        let libraryDescriptionIds = req.body.libraryDescriptionIds || [];

        // Un champ multipart envoyé une seule fois arrive en chaîne, pas en tableau.
        if (typeof descriptions === 'string') {
            descriptions = [descriptions];
        }

        if (!Array.isArray(descriptions)) {
            return res.status(400).json({
                success: false,
                message: 'Format des descriptions manuelles invalide.'
            });
        }

        if (!descriptions.every(description => typeof description === 'string')) {
            return res.status(400).json({
                success: false,
                message: 'Chaque description doit être une chaîne de caractères.'
            });
        }

        descriptions = descriptions
            .map(description => description.trim())
            .filter(Boolean);

        // Normalisation des identifiants de la bibliothèque
        if (typeof libraryDescriptionIds === 'string') {
            try {
                libraryDescriptionIds = JSON.parse(libraryDescriptionIds);
            } catch {
                libraryDescriptionIds = [libraryDescriptionIds];
            }
        }

        if (!Array.isArray(libraryDescriptionIds)) {
            return res.status(400).json({
                success: false,
                message: 'Format des identifiants de la bibliothèque invalide.'
            });
        }

        // Nettoyage des descriptions manuelles
        descriptions = descriptions
            .filter(description => typeof description === 'string')
            .map(description => description.trim())
            .filter(Boolean);

        // Vérification des identifiants
        const parsedIds = [];

        for (const id of libraryDescriptionIds) {
            const parsedId = Number(id);

            if (!Number.isInteger(parsedId) || parsedId <= 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Un identifiant de description médicale est invalide.'
                });
            }

            parsedIds.push(parsedId);
        }

        // Récupération des descriptions de la bibliothèque
        if (parsedIds.length > 0) {
            const uniqueIds = [...new Set(parsedIds)];

            const libraryDescriptions = await MedicalDescription.findAll({
                where: {
                    id: uniqueIds
                },
                order: [['id', 'ASC']]
            });

            if (libraryDescriptions.length !== uniqueIds.length) {
                return res.status(404).json({
                    success: false,
                    message: 'Une ou plusieurs descriptions de la bibliothèque sont introuvables.'
                });
            }

            descriptions = [
                ...descriptions,
                ...libraryDescriptions.map(item => item.content)
            ];
        }

        // Vérification finale
        if (descriptions.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Veuillez fournir au moins une description.'
            });
        }

        // Vérification du cas expérimental si un identifiant est fourni.
        const experimentalCaseId = req.body.experimentalCaseId;

        if (experimentalCaseId !== undefined && experimentalCaseId !== '') {
            const parsedCaseId = Number(experimentalCaseId);

            if (!Number.isInteger(parsedCaseId) || parsedCaseId <= 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Identifiant du cas expérimental invalide.'
                });
            }

            const whereCase = {
                id: parsedCaseId
            };

            // Un utilisateur classique ne peut utiliser que ses propres cas.
            if (req.user.role !== 'super_admin') {
                whereCase.userId = req.user.id;
            }

            const experimentalCase = await ExperimentalCase.findOne({
                where: whereCase
            });

            if (!experimentalCase) {
                return res.status(404).json({
                    success: false,
                    message: 'Cas expérimental introuvable ou inaccessible.'
                });
            }

            if (experimentalCase.status !== 'active') {
                return res.status(403).json({
                    success: false,
                    message: 'Impossible d’ajouter une analyse à un cas expérimental archivé.'
                });
            }
        }

        // 1. Appel au service IA
        let results;

        try {
            results = await aiService.analyzeImage(
                req.file,
                descriptions
            );
        } catch (error) {
            console.error('Erreur analyse IA :', error.message);

            return res.status(502).json({
                success: false,
                message: 'Impossible de réaliser l’analyse avec le service IA.',
                detail: error.response?.data?.detail || null
            });
        }

        // 2. Préparation du stockage de l'image
        const uploadDirectory = uploadDir;

        const extension = path.extname(req.file.originalname).toLowerCase();
        const storedFilename = `${randomUUID()}${extension}`;

        const imagePath = path.join(
            uploadDirectory,
            storedFilename
        );

        const relativeImagePath = path.posix.join(
            'uploads',
            'analyses',
            storedFilename
        );

        try {
            // 3. Création du dossier si nécessaire
            await fs.mkdir(uploadDirectory, { recursive: true });

            // 4. Sauvegarde de l'image originale
            await fs.writeFile(imagePath, req.file.buffer);

            // 5. Enregistrement des résultats dans MySQL
            await Analysis.create({
                userId: req.user.id,
                filename: req.file.originalname,
                imagePath: relativeImagePath,
                modelName: 'GLoRIA',
                totalDescriptions: descriptions.length,
                experimentalCaseId: experimentalCaseId
                    ? Number(experimentalCaseId)
                    : null,

                results: {
                    descriptions,
                    response: results
                }
            });

        } catch (storageError) {
            console.error(
                'Erreur sauvegarde historique :',
                storageError.message
            );

            // Suppression de l'image si son enregistrement échoue
            await fs.unlink(imagePath).catch(() => { });

            return res.status(500).json({
                success: false,
                message: 'L’analyse a réussi, mais son enregistrement dans l’historique a échoué.'
            });
        }

        // 6. Retour de la réponse originale au frontend
        return res.status(200).json(results);

    } catch (error) {
        console.error('Erreur analyse :', error.message);

        return res.status(500).json({
            success: false,
            message: 'Une erreur interne est survenue.'
        });
    }
}

/**
 * Génère les cartes d'attention.
 */
async function attention(req, res) {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'Veuillez fournir une image.'
            });
        }

        const { description } = req.body;

        if (!description || !description.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Veuillez fournir une description.'
            });
        }

        const results = await aiService.generateAttention(
            req.file,
            description
        );

        return res.status(200).json(results);

    } catch (error) {
        console.error('Erreur attention :', error.message);

        return res.status(502).json({
            success: false,
            message: 'Impossible de générer les cartes d’attention.',
            detail: error.response?.data?.detail || null
        });
    }
}

module.exports = {
    analyze,
    attention
};
