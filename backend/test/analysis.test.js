const fs = require('fs');
const path = require('path');
const {
    app, request, ai, resetDatabase, auth, createCase, PNG, uploadDir, models
} = require('./helpers');
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

function analyze(user) {
    return request(app).post('/api/analysis/analyze').set(auth(user));
}

describe('POST /api/analysis/analyze', () => {
    let users;

    beforeEach(async () => {
        users = await resetDatabase();
    });

    it('exige une connexion (401)', async () => {
        const res = await request(app)
            .post('/api/analysis/analyze')
            .attach('file', PNG, 'radio.png')
            .field('descriptions', 'A');

        assert.equal(res.status, 401);
        assert.equal(ai.calls.length, 0);
    });

    it('analyse une image, enregistre l’analyse et l’image', async () => {
        const res = await analyze(users.alice)
            .attach('file', PNG, 'radio.png')
            .field('descriptions', 'Cardiomegaly.')
            .field('descriptions', 'Normal lungs.');

        assert.equal(res.status, 200);
        assert.equal(res.body.results.length, 2);
        assert.deepEqual(ai.calls[0].descriptions, ['Cardiomegaly.', 'Normal lungs.']);

        const saved = await models.Analysis.findAll();
        assert.equal(saved.length, 1);
        assert.equal(saved[0].userId, users.alice.id);
        assert.equal(saved[0].totalDescriptions, 2);
        assert.equal(saved[0].experimentalCaseId, null);

        const storedFile = path.join(uploadDir, path.basename(saved[0].imagePath));
        assert.ok(fs.existsSync(storedFile), 'l’image doit être enregistrée');
        assert.deepEqual(fs.readFileSync(storedFile), PNG);
    });

    it('accepte une seule description manuelle', async () => {
        const res = await analyze(users.alice)
            .attach('file', PNG, 'radio.png')
            .field('descriptions', 'Cardiomegaly.');

        assert.equal(res.status, 200);
        assert.deepEqual(ai.calls[0]?.descriptions, ['Cardiomegaly.']);
    });

    it('ajoute les descriptions de la bibliothèque', async () => {
        const lib = await models.MedicalDescription.create({
            title: 'Épanchement', content: 'Pleural effusion.', category: 'Plèvre'
        });

        const res = await analyze(users.alice)
            .attach('file', PNG, 'radio.png')
            .field('descriptions', 'Manuelle.')
            .field('descriptions', 'Autre manuelle.')
            .field('libraryDescriptionIds', JSON.stringify([lib.id]));

        assert.equal(res.status, 200);
        assert.deepEqual(ai.calls[0].descriptions, ['Manuelle.', 'Autre manuelle.', 'Pleural effusion.']);
    });

    it('refuse une description de bibliothèque inexistante (404)', async () => {
        const res = await analyze(users.alice)
            .attach('file', PNG, 'radio.png')
            .field('libraryDescriptionIds', JSON.stringify([999]));

        assert.equal(res.status, 404);
        assert.equal(ai.calls.length, 0);
    });

    it('exige une image (400)', async () => {
        const res = await analyze(users.alice)
            .field('descriptions', 'A')
            .field('descriptions', 'B');

        assert.equal(res.status, 400);
    });

    it('exige au moins une description non vide (400)', async () => {
        const res = await analyze(users.alice)
            .attach('file', PNG, 'radio.png')
            .field('descriptions', '   ')
            .field('descriptions', '');

        assert.equal(res.status, 400);
        assert.equal(ai.calls.length, 0);
    });

    it('refuse un format non autorisé en JSON (400)', async () => {
        const res = await analyze(users.alice)
            .attach('file', Buffer.from('GIF89a'), 'radio.gif')
            .field('descriptions', 'A');

        assert.equal(res.status, 400);
        assert.match(res.body.message, /Format non autorisé/);
    });

    it('refuse un fichier de plus de 10 Mo en JSON (413)', async () => {
        const res = await analyze(users.alice)
            .attach('file', Buffer.alloc(10 * 1024 * 1024 + 1), 'radio.png')
            .field('descriptions', 'A');

        assert.equal(res.status, 413);
        assert.equal(res.body.success, false);
    });

    it('renvoie 502 et n’enregistre rien si le service IA échoue', async () => {
        ai.fail = true;

        const res = await analyze(users.alice)
            .attach('file', PNG, 'radio.png')
            .field('descriptions', 'A')
            .field('descriptions', 'B');

        assert.equal(res.status, 502);
        assert.equal(res.body.detail, 'GPU indisponible');
        assert.equal(await models.Analysis.count(), 0);
    });

    describe('rattachement à un cas expérimental', () => {
        it('rattache l’analyse à un cas actif de l’utilisateur', async () => {
            const own = await createCase(users.alice);

            const res = await analyze(users.alice)
                .attach('file', PNG, 'radio.png')
                .field('descriptions', 'A')
                .field('descriptions', 'B')
                .field('experimentalCaseId', String(own.id));

            assert.equal(res.status, 200);
            const [saved] = await models.Analysis.findAll();
            assert.equal(saved.experimentalCaseId, own.id);
        });

        it('refuse le cas d’un autre utilisateur (404)', async () => {
            const bobCase = await createCase(users.bob);

            const res = await analyze(users.alice)
                .attach('file', PNG, 'radio.png')
                .field('descriptions', 'A')
                .field('descriptions', 'B')
                .field('experimentalCaseId', String(bobCase.id));

            assert.equal(res.status, 404);
            assert.equal(ai.calls.length, 0);
        });

        it('refuse un cas archivé (403)', async () => {
            const archived = await createCase(users.alice, { status: 'archived' });

            const res = await analyze(users.alice)
                .attach('file', PNG, 'radio.png')
                .field('descriptions', 'A')
                .field('descriptions', 'B')
                .field('experimentalCaseId', String(archived.id));

            assert.equal(res.status, 403);
            assert.equal(ai.calls.length, 0);
        });

        it('refuse un identifiant de cas invalide (400)', async () => {
            const res = await analyze(users.alice)
                .attach('file', PNG, 'radio.png')
                .field('descriptions', 'A')
                .field('descriptions', 'B')
                .field('experimentalCaseId', 'abc');

            assert.equal(res.status, 400);
        });
    });
});
