export function scriptText(episode, markdown = true) {
  const heading = markdown ? '# ' : '';
  const subheading = markdown ? '## ' : '';
  const lines = [`${heading}${episode.episodeTitle}`, '', `${episode.settings.podcastName} | ${episode.settings.language} | ${episode.estimatedTotalDuration}`, `Topic: ${episode.settings.topic}`, `Tone: ${episode.settings.tone} | Hosts: ${episode.settings.hosts}`, ''];
  episode.segments.forEach((segment, index) => {
    lines.push(`${subheading}${index + 1}. ${segment.title} (${segment.duration})`, '', ...segment.talkingPoints.map(point => `- ${point}`), '', `Transition: ${segment.transition}`, '');
    if (segment.deepDive) lines.push('Deep Dive', ...segment.deepDive.researchNotes, '', 'Additional talking points', ...segment.deepDive.additionalPoints.map(point => `- ${point}`), '', 'Follow-up questions', ...segment.deepDive.followUpQuestions.map(question => `- ${question}`), '');
  });
  if (episode.guestQuestions.length) lines.push(`${subheading}Guest questions`, ...episode.guestQuestions.map((question, index) => `${index + 1}. ${question}`));
  if (episode.research) {
    const research = episode.research;
    lines.push('', `${subheading}Research desk`, `Retrieved: ${research.retrievedAt}`, research.summary, '', ...research.findings.map(finding => `- ${finding.text} [${finding.sourceIds.join(', ')}]`), '', 'Check before recording', ...research.verificationQuestions.map(question => `- ${question}`), '', 'Sources', ...research.sources.map(source => `[${source.id}] ${source.title}: ${source.url}`), '', 'My notes', research.notes || '');
  }
  return lines.join('\n');
}

export function downloadScript(episode, format) {
  const content = scriptText(episode, format === 'md');
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${episode.episodeTitle.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').slice(0, 80) || 'podcast'}.${format}`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
