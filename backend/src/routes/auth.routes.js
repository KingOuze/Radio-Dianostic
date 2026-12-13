const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();

// Limite les tentatives de connexion : 10 essais par IP toutes les 15 minutes.
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: {
        success: false,
        message: 'Trop de tentatives de connexion. Réessayez dans 15 minutes.'
    }
});

const {
    login,
    getMe
} = require('../controllers/auth.controller');

const {
    requireAuth
} = require('../middlewares/auth.middleware');

// Connexion
router.post('/login', loginLimiter, login);

// Profil de l'utilisateur connecté
router.get('/me', requireAuth, getMe);

module.exports = router;