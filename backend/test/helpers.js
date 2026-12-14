/**
 * Préparation commune aux tests : à importer en PREMIER dans chaque fichier.
 *
 * - NODE_ENV=test : base SQLite en mémoire (voir src/config/database.js) ;
 * - UPLOAD_DIR : dossier temporaire, jamais backend/uploads ;
 * - le service IA est remplacé par une fonction factice (aucun appel réseau).
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'secret-de-test';
process.env.AI_SERVICE_URL = 'http://127.0.0.1:9'; // injoignable : aucun appel au vrai service IA
process.env.CORS_ORIGINS = 'http://localhost:5173';
process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'radio-tests-'));

// Suppression du dossier temporaire à la fin des tests.
process.on('exit', () => {
    fs.rmSync(process.env.UPLOAD_DIR, { recursive: true, force: true });
});

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const request = require('supertest');

const aiService = require('../src/services/ai.service');
const app = require('../src/app');
const { sequelize, User, Analysis, ExperimentalCase, MedicalDescription, AnalysisFeedback } = require('../src/models');

const PASSWORD = 'MotDePasse123';

// Réponse factice du service IA, modifiable test par test.
const ai = {
    calls: [],
    fail: false,
    reset() {
        this.calls = [];
        this.fail = false;
    }
};

aiService.analyzeImage = async (file, descriptions) => {
    ai.calls.push({ filename: file.originalname, descriptions });

    if (ai.fail) {
        const error = new Error('service IA indisponible');
        error.response = { data: { detail: 'GPU indisponible' } };
        throw error;
    }

    return {
        success: true,
        filename: file.originalname,
        total_descriptions: descriptions.length,
        results: descriptions.map((description, i) => ({
            description,
            similarity: 0.5 - i * 0.1
        }))
    };
};

/**
 * Recrée un schéma vide et des données de départ :
 * un super_admin, deux utilisateurs et un compte désactivé.
 */
async function resetDatabase() {
    // Garde-fou : sync({ force: true }) supprime toutes les tables.
    if (sequelize.getDialect() !== 'sqlite') {
        throw new Error('Les tests doivent tourner sur SQLite, jamais sur MySQL.');
    }

    await sequelize.sync({ force: true });
    ai.reset();

    const password = await bcrypt.hash(PASSWORD, 4);
    const base = { password, nom: 'Test', prenom: 'Test' };

    const [admin, alice, bob, inactive] = await User.bulkCreate([
        { ...base, email: 'admin@test.fr', role: 'super_admin' },
        { ...base, email: 'alice@test.fr', role: 'user' },
        { ...base, email: 'bob@test.fr', role: 'user' },
        { ...base, email: 'inactif@test.fr', role: 'user', isActive: false }
    ]);

    return { admin, alice, bob, inactive };
}

function tokenFor(user, options = { expiresIn: '1h' }) {
    return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, options);
}

function auth(user) {
    return { Authorization: `Bearer ${tokenFor(user)}` };
}

async function createAnalysis(user, extra = {}) {
    return Analysis.create({
        userId: user.id,
        filename: 'radio.png',
        imagePath: 'uploads/analyses/radio.png',
        totalDescriptions: 1,
        results: { descriptions: ['x'], response: {} },
        ...extra
    });
}

async function createCase(user, extra = {}) {
    return ExperimentalCase.create({
        userId: user.id,
        caseCode: `CASE-${Math.random().toString(36).slice(2, 10)}`,
        title: 'Cas de test',
        ...extra
    });
}

// Plus petit PNG valide (1x1 pixel).
const PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    'base64'
);

module.exports = {
    app,
    request,
    ai,
    resetDatabase,
    tokenFor,
    auth,
    createAnalysis,
    createCase,
    PASSWORD,
    PNG,
    uploadDir: process.env.UPLOAD_DIR,
    models: { User, Analysis, ExperimentalCase, MedicalDescription, AnalysisFeedback }
};
