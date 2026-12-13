const { app, request, resetDatabase, auth, PASSWORD } = require('./helpers');
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

describe('Rôles : routes réservées au super_admin', () => {
    let users;

    beforeEach(async () => {
        users = await resetDatabase();
    });

    describe('/api/users', () => {
        it('refuse la liste des utilisateurs à un utilisateur simple (403)', async () => {
            const res = await request(app).get('/api/users').set(auth(users.alice));

            assert.equal(res.status, 403);
        });

        it('refuse la création d’un compte à un utilisateur simple (403)', async () => {
            const res = await request(app)
                .post('/api/users')
                .set(auth(users.alice))
                .send({ nom: 'X', prenom: 'Y', email: 'x@test.fr', password: PASSWORD, role: 'super_admin' });

            assert.equal(res.status, 403);
        });

        it('empêche un utilisateur simple de désactiver un compte (403)', async () => {
            const res = await request(app)
                .patch(`/api/users/${users.bob.id}/status`)
                .set(auth(users.alice))
                .send({ isActive: false });

            assert.equal(res.status, 403);
            await users.bob.reload();
            assert.equal(users.bob.isActive, true);
        });

        it('donne la liste au super_admin, sans les mots de passe', async () => {
            const res = await request(app).get('/api/users').set(auth(users.admin));

            assert.equal(res.status, 200);

            const body = JSON.stringify(res.body);
            assert.ok(body.includes('alice@test.fr'));
            assert.ok(!body.includes('"password"'), 'aucun champ password ne doit être renvoyé');
        });
    });

    describe('/api/medical-descriptions', () => {
        const description = { title: 'Cardiomégalie', content: 'The heart is enlarged.', category: 'Cardiomegaly' };

        it('refuse une catégorie hors de la liste autorisée (400)', async () => {
            const res = await request(app)
                .post('/api/medical-descriptions')
                .set(auth(users.admin))
                .send({ ...description, category: 'Inventée' });

            assert.equal(res.status, 400);
        });

        it('permet la lecture à tout utilisateur connecté', async () => {
            const res = await request(app).get('/api/medical-descriptions').set(auth(users.alice));

            assert.equal(res.status, 200);
        });

        it('refuse la création à un utilisateur simple (403)', async () => {
            const res = await request(app)
                .post('/api/medical-descriptions')
                .set(auth(users.alice))
                .send(description);

            assert.equal(res.status, 403);
        });

        it('autorise la création au super_admin (201)', async () => {
            const res = await request(app)
                .post('/api/medical-descriptions')
                .set(auth(users.admin))
                .send(description);

            assert.equal(res.status, 201);
        });
    });
});
