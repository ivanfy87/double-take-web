const TMDB_BASE = 'https://api.themoviedb.org/3';
const apiKey = process.env.TMDB_API_KEY;

export function requireApiKey(res) {
  if (!apiKey) {
    res.status(500).json({ error: 'Missing TMDB_API_KEY in Vercel Environment Variables.' });
    return false;
  }
  return true;
}

export async function tmdb(path, params = {}) {
  const url = new URL(`${TMDB_BASE}${path}`);
  url.searchParams.set('api_key', apiKey);
  url.searchParams.set('language', params.language || 'en-US');
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && key !== 'language') url.searchParams.set(key, value);
  });

  const response = await fetch(url);
  const text = await response.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!response.ok) {
    const message = data?.status_message || data?.error || `TMDb request failed: ${response.status}`;
    throw new Error(message);
  }
  return data;
}

export function image(path, size = 'w342') {
  return path ? `https://image.tmdb.org/t/p/${size}${path}` : null;
}

const talkShowKeywords = [
  'Tonight Show', 'Late Night', 'Late Show', 'Live with', 'Saturday Night Live', 'SNL', 'Talk Show', 'The View',
  'Jimmy Kimmel', 'Jimmy Fallon', 'James Corden', 'Conan', 'The Daily Show', 'Inside the Actors Studio', 'Ellen',
  'The Graham Norton', 'Good Morning', 'Today Show', 'The Oprah', 'Colbert', 'Weekend Update', 'Larry King',
  'Kelly Clarkson Show', 'Teen Choice Awards', 'MTV Movie & TV Awards', 'Entertainment Tonight',
  'The Oscars', 'Academy Awards', 'Emmy Awards', 'Golden Globe', 'Grammy Awards', 'Awards Show', 'Awards Ceremony'
];

function isUpcoming(entry) {
  const status = String(entry.status || '').toLowerCase();
  if (['announced', 'pre-production', 'filming', 'post-production'].some(s => status.includes(s))) return true;
  const date = entry.release_date || entry.first_air_date;
  if (!date) return false;
  return new Date(date) > new Date();
}

function mediaFromCredit(entry) {
  const title = entry.title || entry.name || entry.original_title || entry.original_name || 'Untitled';
  const date = entry.release_date || entry.first_air_date || '';
  const mediaType = entry.media_type === 'tv' ? 'tv' : 'movie';
  return {
    id: String(entry.id),
    tmdbId: entry.id,
    type: isUpcoming(entry) ? 'upcoming' : mediaType,
    actualType: mediaType,
    title,
    year: date ? date.slice(0, 4) : '',
    date,
    rating: Number(entry.vote_average || 0),
    popularity: Number(entry.popularity || 0),
    overview: entry.overview || '',
    posterURL: image(entry.poster_path),
    backdropURL: image(entry.backdrop_path, 'w780'),
    character: entry.character || '',
  };
}

export function groupCredits(credits) {
  const byKey = new Map();
  for (const credit of credits.cast || []) {
    if (!credit.id || (!credit.title && !credit.name)) continue;
    const item = mediaFromCredit(credit);
    const key = `${item.actualType}:${item.id}`;
    if (!byKey.has(key)) byKey.set(key, item);
  }
  return [...byKey.values()];
}

export function findCommon(a, b) {
  const bMap = new Map(b.map(item => [`${item.actualType}:${item.id}`, item]));
  const common = [];
  for (const itemA of a) {
    const itemB = bMap.get(`${itemA.actualType}:${itemA.id}`);
    if (!itemB) continue;
    const merged = { ...itemA, actor1Character: itemA.character, actor2Character: itemB.character };
    if (merged.actualType === 'tv' && talkShowKeywords.some(k => merged.title.includes(k))) continue;
    common.push(merged);
  }
  common.sort((x, y) => (Number(y.year || 0) - Number(x.year || 0)) || (y.rating - x.rating));
  return {
    movies: common.filter(item => item.type === 'movie'),
    tv: common.filter(item => item.type === 'tv'),
    upcoming: common.filter(item => item.type === 'upcoming')
  };
}
