const axios = require('axios');
const { aiServiceUrl, aiTimeoutMs } = require('../config/env');

/**
 * Transmet une image et plusieurs descriptions à FastAPI.
 */
async function analyzeImage(file, descriptions) {
    const formData = new FormData();

    const imageBlob = new Blob(
        [file.buffer],
        { type: file.mimetype }
    );

    formData.append(
        'file',
        imageBlob,
        file.originalname
    );

    descriptions.forEach(description => {
        formData.append('descriptions', description);
    });

    const response = await axios.post(
        `${aiServiceUrl}/api/ai/analyze`,
        formData,
        { timeout: aiTimeoutMs }
    );

    return response.data;
}

/**
 * Demande à FastAPI de générer les cartes d'attention.
 */
async function generateAttention(file, description) {
    const formData = new FormData();

    const imageBlob = new Blob(
        [file.buffer],
        { type: file.mimetype }
    );

    formData.append(
        'file',
        imageBlob,
        file.originalname
    );

    formData.append('description', description);

    const response = await axios.post(
        `${aiServiceUrl}/api/ai/attention`,
        formData,
        { timeout: aiTimeoutMs }
    );

    return response.data;
}

module.exports = {
    analyzeImage,
    generateAttention
};