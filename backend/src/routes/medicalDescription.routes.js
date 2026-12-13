const express = require('express');
const router = express.Router();

const medicalDescriptionController = require('../controllers/medicalDescription.controller');

const {
    requireAuth,
    requireSuperAdmin
} = require('../middlewares/auth.middleware');

// Toutes les routes nécessitent une authentification
router.use(requireAuth);

// Consulter les descriptions
router.get('/', medicalDescriptionController.getAll);
router.get('/:id', medicalDescriptionController.getById);
router.get('/category/:category', medicalDescriptionController.getByCategory);

// Gestion réservée au super administrateur
router.post('/', requireSuperAdmin, medicalDescriptionController.create);
router.put('/:id', requireSuperAdmin, medicalDescriptionController.update);
router.delete('/:id', requireSuperAdmin, medicalDescriptionController.remove);

module.exports = router;