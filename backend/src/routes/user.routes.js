const express = require('express');
const router = express.Router();

const userController = require('../controllers/user.controller');

const {
    requireAuth,
    requireSuperAdmin
} = require('../middlewares/auth.middleware');

// Toutes les routes nécessitent une authentification
// et sont réservées au super administrateur.
router.use(requireAuth, requireSuperAdmin);

// Liste des utilisateurs
router.get('/', userController.getAllUsers);

// Création d'un utilisateur
router.post('/', userController.createUser);

// Consultation d'un utilisateur
router.get('/:id', userController.getUserById);

// Modification des informations d'un utilisateur
router.put('/:id', userController.updateUser);

// Activation ou désactivation d'un compte
router.patch('/:id/status', userController.updateUserStatus);

module.exports = router;