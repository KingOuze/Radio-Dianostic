const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const sequelize = require('../config/database');

const { User } = require('../models');

const VALID_ROLES = ['super_admin', 'user'];

/**
 * Liste tous les utilisateurs sans exposer leurs mots de passe.
 */
async function getAllUsers(req, res) {
    try {
        const users = await User.findAll({
            where: {
                id: {
                    [Op.ne]: req.user.id
                }
            },
            attributes: [
                'id',
                'nom',
                'prenom',
                'email',
                'role',
                'isActive',
                'createdAt'
            ],
            order: [['createdAt', 'DESC']]
        });
        return res.status(200).json({
            success: true,
            total: users.length,
            users
        });

    } catch (error) {
        console.error('Erreur getAllUsers :', error);

        return res.status(500).json({
            success: false,
            message: 'Impossible de récupérer les utilisateurs.'
        });
    }
}

/**
 * Récupère un utilisateur par son identifiant.
 */
async function getUserById(req, res) {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Identifiant utilisateur invalide.'
            });
        }

        const user = await User.findByPk(id, {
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

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'Utilisateur introuvable.'
            });
        }

        return res.status(200).json({
            success: true,
            user
        });

    } catch (error) {
        console.error('Erreur getUserById :', error);

        return res.status(500).json({
            success: false,
            message: 'Impossible de récupérer cet utilisateur.'
        });
    }
}

/**
 * Crée un nouvel utilisateur.
 */
async function createUser(req, res) {
    try {
        const { nom, prenom, email, password, role } = req.body;

        if (
            typeof nom !== 'string' ||
            !nom.trim() ||
            typeof prenom !== 'string' ||
            !prenom.trim() ||
            typeof email !== 'string' ||
            !email.trim() ||
            typeof password !== 'string' ||
            password.length < 8
        ) {
            return res.status(400).json({
                success: false,
                message: 'Veuillez fournir un nom, un prénom, un email et un mot de passe d\'au moins 8 caractères.'
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const selectedRole = role === undefined ? 'user' : role;

        if (!VALID_ROLES.includes(selectedRole)) {
            return res.status(400).json({
                success: false,
                message: 'Rôle utilisateur invalide.'
            });
        }

        const existingUser = await User.findOne({
            where: { email: normalizedEmail }
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: 'Cette adresse email est déjà utilisée.'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const user = await User.create({
            nom: nom.trim(),
            prenom: prenom.trim(),
            email: normalizedEmail,
            password: hashedPassword,
            role: selectedRole,
            isActive: true
        });

        return res.status(201).json({
            success: true,
            message: 'Utilisateur créé avec succès.',
            user: {
                id: user.id,
                nom: user.nom,
                prenom: user.prenom,
                email: user.email,
                role: user.role,
                isActive: user.isActive
            }
        });

    } catch (error) {
        console.error('Erreur createUser :', error);

        return res.status(500).json({
            success: false,
            message: 'Impossible de créer cet utilisateur.'
        });
    }
}

/**
 * Modifie les informations d'un utilisateur.
 */
async function updateUser(req, res) {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Identifiant utilisateur invalide.'
            });
        }

        const result = await sequelize.transaction(async (transaction) => {

            // Verrouiller les super administrateurs actifs
            // dans un ordre déterminé pour éviter les conflits.
            const activeSuperAdmins = await User.findAll({
                where: {
                    role: 'super_admin',
                    isActive: true
                },
                attributes: ['id'],
                order: [['id', 'ASC']],
                transaction,
                lock: transaction.LOCK.UPDATE
            });

            const user = await User.findByPk(id, {
                transaction,
                lock: transaction.LOCK.UPDATE
            });

            if (!user) {
                return { error: 'NOT_FOUND' };
            }

            const { nom, prenom, email, role, password } = req.body;

            if (nom !== undefined) {
                if (typeof nom !== 'string' || !nom.trim()) {
                    return { error: 'INVALID_NAME' };
                }
                user.nom = nom.trim();
            }

            if (prenom !== undefined) {
                if (typeof prenom !== 'string' || !prenom.trim()) {
                    return { error: 'INVALID_FIRSTNAME' };
                }
                user.prenom = prenom.trim();
            }

            if (email !== undefined) {
                if (typeof email !== 'string' || !email.trim()) {
                    return { error: 'INVALID_EMAIL' };
                }

                const normalizedEmail = email.trim().toLowerCase();

                const existingUser = await User.findOne({
                    where: { email: normalizedEmail },
                    transaction
                });

                if (existingUser && existingUser.id !== user.id) {
                    return { error: 'EMAIL_EXISTS' };
                }

                user.email = normalizedEmail;
            }

            if (role !== undefined) {
                if (!VALID_ROLES.includes(role)) {
                    return { error: 'INVALID_ROLE' };
                }

                if (
                    user.role === 'super_admin' &&
                    user.isActive &&
                    role !== 'super_admin' &&
                    activeSuperAdmins.length <= 1
                ) {
                    return { error: 'LAST_SUPER_ADMIN' };
                }

                user.role = role;
            }

            if (password !== undefined) {
                if (typeof password !== 'string' || password.length < 8) {
                    return { error: 'INVALID_PASSWORD' };
                }

                user.password = await bcrypt.hash(password, 12);
            }

            await user.save({ transaction });

            return {
                user: {
                    id: user.id,
                    nom: user.nom,
                    prenom: user.prenom,
                    email: user.email,
                    role: user.role,
                    isActive: user.isActive
                }
            };
        });

        if (result.error) {
            const errors = {
                NOT_FOUND: [404, 'Utilisateur introuvable.'],
                INVALID_NAME: [400, 'Nom invalide.'],
                INVALID_FIRSTNAME: [400, 'Prénom invalide.'],
                INVALID_EMAIL: [400, 'Email invalide.'],
                EMAIL_EXISTS: [409, 'Cette adresse email est déjà utilisée.'],
                INVALID_ROLE: [400, 'Rôle utilisateur invalide.'],
                LAST_SUPER_ADMIN: [409, 'Impossible de rétrograder le dernier super administrateur actif.'],
                INVALID_PASSWORD: [400, 'Le mot de passe doit contenir au moins 8 caractères.']
            };

            const [status, message] = errors[result.error];

            return res.status(status).json({
                success: false,
                message
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Utilisateur modifié avec succès.',
            user: result.user
        });

    } catch (error) {
        console.error('Erreur updateUser :', error);

        return res.status(500).json({
            success: false,
            message: 'Impossible de modifier cet utilisateur.'
        });
    }

}

/**
 * Active ou désactive un compte utilisateur.
 */
async function updateUserStatus(req, res) {
try {
const id = Number(req.params.id);
const { isActive } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Identifiant utilisateur invalide.'
        });
    }

    if (typeof isActive !== 'boolean') {
        return res.status(400).json({
            success: false,
            message: 'Le statut doit être un booléen.'
        });
    }

    const result = await sequelize.transaction(async (transaction) => {

        // Verrouiller les super administrateurs actifs.
        const activeSuperAdmins = await User.findAll({
            where: {
                role: 'super_admin',
                isActive: true
            },
            attributes: ['id'],
            order: [['id', 'ASC']],
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        const user = await User.findByPk(id, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        if (!user) {
            return { error: 'NOT_FOUND' };
        }

        if (
            !isActive &&
            user.role === 'super_admin' &&
            user.isActive &&
            activeSuperAdmins.length <= 1
        ) {
            return { error: 'LAST_SUPER_ADMIN' };
        }

        user.isActive = isActive;

        await user.save({ transaction });

        return {
            user: {
                id: user.id,
                nom: user.nom,
                prenom: user.prenom,
                email: user.email,
                role: user.role,
                isActive: user.isActive
            }
        };
    });

    if (result.error === 'NOT_FOUND') {
        return res.status(404).json({
            success: false,
            message: 'Utilisateur introuvable.'
        });
    }

    if (result.error === 'LAST_SUPER_ADMIN') {
        return res.status(409).json({
            success: false,
            message: 'Impossible de désactiver le dernier super administrateur actif.'
        });
    }

    return res.status(200).json({
        success: true,
        message: isActive
            ? 'Compte activé avec succès.'
            : 'Compte désactivé avec succès.',
        user: result.user
    });

} catch (error) {
    console.error('Erreur updateUserStatus :', error);

    return res.status(500).json({
        success: false,
        message: 'Impossible de modifier le statut du compte.'
    });
}

}

module.exports = {
    getAllUsers,
    getUserById,
    createUser,
    updateUser,
    updateUserStatus
};