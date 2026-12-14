const { app, request, resetDatabase, auth, createAnalysis, models } = require('./helpers');
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const CARDIO = 'A chest radiograph showing cardiomegaly.';
const NORMAL = 'The lungs appear clear.';

function analysisWithResults(user) {
    return createAnalysis(user, {
        totalDescriptions: 2,
        results: {
            descriptions: [CARDIO, NORMAL],
            response: {
                results: [
                    { description: CARDIO, similarity: 0.41 },
                    { description: NORMAL, similarity: 0.12 }
                ]
            }
        }
    });
}

describe('Avis des experts (/api/history/:id/feedback)', () => {
    let users;
    let analysis;
    let url;

    beforeEach(async () => {
        users = await resetDatabase();
        analysis = await analysisWithResults(users.alice);
        url = `/api/history/${analysis.id}/feedback`;
    });

    describe('enregistrement', () => {
        it('crée un avis (201) puis le modifie (200) sans le dupliquer', async () => {
            const created = await request(app).put(url).set(auth(users.alice))
                .send({ description: CARDIO, verdict: 'pertinent' });

            assert.equal(created.status, 201);
            assert.equal(created.body.feedback.verdict, 'pertinent');
            assert.equal(created.body.feedback.isMine, true);

            const updated = await request(app).put(url).set(auth(users.alice))
                .send({ description: CARDIO, verdict: 'incertain', comment: '  Silhouette limite.  ' });

            assert.equal(updated.status, 200);
            assert.equal(updated.body.feedback.verdict, 'incertain');
            assert.equal(updated.body.feedback.comment, 'Silhouette limite.');
            assert.equal(await models.AnalysisFeedback.count(), 1);
        });

        it('un commentaire vide est enregistré comme null', async () => {
            const res = await request(app).put(url).set(auth(users.alice))
                .send({ description: CARDIO, verdict: 'pertinent', comment: '   ' });

            assert.equal(res.body.feedback.comment, null);
        });

        it('refuse un avis inconnu (400)', async () => {
            const res = await request(app).put(url).set(auth(users.alice))
                .send({ description: CARDIO, verdict: 'peut-être' });

            assert.equal(res.status, 400);
        });

        it('refuse une description absente des résultats de l’analyse (400)', async () => {
            const res = await request(app).put(url).set(auth(users.alice))
                .send({ description: 'Une phrase inventée.', verdict: 'pertinent' });

            assert.equal(res.status, 400);
            assert.equal(await models.AnalysisFeedback.count(), 0);
        });

        it('refuse un commentaire de plus de 1000 caractères (400)', async () => {
            const res = await request(app).put(url).set(auth(users.alice))
                .send({ description: CARDIO, verdict: 'pertinent', comment: 'x'.repeat(1001) });

            assert.equal(res.status, 400);
        });

        it('refuse un identifiant d’analyse invalide (400)', async () => {
            const res = await request(app).put('/api/history/abc/feedback').set(auth(users.alice))
                .send({ description: CARDIO, verdict: 'pertinent' });

            assert.equal(res.status, 400);
        });
    });

    describe('accès', () => {
        it('exige une connexion (401)', async () => {
            const res = await request(app).put(url).send({ description: CARDIO, verdict: 'pertinent' });

            assert.equal(res.status, 401);
        });

        it('un autre utilisateur ne peut ni lire ni donner d’avis (404)', async () => {
            const get = await request(app).get(url).set(auth(users.bob));
            const put = await request(app).put(url).set(auth(users.bob))
                .send({ description: CARDIO, verdict: 'non_pertinent' });

            assert.equal(get.status, 404);
            assert.equal(put.status, 404);
            assert.equal(await models.AnalysisFeedback.count(), 0);
        });

        it('le super_admin peut donner son propre avis, distinct de celui de l’auteur', async () => {
            await request(app).put(url).set(auth(users.alice))
                .send({ description: CARDIO, verdict: 'pertinent' });
            const admin = await request(app).put(url).set(auth(users.admin))
                .send({ description: CARDIO, verdict: 'non_pertinent' });

            assert.equal(admin.status, 201);
            assert.equal(await models.AnalysisFeedback.count(), 2);
        });
    });

    describe('lecture', () => {
        it('renvoie les avis de tous les experts, avec leur auteur et isMine', async () => {
            await request(app).put(url).set(auth(users.alice))
                .send({ description: CARDIO, verdict: 'pertinent' });
            await request(app).put(url).set(auth(users.admin))
                .send({ description: NORMAL, verdict: 'incertain', comment: 'À revoir' });

            const res = await request(app).get(url).set(auth(users.alice));

            assert.equal(res.status, 200);
            assert.equal(res.body.total, 2);
            assert.deepEqual(res.body.verdicts, ['pertinent', 'non_pertinent', 'incertain']);

            const mine = res.body.feedbacks.find(f => f.isMine);
            const other = res.body.feedbacks.find(f => !f.isMine);

            assert.equal(mine.description, CARDIO);
            assert.equal(other.user.id, users.admin.id);
            assert.equal(other.comment, 'À revoir');
            assert.equal(other.user.password, undefined);
            assert.equal(other.user.email, undefined);
        });
    });

    describe('retrait', () => {
        it('retire uniquement son propre avis', async () => {
            await request(app).put(url).set(auth(users.alice))
                .send({ description: CARDIO, verdict: 'pertinent' });
            await request(app).put(url).set(auth(users.admin))
                .send({ description: CARDIO, verdict: 'non_pertinent' });

            const res = await request(app).delete(url).set(auth(users.alice))
                .send({ description: CARDIO });

            assert.equal(res.status, 200);

            const remaining = await models.AnalysisFeedback.findAll();
            assert.equal(remaining.length, 1);
            assert.equal(remaining[0].userId, users.admin.id);
        });

        it('renvoie 404 s’il n’y a pas d’avis à retirer', async () => {
            const res = await request(app).delete(url).set(auth(users.alice))
                .send({ description: CARDIO });

            assert.equal(res.status, 404);
        });

        it('supprimer l’analyse supprime ses avis', async () => {
            await request(app).put(url).set(auth(users.alice))
                .send({ description: CARDIO, verdict: 'pertinent' });

            const res = await request(app).delete(`/api/history/${analysis.id}`).set(auth(users.alice));

            assert.equal(res.status, 200);
            assert.equal(await models.AnalysisFeedback.count(), 0);
        });
    });
});
