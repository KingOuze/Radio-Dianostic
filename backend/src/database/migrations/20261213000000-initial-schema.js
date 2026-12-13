'use strict';

/**
 * Schéma initial : users, medical_descriptions, experimental_cases, analyses.
 *
 * Reproduit les modèles de src/models et les associations de src/models/index.js.
 *
 * Une table qui existe déjà n'est pas recréée ni modifiée : la migration peut
 * donc être lancée sur la base existante (elle sera seulement enregistrée dans
 * SequelizeMeta) comme sur une base vide (elle crée tout).
 */

const TABLES = ['users', 'medical_descriptions', 'experimental_cases', 'analyses'];

// withDefault : DEFAULT CURRENT_TIMESTAMP, présent sur users et
// medical_descriptions dans la base d'origine, absent sur les deux autres.
function timestamps(Sequelize, withDefault = false) {
    const column = () => ({
        type: Sequelize.DATE,
        allowNull: false,
        ...(withDefault && { defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') })
    });

    return {
        createdAt: column(),
        updatedAt: column()
    };
}

module.exports = {
    async up(queryInterface, Sequelize) {
        const existing = (await queryInterface.showAllTables())
            .map(table => (typeof table === 'string' ? table : table.tableName));

        async function createIfMissing(name, attributes) {
            if (existing.includes(name)) {
                console.log(`Table « ${name} » déjà présente : ignorée.`);
                return;
            }

            await queryInterface.createTable(name, attributes);
            console.log(`Table « ${name} » créée.`);
        }

        await createIfMissing('users', {
            id: {
                type: Sequelize.INTEGER,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false
            },
            nom: {
                type: Sequelize.STRING(100),
                allowNull: false
            },
            prenom: {
                type: Sequelize.STRING(100),
                allowNull: false
            },
            email: {
                type: Sequelize.STRING(255),
                allowNull: false,
                unique: true
            },
            password: {
                type: Sequelize.STRING(255),
                allowNull: false
            },
            role: {
                type: Sequelize.ENUM('super_admin', 'user'),
                allowNull: false,
                defaultValue: 'user'
            },
            isActive: {
                type: Sequelize.BOOLEAN,
                allowNull: false,
                defaultValue: true
            },
            ...timestamps(Sequelize, true)
        });

        await createIfMissing('medical_descriptions', {
            id: {
                type: Sequelize.INTEGER,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false
            },
            title: {
                type: Sequelize.STRING(255),
                allowNull: false
            },
            content: {
                type: Sequelize.TEXT,
                allowNull: false
            },
            category: {
                type: Sequelize.STRING(100),
                allowNull: false
            },
            ...timestamps(Sequelize, true)
        });

        await createIfMissing('experimental_cases', {
            id: {
                type: Sequelize.INTEGER,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false
            },
            caseCode: {
                type: Sequelize.STRING(50),
                allowNull: false,
                unique: true
            },
            title: {
                type: Sequelize.STRING(255),
                allowNull: false
            },
            description: {
                type: Sequelize.TEXT,
                allowNull: true
            },
            observations: {
                type: Sequelize.TEXT,
                allowNull: true
            },
            status: {
                type: Sequelize.ENUM('active', 'archived'),
                allowNull: false,
                defaultValue: 'active'
            },
            userId: {
                type: Sequelize.INTEGER,
                allowNull: false,
                references: { model: 'users', key: 'id' },
                onDelete: 'RESTRICT',
                // RESTRICT comme dans la base d'origine (models/index.js indique CASCADE,
                // sans effet en pratique : les id ne changent jamais).
                onUpdate: 'RESTRICT'
            },
            ...timestamps(Sequelize)
        });

        await createIfMissing('analyses', {
            id: {
                type: Sequelize.INTEGER,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false
            },
            filename: {
                type: Sequelize.STRING(255),
                allowNull: false
            },
            imagePath: {
                type: Sequelize.STRING(500),
                allowNull: false
            },
            modelName: {
                type: Sequelize.STRING(100),
                allowNull: false,
                defaultValue: 'GLoRIA'
            },
            totalDescriptions: {
                type: Sequelize.INTEGER,
                allowNull: false
            },
            results: {
                type: Sequelize.JSON,
                allowNull: false
            },
            userId: {
                type: Sequelize.INTEGER,
                allowNull: false,
                references: { model: 'users', key: 'id' },
                onDelete: 'RESTRICT',
                // RESTRICT comme dans la base d'origine (models/index.js indique CASCADE,
                // sans effet en pratique : les id ne changent jamais).
                onUpdate: 'RESTRICT'
            },
            experimentalCaseId: {
                type: Sequelize.INTEGER,
                allowNull: true,
                references: { model: 'experimental_cases', key: 'id' },
                onDelete: 'SET NULL',
                onUpdate: 'CASCADE'
            },
            ...timestamps(Sequelize)
        });
    },

    /**
     * ATTENTION : supprime les 4 tables et toutes leurs données
     * (utilisateurs, analyses, cas, bibliothèque). Ne jamais lancer
     * db:migrate:undo sur une base qui contient de vraies données.
     */
    async down(queryInterface) {
        for (const name of [...TABLES].reverse()) {
            await queryInterface.dropTable(name);
        }
    }
};
