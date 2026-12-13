const { MedicalDescription } = require('../models');

const MEDICAL_CATEGORIES = [
    'Lung Opacity',
    'Consolidation',
    'Pleural Effusion',
    'Pneumothorax',
    'Cardiomegaly',
    'Atelectasis',
    'Edema',
    'Nodule or Mass',
    'Fracture',
    'Normal',
    'Other'
];

/**
 * Récupère toutes les descriptions médicales.
 * Permet de rechercher par titre ou contenu et de filtrer par catégorie.
 */
async function getAll(req, res) {
    try {
        const { search, category } = req.query;

        const { Op } = require('sequelize');

        const where = {};

        if (search !== undefined && typeof search !== 'string') {
            return res.status(400).json({
                success: false,
                message: 'Le terme de recherche doit être une chaîne de caractères.'
            });
        }

        if (search && search.trim()) {
            where[Op.or] = [
                {
                    title: {
                        [Op.like]: `%${search.trim()}%`
                    }
                },
                {
                    content: {
                        [Op.like]: `%${search.trim()}%`
                    }
                }
            ];
        }

        if (category && category.trim()) {
            where.category = category.trim();
        }

        if (category !== undefined) {
            if (
                typeof category !== 'string' ||
                !MEDICAL_CATEGORIES.includes(category.trim())
            ) {
                return res.status(400).json({
                    success: false,
                    message: 'Catégorie non autorisée.'
                });
            }

            where.category = category.trim();
        }

        const descriptions = await MedicalDescription.findAll({
            where,
            order: [['createdAt', 'DESC']]
        });

        const totalGlobal = await MedicalDescription.count();

        return res.status(200).json({
            success: true,
            total: descriptions.length,
            totalGlobal,
            descriptions
        });

    } catch (error) {
        console.error(
            'Erreur récupération descriptions :',
            error.message
        );

        return res.status(500).json({
            success: false,
            message: 'Impossible de récupérer les descriptions médicales.'
        });
    }
}

/**
 * Récupère une description médicale par son ID.
 */
async function getById(req, res) {
    try {
        const { id } = req.params;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Identifiant de description invalide.'
            });
        }

        const description = await MedicalDescription.findByPk(Number(id));

        if (!description) {
            return res.status(404).json({
                success: false,
                message: 'Description médicale introuvable.'
            });
        }

        return res.status(200).json({
            success: true,
            description
        });

    } catch (error) {
        console.error(
            'Erreur récupération description par ID :',
            error.message
        );

        return res.status(500).json({
            success: false,
            message: 'Impossible de récupérer la description médicale.'
        });
    }
}

/**
 * Recupère les descriptions médicales par catégorie.
 */
async function getByCategory(req, res) {
    try {
        const { category } = req.params;

        if (
            category !== undefined &&
            (
                typeof category !== 'string' ||
                !MEDICAL_CATEGORIES.includes(category.trim())
            )
        ) {
            return res.status(400).json({
                success: false,
                message: 'Catégorie non autorisée.'
            });
        }

        const descriptions = await MedicalDescription.findAll({
            where: { category: category.trim() },
            order: [['createdAt', 'DESC']]
        });

        return res.status(200).json({
            success: true,
            total: descriptions.length,
            descriptions
        });

    } catch (error) {
        console.error(
            'Erreur récupération descriptions par catégorie :',
            error.message
        );

        return res.status(500).json({
            success: false,
            message: 'Impossible de récupérer les descriptions médicales.'
        });
    }
}


/**
 * Ajoute une description médicale à la bibliothèque.
 */
async function create(req, res) {
    try {
        const { title, content, category } = req.body;

        if (
            typeof title !== 'string' || !title.trim() ||
            typeof content !== 'string' || !content.trim() ||
            typeof category !== 'string' || !category.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: 'Le titre, le contenu et la catégorie sont obligatoires.'
            });
        }

        if (!MEDICAL_CATEGORIES.includes(category.trim())) {
            return res.status(400).json({
                success: false,
                message: 'La catégorie sélectionnée n’est pas autorisée.'
            });
        }

        const description = await MedicalDescription.create({
            title: title.trim(),
            content: content.trim(),
            category: category.trim()
        });

        return res.status(201).json({
            success: true,
            message: 'Description médicale ajoutée avec succès.',
            description
        });

    } catch (error) {
        console.error(
            'Erreur création description :',
            error.message
        );

        return res.status(500).json({
            success: false,
            message: 'Impossible de créer la description médicale.'
        });
    }
}

/**
 * Modifie une description médicale.
 */
async function update(req, res) {
    try {
        const { id } = req.params;
        const { title, content, category } = req.body;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Identifiant de description invalide.'
            });
        }

        const description = await MedicalDescription.findByPk(Number(id));

        if (!description) {
            return res.status(404).json({
                success: false,
                message: 'Description médicale introuvable.'
            });
        }

        if (
            typeof title !== 'string' || !title.trim() ||
            typeof content !== 'string' || !content.trim() ||
            typeof category !== 'string' || !category.trim()

        ) {
            return res.status(400).json({
                success: false,
                message: 'Le titre, le contenu et la catégorie sont obligatoires.'
            });
        }

        if (!MEDICAL_CATEGORIES.includes(category.trim())) {
            return res.status(400).json({
                success: false,
                message: 'La catégorie sélectionnée n’est pas autorisée.'
            });
        }

        await description.update({
            title: title.trim(),
            content: content.trim(),
            category: category.trim()
        });

        return res.status(200).json({
            success: true,
            message: 'Description médicale modifiée avec succès.',
            description
        });

    } catch (error) {
        console.error(
            'Erreur modification description :',
            error.message
        );

        return res.status(500).json({
            success: false,
            message: 'Impossible de modifier la description médicale.'
        });
    }
}

/**
 * Supprime une description médicale.
 */
async function remove(req, res) {
    try {

        const { id } = req.params;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Identifiant de description invalide.'
            });
        }

        const description = await MedicalDescription.findByPk(Number(id));

        if (!description) {
            return res.status(404).json({
                success: false,
                message: 'Description médicale introuvable.'
            });
        }

        await description.destroy();

        return res.status(200).json({
            success: true,
            message: 'Description médicale supprimée avec succès.'
        });

    } catch (error) {
        console.error(
            'Erreur suppression description :',
            error.message
        );

        return res.status(500).json({
            success: false,
            message: 'Impossible de supprimer la description médicale.'
        });
    }
}

module.exports = {
    getAll,
    getById,
    getByCategory,
    create,
    update,
    remove
};