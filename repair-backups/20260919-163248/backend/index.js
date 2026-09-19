const path = require('path');
require('dotenv').config({ path: process.env.PODCAST_ENV_PATH || path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const ai = require('./services/llmService');
const firebase = require('./services/firebaseService');
const app = express();
app.disable('x-powered-by');
app.use(helmet());
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000,http://127.0.0.1:3000,http://localhost:5050').split(',').map(origin => origin.trim());
app.use(cors({ origin(origin, callback) { callback(null, !origin || allowedOrigins.includes(origin)); } }));
app.use(express.json({ limit: '512kb' }));
app.get('/health', (request, response) => response.json({ status: 'OK' }));
app.get('/api/config', (request, response) => {
  const publicValue = name => process.env[`REACT_APP_FIREBASE_${name}`] || process.env[`FIREBASE_${name}`] || undefined;
  response.json({ aiConfigured: ai.configured(), cloudConfigured: firebase.configured(), firebase: { apiKey: publicValue('API_KEY'), authDomain: publicValue('AUTH_DOMAIN'), projectId: publicValue('PROJECT_ID'), appId: publicValue('APP_ID') } });
});
app.use('/api/podcasts', require('./routes/podcastRoutes'));
app.use('/api', (request, response) => response.status(404).json({ error: 'API route not found.' }));
app.use(express.static(path.join(__dirname, '../frontend/build')));
app.get('*', (request, response, next) => response.sendFile(path.join(__dirname, '../frontend/build/index.html'), error => error && next(error)));
app.use((error, request, response, next) => {
  const expected = error.constructor.name === 'AppError';
  const status = expected ? error.status : error.type === 'entity.parse.failed' ? 400 : error.type === 'entity.too.large' ? 413 : 500;
  response.status(status).json({ error: expected ? error.message : status === 400 ? 'Invalid JSON request.' : status === 413 ? 'This request is too large.' : 'The request could not be completed. Check Firebase configuration and try again.' });
});
if (require.main === module) {
  const port = Number(process.env.PORT) || 5000;
  const host = process.env.HOST || '0.0.0.0';
  const server = app.listen(port, host, () => console.log(`AI Podcast Studio is running at http://localhost:${port}`));
  server.on('error', error => { console.error(error.code === 'EADDRINUSE' ? `Port ${port} is already in use. Stop the other server or change PORT.` : 'Server could not start.'); process.exitCode = 1; });
}
module.exports = app;
