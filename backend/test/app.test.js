const { app, request, resetDatabase, PASSWORD } = require('./helpers');
const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');

describe('Comportement général de l’API', () => {
    before(async () => {
        await resetDatabase();
    });

    it('renvoie un 404 JSON pour une route inconnue', async () => {
        const res = await request(app).get('/api/nexiste-pas');

        assert.equal(res.status, 404);
        assert.equal(res.body.success, false);
    });

    it('renvoie un 400 JSON pour un corps JSON mal formé', async () => {
        const res = await request(app)
            .post('/api/auth/login')
            .set('Content-Type', 'application/json')
            .send('{mauvais');

        assert.equal(res.status, 400);
        assert.equal(res.body.success, false);
    });

    it('CORS : autorise le frontend et pas une autre origine', async () => {
        const allowed = await request(app).get('/api/nexiste-pas').set('Origin', 'http://localhost:5173');
        const other = await request(app).get('/api/nexiste-pas').set('Origin', 'http://site-pirate.com');

        assert.equal(allowed.headers['access-control-allow-origin'], 'http://localhost:5173');
        assert.equal(other.headers['access-control-allow-origin'], undefined);
    });

    it('/api/health répond même si le service IA est injoignable', async () => {
        const res = await request(app).get('/api/health');

        assert.equal(res.status, 200);
        assert.equal(res.body.backend.status, 'healthy');
        assert.ok(res.body.ai);
    });

    // En dernier : ce test épuise la limite de tentatives de connexion.
    it('bloque la connexion après 10 échecs (429), y compris avec le bon mot de passe', async () => {
        for (let i = 0; i < 10; i++) {
            const res = await request(app)
                .post('/api/auth/login')
                .send({ email: 'alice@test.fr', password: 'mauvais' });
            assert.equal(res.status, 401);
        }

        const blocked = await request(app)
            .post('/api/auth/login')
            .send({ email: 'alice@test.fr', password: PASSWORD });

        assert.equal(blocked.status, 429);
        assert.match(blocked.body.message, /Trop de tentatives/);
    });
});
