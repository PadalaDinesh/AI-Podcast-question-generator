const http = require('http');
const path = require('path');
const { readConfig } = require('../../backend/config');

module.exports = function setupProxy(app) {
  app.use(['/api', '/health'], (request, response) => {
    const config = readConfig(path.resolve(__dirname, '../..'), {}).values;
    const upstream = http.request({ hostname: '127.0.0.1', port: Number(config.PORT) || 5000, path: request.originalUrl, method: request.method, headers: { ...request.headers, host: `127.0.0.1:${Number(config.PORT) || 5000}` }, timeout: 95000 }, result => {
      response.writeHead(result.statusCode, result.headers);
      result.pipe(response);
    });
    upstream.on('timeout', () => upstream.destroy());
    upstream.on('error', () => { if (!response.headersSent) response.status(502).json({ error: 'Backend is offline. Start npm start in backend; use the PORT from the project-root .env.' }); else response.end(); });
    request.on('aborted', () => upstream.destroy());
    request.pipe(upstream);
  });
};
