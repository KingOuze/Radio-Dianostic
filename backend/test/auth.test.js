const { app, request, resetDatabase, tokenFor, auth, PASSWORD } = require('./helpers');
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

describe('Authentification', () => {
    let users;

    beforeEach(async () => {
        users = await resetDatabase();
    });

    describe('POST /api/auth/login', () => {
        it('connecte un utilisateur et renvoie un token sans le mot de passe', async () => {
            const res = await request(app)
                .post('/api/auth/login')
                .send({ email: 'alice@test.fr', password: PASSWORD });

            assert.equal(res.status, 200);
            assert.ok(res.body.token);
            assert.equal(res.body.user.email, 'alice@test.fr');
            assert.equal(res.body.user.role, 'user');
            assert.equal(res.body.user.password, undefined);
        });

        it('ignore la casse et les espaces de l’e-mail', async () => {
            const res = await request(app)
                .post('/api/auth/login')
                .send({ email: '  ALICE@Test.fr ', password: PASSWORD });

            assert.equal(res.status, 200);
        });

        it('refuse un mauvais mot de passe (401)', async () => {
            const res = await request(app)
                .post('/api/auth/login')
                .send({ email: 'alice@test.fr', password: 'mauvais' });

            assert.equal(res.status, 401);
            assert.equal(res.body.token, undefined);
        });

        it('donne le même message pour un e-mail inconnu et un mauvais mot de passe', async () => {
            const unknown = await request(app)
                .post('/api/auth/login')
                .send({ email: 'personne@test.fr', password: PASSWORD });
            const wrong = await request(app)
                .post('/api/auth/login')
                .send({ email: 'alice@test.fr', password: 'mauvais' });

            assert.equal(unknown.status, 401);
            assert.equal(unknown.body.message, wrong.body.message);
        });

        it('refuse un compte désactivé (403)', async () => {
            const res = await request(app)
                .post('/api/auth/login')
                .send({ email: 'inactif@test.fr', password: PASSWORD });

            assert.equal(res.status, 403);
        });

        it('exige l’e-mail et le mot de passe (400)', async () => {
            const res = await request(app)
                .post('/api/auth/login')
                .send({ email: 'alice@test.fr' });

            assert.equal(res.status, 400);
        });
    });

    describe('Middleware requireAuth (GET /api/auth/me)', () => {
        it('renvoie le profil avec un token valide', async () => {
            const res = await request(app).get('/api/auth/me').set(auth(users.alice));

            assert.equal(res.status, 200);
            assert.equal(res.body.user.email, 'alice@test.fr');
            assert.equal(res.body.user.password, undefined);
        });

        it('refuse une requête sans token (401)', async () => {
            const res = await request(app).get('/api/auth/me');

            assert.equal(res.status, 401);
        });

        it('refuse un token signé avec une autre clé (401)', async () => {
            const jwt = require('jsonwebtoken');
            const forged = jwt.sign({ id: users.admin.id, role: 'super_admin' }, 'your_secret_key');

            const res = await request(app)
                .get('/api/auth/me')
                .set('Authorization', `Bearer ${forged}`);

            assert.equal(res.status, 401);
        });

        it('refuse un token expiré (401)', async () => {
            const expired = tokenFor(users.alice, { expiresIn: -10 });

            const res = await request(app)
                .get('/api/auth/me')
                .set('Authorization', `Bearer ${expired}`);

            assert.equal(res.status, 401);
        });

        it('refuse le token d’un compte désactivé depuis sa connexion (401)', async () => {
            const headers = auth(users.alice);
            await users.alice.update({ isActive: false });

            const res = await request(app).get('/api/auth/me').set(headers);

            assert.equal(res.status, 401);
        });

        it('refuse le token d’un compte supprimé (401)', async () => {
            const headers = auth(users.bob);
            await users.bob.destroy();

            const res = await request(app).get('/api/auth/me').set(headers);

            assert.equal(res.status, 401);
        });
    });
});
