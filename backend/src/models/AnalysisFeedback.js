const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

/**
 * Avis d'un expert sur un résultat (une description) d'une analyse.
 *
 * Un avis par utilisateur, par analyse et par description : plusieurs
 * experts peuvent évaluer la même analyse, chacun avec son propre avis.
 */
const VERDICTS = ['pertinent', 'non_pertinent', 'incertain'];

const AnalysisFeedback = sequelize.define(
    'AnalysisFeedback',
    {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },

        analysisId: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        userId: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        // Texte de la description évaluée, tel qu'enregistré dans l'analyse.
        description: {
            type: DataTypes.TEXT,
            allowNull: false
        },

        // SHA-256 de la description : MySQL ne peut pas indexer un TEXT entier,
        // ce hash sert à garantir l'unicité de l'avis.
        descriptionHash: {
            type: DataTypes.CHAR(64),
            allowNull: false
        },

        verdict: {
            type: DataTypes.ENUM(...VERDICTS),
            allowNull: false
        },

        comment: {
            type: DataTypes.TEXT,
            allowNull: true
        }
    },
    {
        tableName: 'analysis_feedbacks',
        timestamps: true,
        indexes: [
            {
                name: 'uniq_feedback_analysis_user_description',
                unique: true,
                fields: ['analysisId', 'userId', 'descriptionHash']
            }
        ]
    }
);

AnalysisFeedback.VERDICTS = VERDICTS;

module.exports = AnalysisFeedback;
