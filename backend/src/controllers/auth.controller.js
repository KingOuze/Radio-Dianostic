const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const { User } = require('../models');
const { jwtSecret } = require('../config/env');

/**
 * Connexion d'un utilisateur.
 */
async function login(req, res) {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Veuillez renseigner votre email et votre mot de passe.'
            });
        }

        const user = await User.findOne({
            where: { email: email.trim().toLowerCase() }
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Email ou mot de passe incorrect.'
            });
        }

        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: 'Ce compte est désactivé.'
            });
        }

        const passwordValid = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordValid) {
            return res.status(401).json({
                success: false,
                message: 'Email ou mot de passe incorrect.'
            });
        }

        if (!jwtSecret) {
            throw new Error('JWT_SECRET n’est pas configuré.');
        }

        const token = jwt.sign(
            {
                id: user.id,
                role: user.role
            },
            jwtSecret,
            { expiresIn: '8h' }
        );

        return res.status(200).json({
            success: true,
            message: 'Connexion réussie.',
            token,
            user: {
                id: user.id,
                nom: user.nom,
                prenom: user.prenom,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error('Erreur login :', error);

        return res.status(500).json({
            success: false,
            message: 'Erreur lors de la connexion.'
        });
    }
}

/**
 * Récupération du profil de l'utilisateur connecté.
 */
async function getMe(req, res) {
    try {
        const user = await User.findByPk(req.user.id, {
            attributes: [
                'id',
                'nom',
                'prenom',
                'email',
                'role',
                'isActive',
                'createdAt'
            ]
        });

        if (!user || !user.isActive) {
            return res.status(401).json({
                success: false,
                message: 'Compte introuvable ou désactivé.'
            });
        }

        return res.status(200).json({
            success: true,
            user
        });

    } catch (error) {
        console.error('Erreur getMe :', error);

        return res.status(500).json({
            success: false,
            message: 'Impossible de récupérer le profil.'
        });
    }
}

module.exports = {
    login,
    getMe
};