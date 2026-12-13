const { Sequelize } = require('sequelize');
const {
    nodeEnv
} = require('./env');

// Tests automatisés : base SQLite en mémoire, jamais la base MySQL.
const sequelize = nodeEnv === 'test'
    ? new Sequelize({
        dialect: 'sqlite',
        storage: ':memory:',
        logging: false
    })
    : new Sequelize(
        process.env.DB_NAME,
        process.env.DB_USER,
        process.env.DB_PASSWORD,
        {
            host: process.env.DB_HOST || 'localhost',
            port: Number(process.env.DB_PORT) || 3306,
            dialect: 'mysql',

            logging: nodeEnv === 'development'
                ? console.log
                : false,

            define: {
                timestamps: true,
                underscored: false
            }
        }
    );

module.exports = sequelize;
