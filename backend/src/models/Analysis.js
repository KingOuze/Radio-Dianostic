const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Analysis = sequelize.define(
    'Analysis',
    {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },

        filename: {
            type: DataTypes.STRING(255),
            allowNull: false
        },

        imagePath: {
            type: DataTypes.STRING(500),
            allowNull: false
        },

        modelName: {
            type: DataTypes.STRING(100),
            allowNull: false,
            defaultValue: 'GLoRIA'
        },

        totalDescriptions: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        results: {
            type: DataTypes.JSON,
            allowNull: false
        },
        experimentalCaseId: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
    },
    {
        tableName: 'analyses',
        timestamps: true
    }
);

module.exports = Analysis;
