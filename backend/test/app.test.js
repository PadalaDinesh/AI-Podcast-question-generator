const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../index');
const validation = require('../validation');
const { generate } = require('../services/llmService');
const { searchSources } = require('../services/researchService');
const server = app.listen(0, '127.0.0.1');
after(() => new Promise(resolve => server.close(resolve)));
const url = route => `http://127.0.0.1:${server.address().port}${route}`;
const brief = { podcastName: 'Test Studio', topic: 'Learning a new language', tone: 'Educational', hosts: 2, includeGuest: true, guestName: 'A language teacher', language: 'English' };
const outline = {
  episodeTitle: 'A new language', estimatedTotalDuration: '30 minutes',
  segments: Array.from({ length: 6 }, (_, index) => ({ title: `Segment ${index + 1}`, talkingPoints: ['First idea', 'Second idea', 'Third idea'], duration: '5 minutes', transition: 'Next idea' })),
  guestQuestions: ['Why?', 'How?', 'When?', 'Where?', 'What next?'],
};

test('startup and health do not require real credentials', async () => {
  const result = await fetch(url('/health'));
  assert.equal(result.status, 200);
  assert.equal((await result.json()).status, 'OK');
});

test('public configuration never exposes service-account or LLM secrets', async () => {
  const config = await (await fetch(url('/api/config'))).json();
  assert.deepEqual(Object.keys(config).sort(), ['aiConfigured', 'authConfigured', 'cloudConfigured', 'firebase', 'source']);
  assert.ok(Object.keys(config.firebase).every(key => ['apiKey', 'authDomain', 'projectId', 'appId'].includes(key)));
});

test('library routes reject a forged userId without an ID token', async () => {
  for (const route of ['/api/podcasts/my-podcasts?userId=victim', '/api/podcasts/podcast/known-id']) {
    assert.equal((await fetch(url(route))).status, 401);
  }
  assert.equal((await fetch(url('/api/podcasts/save'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: 'victim', scriptData: outline }) })).status, 401);
});

test('missing and invalid input returns 400 before calling a provider', async () => {
  const response = await fetch(url('/api/podcasts/generate'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: { topic: 'x' } }) });
  assert.equal(response.status, 400);
  const invalid = await fetch(url('/api/podcasts/generate'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
  assert.equal(invalid.status, 400);
});

test('outline validator enforces segment and talking-point counts', () => {
  assert.equal(validation.outline(outline, true).segments.length, 6);
  assert.throws(() => validation.outline({ ...outline, segments: outline.segments.slice(0, 4) }, true));
  assert.throws(() => validation.segment({ ...outline.segments[0], talkingPoints: ['One'] }));
  assert.deepEqual(validation.outline(outline, false).guestQuestions, []);
});

test('saved episodes preserve edits and allow deleted guest questions', () => {
  const saved = validation.episode({ ...outline, episodeTitle: 'My edited title', guestQuestions: [], settings: brief });
  assert.equal(saved.episodeTitle, 'My edited title');
  assert.equal(saved.settings.language, 'English');
  assert.deepEqual(saved.guestQuestions, []);
});

test('LLM receives language, hosts and guest context and validates its response', async () => {
  const result = await generate('outline', brief, null, async request => {
    const prompt = JSON.parse(request.messages[1].content);
    assert.equal(prompt.brief.language, 'English');
    assert.equal(prompt.brief.hosts, 2);
    assert.equal(prompt.brief.guestName, brief.guestName);
    return { choices: [{ message: { content: JSON.stringify(outline) } }] };
  });
  assert.equal(result.segments.length, 6);
});

test('invalid or incomplete provider responses produce a useful gateway error', async () => {
  for (const content of ['not JSON', '{}', 'null']) {
    await assert.rejects(generate('outline', brief, null, async () => ({ choices: [{ message: { content } }] })), error => error.status === 502);
  }
});

test('Deep Dive uses only the selected segment and validates all sections', async () => {
  const response = { researchNotes: ['Paragraph one', 'Paragraph two'], additionalPoints: ['One', 'Two', 'Three'], followUpQuestions: ['Why?', 'How?', 'When?'] };
  const result = await generate('deepDive', brief, outline.segments[2], async request => {
    assert.equal(JSON.parse(request.messages[1].content).segment.title, 'Segment 3');
    return { choices: [{ message: { content: JSON.stringify(response) } }] };
  });
  assert.deepEqual(result, response);
});

test('Deep Dive retries malformed output and accepts common snake_case fields', async () => {
  let attempts = 0;
  const result = await generate('deepDive', brief, outline.segments[0], async () => {
    attempts++;
    return { choices: [{ message: { content: attempts === 1 ? '{}' : JSON.stringify({ research_notes: ['First paragraph', 'Second paragraph'], additional_points: ['One', 'Two', 'Three'], follow_up_questions: ['Why?', 'How?', 'When?'] }) } }] };
  });
  assert.equal(attempts, 2);
  assert.equal(result.researchNotes.length, 2);
});

test('research search uses a fixed host and returns only real retrieved pages', async () => {
  const sources = await searchSources('language', async url => {
    assert.equal(url.hostname, 'en.wikipedia.org');
    return { ok: true, json: async () => ({ query: { pages: { 42: { index: 1, pageid: 42, title: 'Language', extract: 'A source excerpt' } } } }) };
  });
  assert.equal(sources[0].url, 'https://en.wikipedia.org/?curid=42');
  await assert.rejects(searchSources('missing', async () => ({ ok: true, json: async () => ({}) })), error => error.status === 404);
});

test('research persists notes and rejects invented source IDs and unsafe links', () => {
  const research = { summary: 'A summary', findings: [{ text: 'An idea', sourceIds: ['1'] }], verificationQuestions: ['Is it current?'], sources: [{ id: '1', title: 'Language', url: 'https://en.wikipedia.org/?curid=42', excerpt: 'Excerpt' }], retrievedAt: new Date().toISOString(), notes: 'My research notes' };
  const saved = validation.episode({ ...outline, settings: brief, research });
  assert.equal(saved.research.notes, 'My research notes');
  assert.throws(() => validation.researchBrief({ ...research, findings: [{ text: 'Invented citation', sourceIds: ['99'] }] }, research.sources));
  assert.throws(() => validation.episode({ ...outline, settings: brief, research: { ...research, sources: [{ ...research.sources[0], url: 'javascript:alert(1)' }] } }));
});
