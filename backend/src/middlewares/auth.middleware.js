const jwt = require('jsonwebtoken');

const { jwtSecret } = require('../config/env');
const { User } = require('../models');

/**
 * Vérifie le token JWT et l'existence du compte utilisateur.
 */
async function requireAuth(req, res, next) {
    try {
        if (!jwtSecret) {
            return res.status(500).json({
                success: false,
                message: 'Configuration JWT manquante.'
            });
        }

        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                message: 'Authentification requise.'
            });
        }

        const token = authHeader.split(' ')[1];

        const decoded = jwt.verify(token, jwtSecret);

        const user = await User.findByPk(decoded.id, {
            attributes: ['id', 'nom', 'prenom', 'email', 'role', 'isActive']
        });

        if (!user || !user.isActive) {
            return res.status(401).json({
                success: false,
                message: 'Compte introuvable ou désactivé.'
            });
        }

        req.user = user;

        next();

    } catch (error) {
        if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
            return res.status(401).json({
                success: false,
                message: 'Token invalide ou expiré.'
            });
        }

        console.error('Erreur middleware auth :', error);

        return res.status(500).json({
            success: false,
            message: 'Erreur lors de la vérification de l’authentification.'
        });
    }
}

/**
 * Autorise uniquement les super administrateurs.
 */
function requireSuperAdmin(req, res, next) {
    if (!req.user || req.user.role !== 'super_admin') {
        return res.status(403).json({
            success: false,
            message: 'Accès réservé au super administrateur.'
        });
    }

    next();
}

module.exports = {
    requireAuth,
    requireSuperAdmin
}; 