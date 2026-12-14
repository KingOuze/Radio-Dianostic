const express = require('express');

const router = express.Router();

const {
    requireAuth
} = require('../middlewares/auth.middleware');

const {
    getHistory,
    getHistoryById,
    deleteHistory,
    getHistoryImage
} = require('../controllers/history.controller');

const {
    getFeedback,
    saveFeedback,
    deleteFeedback
} = require('../controllers/feedback.controller');

// Toutes les routes de l'historique nécessitent une authentification.
router.use(requireAuth);

// Récupérer les analyses autorisées
router.get('/', getHistory);

// Récupérer une analyse par son identifiant
router.get('/:id', getHistoryById);

// Supprimer une analyse
router.delete('/:id', deleteHistory);

// Récupérer l'image d'une analyse
router.get('/:id/image', getHistoryImage);

// Avis des experts sur les résultats d'une analyse
router.get('/:id/feedback', getFeedback);
router.put('/:id/feedback', saveFeedback);
router.delete('/:id/feedback', deleteFeedback);

module.exports = router;