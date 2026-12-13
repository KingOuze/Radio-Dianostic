const express = require('express');
const cors = require('cors');
const axios = require('axios');
const multer = require('multer');
const { aiServiceUrl, corsOrigins } = require('./config/env');

const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const analysisRoutes = require('./routes/analysis.routes');
const experimentalCaseRoutes = require('./routes/experimentalCase.routes');
const historyRoutes = require('./routes/history.routes');
const medicalDescriptionRoutes = require('./routes/medicalDescription.routes');

const app = express();

// Seules les origines déclarées dans CORS_ORIGINS peuvent appeler l'API.
app.use(cors({ origin: corsOrigins }));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));


// Vérification du backend et du service IA
app.get('/api/health', async (req, res) => {
    let aiStatus = {
        status: 'unavailable',
        model: 'GLoRIA',
        device: null
    };

    try {
        const response = await axios.get(
            `${aiServiceUrl}/api/ai/health`,
            { timeout: 3000 }
        );
        console.log('Service IA réponse :', response.data);

        aiStatus = response.data;

    } catch (error) {
        console.error(
            'Service IA indisponible :',
            error.message
        );
    }

    return res.status(200).json({
        success: true,

        backend: {
            status: 'healthy'
        },

        ai: aiStatus
    });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/analysis', analysisRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/experimental-cases', experimentalCaseRoutes);
app.use('/api/medical-descriptions', medicalDescriptionRoutes);

// Route inconnue : réponse JSON plutôt que la page HTML d'Express.
app.use('/api', (req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route introuvable.'
    });
});

// Gestionnaire d'erreurs global : toujours une réponse JSON.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
    // Erreurs de téléversement (taille, champ inattendu, etc.)
    if (err instanceof multer.MulterError) {
        const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
        const message = err.code === 'LIMIT_FILE_SIZE'
            ? 'Fichier trop volumineux (10 Mo maximum).'
            : `Erreur de téléversement : ${err.message}`;

        return res.status(status).json({ success: false, message });
    }

    // Corps JSON mal formé
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({
            success: false,
            message: 'Le corps de la requête n’est pas un JSON valide.'
        });
    }

    // Erreurs prévues, avec un statut HTTP (ex. format d'image refusé)
    if (err.status && err.status < 500) {
        return res.status(err.status).json({
            success: false,
            message: err.message
        });
    }

    console.error('Erreur non gérée :', err);

    return res.status(500).json({
        success: false,
        message: 'Une erreur interne est survenue.'
    });
});

module.exports = app;