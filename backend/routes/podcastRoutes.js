const express = require('express');
const validation = require('../validation');
const ai = require('../services/llmService');
const firebase = require('../services/firebaseService');
const { research } = require('../services/researchService');
const router = express.Router();
const wrap = action => (request, response, next) => Promise.resolve(action(request, response)).catch(next);
const windows = new Map();

function rateLimit(request, response, next) {
  const now = Date.now();
  for (const [key, value] of windows) if (value.expires < now) windows.delete(key);
  const key = request.ip;
  const window = windows.get(key) || { count: 0, expires: now + 60000 };
  window.count++;
  windows.set(key, window);
  if (window.count > 12) { response.set('Retry-After', '60'); return next(new validation.AppError(429, 'Too many AI requests. Please wait a minute.')); }
  next();
}

router.post('/generate', rateLimit, wrap(async (request, response) => {
  const brief = validation.settings({ ...request.body.data, language: request.body.language || request.body.data?.language });
  response.json(await ai.generate('outline', brief));
}));
router.post('/expand', rateLimit, wrap(async (request, response) => {
  const brief = validation.settings(request.body.data);
  response.json(await ai.generate('deepDive', brief, validation.segment(request.body.segment)));
}));
router.post('/questions', rateLimit, wrap(async (request, response) => {
  const brief = validation.settings(request.body.data);
  if (!brief.includeGuest) throw new validation.AppError(400, 'Enable a guest in the episode brief first.');
  response.json(await ai.generate('questions', brief));
}));
router.post('/research', rateLimit, wrap(async (request, response) => {
  const brief = validation.settings(request.body.data);
  const query = request.body.query || brief.topic;
  if (typeof query !== 'string' || query.trim().length < 3 || query.length > 300) throw new validation.AppError(400, 'Enter a research query between 3 and 300 characters.');
  response.json(await research(brief, query.trim()));
}));
router.post('/save', firebase.authenticate, wrap(async (request, response) => {
  const data = validation.episode(request.body.scriptData);
  const result = await firebase.savePodcastScript(request.userId, data, request.body.scriptData?.id);
  response.json({ success: true, ...result });
}));
router.get('/my-podcasts', firebase.authenticate, wrap(async (request, response) => response.json(await firebase.getPodcasts(request.userId))));
router.get('/podcast/:id', firebase.authenticate, wrap(async (request, response) => response.json(await firebase.getPodcastById(request.userId, request.params.id))));

module.exports = router;
