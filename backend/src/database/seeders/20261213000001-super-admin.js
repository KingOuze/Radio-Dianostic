'use strict';

const bcrypt = require('bcryptjs');

/**
 * Crée le premier compte super_admin d'une base vide, à partir de :
 *   ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NOM, ADMIN_PRENOM (backend/.env)
 *
 * Ne fait rien si un utilisateur possède déjà cet e-mail.
 * Lancement : npm run db:seed:admin
 */
module.exports = {
    async up(queryInterface) {
        const {
            ADMIN_EMAIL,
            ADMIN_PASSWORD,
            ADMIN_NOM = 'Admin',
            ADMIN_PRENOM = 'Super'
        } = process.env;

        if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
            throw new Error(
                'ADMIN_EMAIL et ADMIN_PASSWORD doivent être définis dans backend/.env.'
            );
        }

        if (ADMIN_PASSWORD.length < 8) {
            throw new Error('ADMIN_PASSWORD doit contenir au moins 8 caractères.');
        }

        const [existing] = await queryInterface.sequelize.query(
            'SELECT id FROM users WHERE email = ? LIMIT 1',
            { replacements: [ADMIN_EMAIL] }
        );

        if (existing.length > 0) {
            console.log(`Le compte ${ADMIN_EMAIL} existe déjà : rien à faire.`);
            return;
        }

        const now = new Date();

        await queryInterface.bulkInsert('users', [{
            nom: ADMIN_NOM,
            prenom: ADMIN_PRENOM,
            email: ADMIN_EMAIL,
            password: await bcrypt.hash(ADMIN_PASSWORD, 12),
            role: 'super_admin',
            isActive: true,
            createdAt: now,
            updatedAt: now
        }]);

        console.log(`Compte super_admin ${ADMIN_EMAIL} créé.`);
    },

    async down() {
        // Volontairement vide : on ne supprime pas un compte administrateur.
    }
};
