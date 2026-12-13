const express = require('express');
const router = express.Router();

const {
    createCase,
    getCases,
    getCaseById,
    updateCase,
    deleteCase
} = require('../controllers/experimentalCase.controller');

const {
    requireAuth
} = require('../middlewares/auth.middleware');

// Toutes les routes nécessitent une authentification
router.use(requireAuth);

// Créer un cas expérimental
router.post('/', createCase);

// Récupérer tous les cas
router.get('/', getCases);

// Consulter un cas
router.get('/:id', getCaseById);

// Modifier un cas
router.put('/:id', updateCase);

// Supprimer un cas
router.delete('/:id', deleteCase);

module.exports = router;