import { scriptText } from './script';

test('exports edited multilingual content including expansion and guest questions', () => {
  const episode = {
    episodeTitle: 'భాష మరియు స్నేహం',
    estimatedTotalDuration: '5 minutes',
    settings: { podcastName: 'Studio', language: 'Telugu', topic: 'Languages', tone: 'Conversational', hosts: 2 },
    segments: [{ title: 'Edited segment', duration: '5 minutes', talkingPoints: ['An edited point'], transition: 'My transition', deepDive: { researchNotes: ['Expanded research'], additionalPoints: ['Another idea'], followUpQuestions: ['A follow-up?'] } }],
    guestQuestions: ['An edited guest question?'],
    research: { summary: 'Research summary', findings: [{ text: 'Source-backed finding', sourceIds: ['1'] }], verificationQuestions: ['Still current?'], sources: [{ id: '1', title: 'Language', url: 'https://en.wikipedia.org/?curid=42' }], notes: 'My own notes', retrievedAt: '2026-09-19T00:00:00.000Z' },
  };
  const markdown = scriptText(episode);
  for (const content of ['భాష మరియు స్నేహం', 'Edited segment', 'An edited point', 'My transition', 'Expanded research', 'Another idea', 'A follow-up?', 'An edited guest question?']) expect(markdown).toContain(content);
  expect(markdown).toContain('# భాష మరియు స్నేహం');
  expect(markdown).toContain('Source-backed finding [1]');
  expect(markdown).toContain('https://en.wikipedia.org/?curid=42');
  expect(markdown).toContain('My own notes');
  expect(scriptText(episode, false)).not.toContain('# ');
});
