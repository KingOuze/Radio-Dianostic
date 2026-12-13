const fs = require('fs');
const path = require('path');
const {
    app, request, resetDatabase, auth, createAnalysis, createCase, uploadDir, models
} = require('./helpers');
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

describe('Cloisonnement des données entre utilisateurs', () => {
    let users;

    beforeEach(async () => {
        users = await resetDatabase();
    });

    describe('Historique des analyses', () => {
        it('un utilisateur ne voit que ses propres analyses', async () => {
            await createAnalysis(users.alice, { filename: 'alice.png' });
            await createAnalysis(users.bob, { filename: 'bob.png' });

            const res = await request(app).get('/api/history').set(auth(users.alice));

            assert.equal(res.status, 200);
            assert.deepEqual(res.body.analyses.map(a => a.filename), ['alice.png']);
        });

        it('le super_admin voit toutes les analyses', async () => {
            await createAnalysis(users.alice);
            await createAnalysis(users.bob);

            const res = await request(app).get('/api/history').set(auth(users.admin));

            assert.equal(res.body.total, 2);
        });

        it('l’analyse d’un autre utilisateur est introuvable (404)', async () => {
            const analysis = await createAnalysis(users.bob);

            const res = await request(app).get(`/api/history/${analysis.id}`).set(auth(users.alice));

            assert.equal(res.status, 404);
        });

        it('l’image d’un autre utilisateur est introuvable (404)', async () => {
            const analysis = await createAnalysis(users.bob);

            const res = await request(app).get(`/api/history/${analysis.id}/image`).set(auth(users.alice));

            assert.equal(res.status, 404);
        });

        it('un utilisateur ne peut pas supprimer l’analyse d’un autre', async () => {
            const analysis = await createAnalysis(users.bob);

            const res = await request(app).delete(`/api/history/${analysis.id}`).set(auth(users.alice));

            assert.equal(res.status, 404);
            assert.ok(await models.Analysis.findByPk(analysis.id));
        });

        it('la suppression retire aussi l’image du disque', async () => {
            const filename = 'a-supprimer.png';
            fs.mkdirSync(uploadDir, { recursive: true });
            fs.writeFileSync(path.join(uploadDir, filename), 'x');

            const analysis = await createAnalysis(users.alice, {
                imagePath: `uploads/analyses/${filename}`
            });

            const res = await request(app).delete(`/api/history/${analysis.id}`).set(auth(users.alice));

            assert.equal(res.status, 200);
            assert.equal(fs.existsSync(path.join(uploadDir, filename)), false);
        });

        it('un imagePath piégé ne permet pas de lire hors du dossier des images', async () => {
            const analysis = await createAnalysis(users.alice, {
                imagePath: '../../../../etc/passwd'
            });

            const res = await request(app).get(`/api/history/${analysis.id}/image`).set(auth(users.alice));

            assert.notEqual(res.status, 200);
            assert.ok(!String(res.text).includes('root:'));
        });

        it('refuse un identifiant invalide (400)', async () => {
            const res = await request(app).get('/api/history/abc').set(auth(users.alice));

            assert.equal(res.status, 400);
        });
    });

    describe('Cas expérimentaux', () => {
        it('un utilisateur ne voit que ses propres cas', async () => {
            await createCase(users.alice, { title: 'Cas Alice' });
            await createCase(users.bob, { title: 'Cas Bob' });

            const res = await request(app).get('/api/experimental-cases').set(auth(users.alice));

            assert.equal(res.status, 200);
            assert.deepEqual(res.body.cases.map(c => c.title), ['Cas Alice']);
        });

        it('le cas d’un autre utilisateur est introuvable en lecture, modification et suppression', async () => {
            const bobCase = await createCase(users.bob);
            const url = `/api/experimental-cases/${bobCase.id}`;

            const get = await request(app).get(url).set(auth(users.alice));
            const put = await request(app).put(url).set(auth(users.alice)).send({ title: 'Piraté' });
            const del = await request(app).delete(url).set(auth(users.alice));

            assert.equal(get.status, 404);
            assert.equal(put.status, 404);
            assert.equal(del.status, 404);

            await bobCase.reload();
            assert.equal(bobCase.title, 'Cas de test');
        });

        it('le super_admin peut consulter le cas de n’importe qui', async () => {
            const bobCase = await createCase(users.bob);

            const res = await request(app).get(`/api/experimental-cases/${bobCase.id}`).set(auth(users.admin));

            assert.equal(res.status, 200);
        });

        it('la création rattache le cas à l’utilisateur connecté et génère un code', async () => {
            const res = await request(app)
                .post('/api/experimental-cases')
                .set(auth(users.alice))
                .send({ title: '  Nouveau cas  ', userId: users.bob.id });

            assert.equal(res.status, 201);
            assert.equal(res.body.experimentalCase.userId, users.alice.id);
            assert.equal(res.body.experimentalCase.title, 'Nouveau cas');
            assert.match(res.body.experimentalCase.caseCode, /^CASE-[0-9A-F]{8}$/);
        });

        it('exige un titre (400) et un statut valide (400)', async () => {
            const noTitle = await request(app)
                .post('/api/experimental-cases')
                .set(auth(users.alice))
                .send({ title: '   ' });

            const own = await createCase(users.alice);
            const badStatus = await request(app)
                .put(`/api/experimental-cases/${own.id}`)
                .set(auth(users.alice))
                .send({ status: 'supprimé' });

            assert.equal(noTitle.status, 400);
            assert.equal(badStatus.status, 400);
        });

        it('supprimer un cas conserve ses analyses (experimentalCaseId remis à null)', async () => {
            const own = await createCase(users.alice);
            const analysis = await createAnalysis(users.alice, { experimentalCaseId: own.id });

            const res = await request(app).delete(`/api/experimental-cases/${own.id}`).set(auth(users.alice));

            assert.equal(res.status, 200);
            await analysis.reload();
            assert.equal(analysis.experimentalCaseId, null);
        });
    });
});
