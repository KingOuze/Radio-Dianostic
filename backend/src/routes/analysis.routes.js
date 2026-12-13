const express = require('express');

const router = express.Router();

const upload = require('../middlewares/upload.middleware');

const {
    requireAuth
} = require('../middlewares/auth.middleware');

const {
    analyze,
    attention
} = require('../controllers/analysis.controller');

// Analyse image-texte : utilisateur connecté obligatoire
router.post(
    '/analyze',
    requireAuth,
    upload.single('file'),
    analyze
);

// Génération des cartes d'attention : utilisateur connecté obligatoire
router.post(
    '/attention',
    requireAuth,
    upload.single('file'),
    attention
);

module.exports = router;