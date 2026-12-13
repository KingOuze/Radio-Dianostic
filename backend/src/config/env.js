const path = require('path');
const dotenv = require('dotenv');

dotenv.config();

// Sans secret JWT, n'importe qui pourrait signer un token valide :
// le backend refuse donc de démarrer.
if (!process.env.JWT_SECRET) {
    throw new Error(
        'JWT_SECRET est manquant dans backend/.env : le backend ne peut pas démarrer.'
    );
}

module.exports = {
    port: process.env.PORT || 3000,
    nodeEnv: process.env.NODE_ENV || 'development',
    aiServiceUrl: process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000',
    aiTimeoutMs: Number(process.env.AI_TIMEOUT_MS) || 120000,
    jwtSecret: process.env.JWT_SECRET,

    // Dossier des radiographies enregistrées (modifiable, notamment pour les tests).
    uploadDir: path.resolve(
        process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads/analyses')
    ),

    // Origines autorisées, séparées par des virgules.
    corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173')
        .split(',')
        .map(origin => origin.trim())
        .filter(Boolean)
};
