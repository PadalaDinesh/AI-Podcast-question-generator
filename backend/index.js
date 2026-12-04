const path = require('path');
const { readConfig, publicConfig } = require('./config');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const ai = require('./services/llmService');
const firebase = require('./services/firebaseService');
const app = express();
app.disable('x-powered-by');
app.use(helmet());
const allowedOrigins = (readConfig().values.FRONTEND_URL || 'http://localhost:3000,http://127.0.0.1:3000,http://localhost:5050').split(',').map(origin => origin.trim());
app.use(cors({ origin(origin, callback) { callback(null, !origin || allowedOrigins.includes(origin)); } }));
app.use(express.json({ limit: '512kb' }));
app.get('/health', (request, response) => response.json({ status: 'OK' }));
app.get('/api/config', (request, response) => {
  response.set('Cache-Control', 'no-store');
  response.json(publicConfig());
});
app.use('/api/podcasts', require('./routes/podcastRoutes'));
app.use('/api', (request, response) => response.status(404).json({ error: 'API route not found.' }));
app.use(express.static(path.join(__dirname, '../frontend/build')));
app.get('*', (request, response, next) => response.sendFile(path.join(__dirname, '../frontend/build/index.html'), error => error && next(error)));
app.use((error, request, response, next) => {
  console.error('Backend error:', {
    name: error.name,
    message: error.message,
    code: error.code,
    status: error.status,
    path: request.originalUrl,
    method: request.method,
  });

  const expected = error.constructor.name === 'AppError';

  const status = expected
    ? error.status
    : error.type === 'entity.parse.failed'
      ? 400
      : error.type === 'entity.too.large'
        ? 413
        : 500;

  response.status(status).json({
    error: expected
      ? error.message
      : status === 400
        ? 'Invalid JSON request.'
        : status === 413
          ? 'This request is too large.'
          : 'The request could not be completed. Check backend logs.',
  });
});
if (require.main === module) {
  const port = Number(readConfig().values.PORT) || 5000;
  const host = readConfig().values.HOST || '0.0.0.0';
  const server = app.listen(port, host, () => console.log(`AI Podcast Studio is running at http://localhost:${port}`));
  server.on('error', error => { console.error(error.code === 'EADDRINUSE' ? `Port ${port} is already in use. Stop the other server or change PORT.` : 'Server could not start.'); process.exitCode = 1; });
}
module.exports = app;
