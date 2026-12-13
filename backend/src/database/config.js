const path = require('path');
const dotenv = require('dotenv');

// Mêmes variables que src/config/database.js, lues depuis backend/.env.
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const connection = {
    database: process.env.DB_NAME,
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    dialect: 'mysql'
};

// sequelize-cli choisit la section selon NODE_ENV.
module.exports = {
    development: connection,
    test: connection,
    production: connection
};
