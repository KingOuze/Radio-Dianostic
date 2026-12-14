const sequelize = require('../config/database');

const User = require('./User');
const Analysis = require('./Analysis');
const ExperimentalCase = require('./ExperimentalCase');
const MedicalDescription = require('./MedicalDescription');
const AnalysisFeedback = require('./AnalysisFeedback');

// Un utilisateur peut posséder plusieurs analyses.
User.hasMany(Analysis, {
    foreignKey: {
        name: 'userId',
        allowNull: false
    },
    as: 'analyses',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE'
});

// Une analyse appartient à un utilisateur.
Analysis.belongsTo(User, {
    foreignKey: {
        name: 'userId',
        allowNull: false
    },
    as: 'user'
});

// Un utilisateur peut posséder plusieurs cas expérimentaux.
User.hasMany(ExperimentalCase, {
    foreignKey: {
        name: 'userId',
        allowNull: false
    },
    as: 'experimentalCases',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE'
});

// Un cas expérimental appartient à un utilisateur.
ExperimentalCase.belongsTo(User, {
    foreignKey: {
        name: 'userId',
        allowNull: false
    },
    as: 'user'
});

// Un cas expérimental peut regrouper plusieurs analyses.
ExperimentalCase.hasMany(Analysis, {
    foreignKey: {
        name: 'experimentalCaseId',
        allowNull: true
    },
    as: 'analyses',
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE'
});

// Une analyse peut appartenir à un cas expérimental.
Analysis.belongsTo(ExperimentalCase, {
    foreignKey: {
        name: 'experimentalCaseId',
        allowNull: true
    },
    as: 'experimentalCase'
});

// Une analyse peut recevoir plusieurs avis d'experts,
// supprimés avec elle.
Analysis.hasMany(AnalysisFeedback, {
    foreignKey: {
        name: 'analysisId',
        allowNull: false
    },
    as: 'feedbacks',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
});

AnalysisFeedback.belongsTo(Analysis, {
    foreignKey: {
        name: 'analysisId',
        allowNull: false
    },
    as: 'analysis'
});

// L'auteur d'un avis.
User.hasMany(AnalysisFeedback, {
    foreignKey: {
        name: 'userId',
        allowNull: false
    },
    as: 'feedbacks',
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT'
});

AnalysisFeedback.belongsTo(User, {
    foreignKey: {
        name: 'userId',
        allowNull: false
    },
    as: 'user'
});

module.exports = {
    sequelize,
    User,
    Analysis,
    ExperimentalCase,
    MedicalDescription,
    AnalysisFeedback
};