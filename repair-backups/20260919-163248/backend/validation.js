class AppError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function text(value, name, max = 2000, min = 1) {
  if (typeof value !== 'string' || value.trim().length < min || value.length > max) throw new AppError(400, `${name} must contain ${min}–${max} characters.`);
  return value.trim();
}

function list(value, name, min, max) {
  if (!Array.isArray(value) || value.length < min || value.length > max) throw new AppError(400, `${name} must contain ${min}–${max} items.`);
  return value.map(item => text(item, name, 5000));
}

function settings(value) {
  if (!value || typeof value !== 'object') throw new AppError(400, 'An episode brief is required.');
  const hosts = Number(value.hosts);
  if (!Number.isInteger(hosts) || hosts < 1 || hosts > 4) throw new AppError(400, 'Choose between 1 and 4 hosts.');
  if (typeof value.includeGuest !== 'boolean') throw new AppError(400, 'Guest selection must be true or false.');
  return {
    podcastName: text(value.podcastName, 'Podcast name', 120),
    topic: text(value.topic, 'Topic', 2000, 5),
    tone: text(value.tone, 'Tone', 60),
    hosts,
    includeGuest: value.includeGuest,
    guestName: value.includeGuest ? text(value.guestName, 'Guest name / expertise', 200) : '',
    language: text(value.language || 'English', 'Language', 60),
  };
}

function deepDive(value) {
  if (!value || typeof value !== 'object') throw new AppError(400, 'Deep Dive data is missing.');
  return {
    researchNotes: list(value.researchNotes, 'Research notes', 2, 3),
    additionalPoints: list(value.additionalPoints, 'Additional points', 3, 5),
    followUpQuestions: list(value.followUpQuestions, 'Follow-up questions', 3, 5),
  };
}

function segment(value) {
  if (!value || typeof value !== 'object') throw new AppError(400, 'Segment data is missing.');
  return {
    title: text(value.title, 'Segment title', 300),
    talkingPoints: list(value.talkingPoints, 'Talking points', 3, 5),
    duration: text(value.duration, 'Segment duration', 80),
    transition: text(value.transition, 'Transition', 3000),
    ...(value.deepDive ? { deepDive: deepDive(value.deepDive) } : {}),
  };
}

function outline(value, includeGuest, generated = true) {
  if (!value || !Array.isArray(value.segments) || value.segments.length < 5 || value.segments.length > 8) throw new AppError(400, 'An outline must have 5–8 segments.');
  return {
    episodeTitle: text(value.episodeTitle, 'Episode title', 300),
    estimatedTotalDuration: text(value.estimatedTotalDuration, 'Total duration', 80),
    segments: value.segments.map(segment),
    guestQuestions: includeGuest ? list(value.guestQuestions, 'Guest questions', generated ? 5 : 0, generated ? 8 : 30) : [],
  };
}

function episode(value) {
  const brief = settings(value?.settings);
  return { ...outline(value, brief.includeGuest, false), settings: brief };
}

module.exports = { AppError, settings, segment, outline, deepDive, episode, list };
