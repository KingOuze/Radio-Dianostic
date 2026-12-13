const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const ExperimentalCase = sequelize.define(
    'ExperimentalCase',
    {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },

        caseCode: {
            type: DataTypes.STRING(50),
            allowNull: false,
            unique: true
        },

        title: {
            type: DataTypes.STRING(255),
            allowNull: false
        },

        description: {
            type: DataTypes.TEXT,
            allowNull: true
        },

        observations: {
            type: DataTypes.TEXT,
            allowNull: true
        },

        status: {
            type: DataTypes.ENUM('active', 'archived'),
            allowNull: false,
            defaultValue: 'active'
        }
    },
    {
        tableName: 'experimental_cases',
        timestamps: true
    }
);

module.exports = ExperimentalCase;