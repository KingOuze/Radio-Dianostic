'use strict';

/**
 * Avis des experts sur les résultats d'une analyse.
 * Voir src/models/AnalysisFeedback.js.
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('analysis_feedbacks', {
            id: {
                type: Sequelize.INTEGER,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false
            },
            analysisId: {
                type: Sequelize.INTEGER,
                allowNull: false,
                references: { model: 'analyses', key: 'id' },
                // Supprimer une analyse supprime ses avis.
                onDelete: 'CASCADE',
                onUpdate: 'CASCADE'
            },
            userId: {
                type: Sequelize.INTEGER,
                allowNull: false,
                references: { model: 'users', key: 'id' },
                onDelete: 'RESTRICT',
                onUpdate: 'RESTRICT'
            },
            description: {
                type: Sequelize.TEXT,
                allowNull: false
            },
            descriptionHash: {
                type: Sequelize.CHAR(64),
                allowNull: false
            },
            verdict: {
                type: Sequelize.ENUM('pertinent', 'non_pertinent', 'incertain'),
                allowNull: false
            },
            comment: {
                type: Sequelize.TEXT,
                allowNull: true
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: false
            }
        });

        await queryInterface.addIndex(
            'analysis_feedbacks',
            ['analysisId', 'userId', 'descriptionHash'],
            {
                name: 'uniq_feedback_analysis_user_description',
                unique: true
            }
        );
    },

    // Supprime la table et tous les avis enregistrés.
    async down(queryInterface) {
        await queryInterface.dropTable('analysis_feedbacks');
    }
};
