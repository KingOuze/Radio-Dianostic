const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');


const MedicalDescription = sequelize.define(
    'MedicalDescription',
    {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        title: {
            type: DataTypes.STRING(255),
            allowNull: false
        },
        content: {
            type: DataTypes.TEXT,
            allowNull: false
        },
        category: {
            type: DataTypes.STRING(100),
            allowNull: false
        },
    },
    {
        tableName: 'medical_descriptions',
        timestamps: true
    }
);

module.exports = MedicalDescription;