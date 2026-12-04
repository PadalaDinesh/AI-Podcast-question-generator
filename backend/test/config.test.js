const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { readConfig } = require('../config');
const { migrate } = require('../migrate-env');
const { effectiveLanguage, languageMatches, generate } = require('../services/llmService');

test('legacy migration preserves public Firebase config and the latest backend Groq key', context => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'podcast-config-'));
  context.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'frontend'));
  fs.mkdirSync(path.join(root, 'backend'));
  fs.writeFileSync(path.join(root, 'frontend/.env'), 'REACT_APP_FIREBASE_API_KEY=public-test-key\nREACT_APP_FIREBASE_PROJECT_ID=test-project\nGROQ_API_KEY=old-key\n');
  fs.writeFileSync(path.join(root, 'backend/.env'), 'GROQ_API_KEY=rotated-key\nFIREBASE_PROJECT_ID=test-project\nFIREBASE_PRIVATE_KEY="line1\\nline2"\n');
  assert.equal(readConfig(root, {}).values.GROQ_API_KEY, 'rotated-key');
  migrate(root);
  const config = readConfig(root, {});
  assert.equal(config.source, 'project-root');
  assert.equal(config.values.FIREBASE_API_KEY, 'public-test-key');
  assert.equal(config.values.FIREBASE_PRIVATE_KEY, 'line1\nline2');
  assert.equal(config.values.GROQ_API_KEY, 'rotated-key');
  assert.equal(fs.existsSync(path.join(root, 'frontend/.env')), false);
  assert.equal(fs.existsSync(path.join(root, 'backend/.env')), false);
  const saved = fs.readFileSync(path.join(root, '.env'), 'utf8');
  migrate(root);
  assert.equal(fs.readFileSync(path.join(root, '.env'), 'utf8'), saved);
});

test('root configuration overrides stale environment values and is re-read after key rotation', context => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'podcast-rotation-'));
  context.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, '.env'), 'GROQ_API_KEY=first\n');
  assert.equal(readConfig(root, { GROQ_API_KEY: 'stale' }).values.GROQ_API_KEY, 'first');
  fs.writeFileSync(path.join(root, '.env'), 'GROQ_API_KEY=second\n');
  assert.equal(readConfig(root, { GROQ_API_KEY: 'stale' }).values.GROQ_API_KEY, 'second');
});

test('wrong-language responses are rejected and retried instead of silently returned', async () => {
  let count = 0;
  const result = await generate('questions', { language: 'Telugu', topic: 'Language', includeGuest: true }, null, async () => {
    count++;
    return { choices: [{ message: { content: JSON.stringify({ guestQuestions: Array(5).fill(count === 1 ? 'Why is language important?' : 'భాష ఎందుకు ముఖ్యమైనది?') }) } }] };
  });
  assert.equal(count, 2);
  assert.equal(languageMatches(result, 'Telugu', 'questions'), true);
  assert.equal(effectiveLanguage({ language: 'Auto', topic: 'తెలుగు భాష ఎందుకు ముఖ్యమైనది?' }), 'Telugu');
});
