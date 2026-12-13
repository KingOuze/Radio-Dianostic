const app = require('./app');
const { port } = require('./config/env');

app.listen(port, () => {
    console.log(`Radio-Diagnostic Backend démarré sur le port ${port}`);
});