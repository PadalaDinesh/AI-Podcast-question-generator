const { AppError } = require('../validation');
const ai = require('./llmService');

async function searchSources(query, fetcher = fetch) {
  const url = new URL('https://en.wikipedia.org/w/api.php');
  url.search = new URLSearchParams({ action: 'query', format: 'json', generator: 'search', gsrsearch: query, gsrlimit: '3', prop: 'extracts', exintro: '1', explaintext: '1', exchars: '2200' }).toString();
  let response;
  try { response = await fetcher(url, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'AI-Podcast-Studio/1.0 (episode research)' } }); }
  catch { throw new AppError(502, 'Wikipedia could not be reached. Please try again later.'); }
  if (!response.ok) throw new AppError(502, 'Wikipedia search is temporarily unavailable.');
  const data = await response.json();
  const pages = Object.values(data.query?.pages || {}).sort((first, second) => first.index - second.index);
  const sources = pages.filter(page => page.extract && page.pageid > 0).map((page, index) => ({ id: String(index + 1), title: page.title, url: `https://en.wikipedia.org/?curid=${page.pageid}`, excerpt: page.extract.slice(0, 2200) }));
  if (!sources.length) throw new AppError(404, 'No Wikipedia sources found. Try a shorter or English search phrase.');
  return sources;
}

async function research(brief, query) {
  const sources = await searchSources(query);
  const result = await ai.generate('research', brief, { query, sources });
  return { ...result, sources, retrievedAt: new Date().toISOString(), notes: '' };
}

module.exports = { searchSources, research };
