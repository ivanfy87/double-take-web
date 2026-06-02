import 'dotenv/config';
import express from 'express';
import { createServer as createViteServer } from 'vite';

const app = express();
const port = process.env.PORT || 5174;
const TMDB_BASE = 'https://api.themoviedb.org/3';
const apiKey = process.env.TMDB_API_KEY;

function requireApiKey(res) {
  if (!apiKey) {
    res.status(500).json({ error: 'Missing TMDB_API_KEY. Copy .env.example to .env and add your TMDb API key.' });
    return false;
  }
  return true;
}

async function tmdb(path, params = {}) {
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

const talkShowKeywords = [
  'Tonight Show', 'Late Night', 'Late Show', 'Live with', 'Saturday Night Live', 'SNL', 'Talk Show', 'The View',
  'Jimmy Kimmel', 'Jimmy Fallon', 'James Corden', 'Conan', 'The Daily Show', 'Inside the Actors Studio', 'Ellen',
  'The Graham Norton', 'Good Morning', 'Today Show', 'The Oprah', 'Colbert', 'Weekend Update', 'Larry King',
  'Kelly Clarkson Show', 'Teen Choice Awards', 'MTV Movie & TV Awards', 'Entertainment Tonight',
  'The Oscars', 'Academy Awards', 'Emmy Awards', 'Golden Globe', 'Grammy Awards', 'Awards Show', 'Awards Ceremony'
];

function image(path, size = 'w342') {
  return path ? `https://image.tmdb.org/t/p/${size}${path}` : null;
}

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

function groupCredits(credits) {
  const byKey = new Map();
  for (const credit of credits.cast || []) {
    if (!credit.id || (!credit.title && !credit.name)) continue;
    const item = mediaFromCredit(credit);
    const key = `${item.actualType}:${item.id}`;
    if (!byKey.has(key)) byKey.set(key, item);
  }
  return [...byKey.values()];
}

function findCommon(a, b) {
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

app.get('/api/search-person', async (req, res) => {
  if (!requireApiKey(res)) return;
  try {
    const query = String(req.query.query || '').trim();
    if (!query) return res.json({ results: [] });
    const data = await tmdb('/search/person', { query, include_adult: 'false' });
    const results = (data.results || [])
      .filter(person => person.known_for_department === 'Acting')
      .map(person => ({
        id: String(person.id),
        name: person.name,
        profileURL: image(person.profile_path, 'w185'),
        popularity: person.popularity || 0,
        knownFor: (person.known_for || []).map(k => k.title || k.name).filter(Boolean).slice(0, 3)
      }));
    res.json({ results });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/popular-actors', async (_req, res) => {
  if (!requireApiKey(res)) return;
  try {
    const data = await tmdb('/trending/person/day', {});
    const people = (data.results || [])
      .filter(person => person.known_for_department === 'Acting')
      .slice(0, 12);
    res.json({ results: people.map(person => ({
      id: String(person.id), name: person.name, profileURL: image(person.profile_path, 'w185'), popularity: person.popularity || 0
    })) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/common', async (req, res) => {
  if (!requireApiKey(res)) return;
  try {
    const actor1 = String(req.query.actor1 || '');
    const actor2 = String(req.query.actor2 || '');
    if (!actor1 || !actor2) return res.status(400).json({ error: 'Both actor1 and actor2 are required.' });
    const [credits1, credits2] = await Promise.all([
      tmdb(`/person/${actor1}/combined_credits`, {}),
      tmdb(`/person/${actor2}/combined_credits`, {})
    ]);
    res.json(findCommon(groupCredits(credits1), groupCredits(credits2)));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/detail/:type/:id', async (req, res) => {
  if (!requireApiKey(res)) return;
  try {
    const type = req.params.type === 'tv' ? 'tv' : 'movie';
    const append = type === 'movie' ? 'credits,release_dates,videos,watch/providers,external_ids' : 'credits,content_ratings,videos,watch/providers,external_ids';
    const data = await tmdb(`/${type}/${req.params.id}`, { append_to_response: append });
    const trailer = (data.videos?.results || []).find(v => v.site === 'YouTube' && v.type === 'Trailer') || (data.videos?.results || []).find(v => v.site === 'YouTube');
    res.json({
      id: String(data.id),
      type,
      title: data.title || data.name,
      tagline: data.tagline || '',
      year: (data.release_date || data.first_air_date || '').slice(0, 4),
      runtime: data.runtime || (data.episode_run_time || [])[0] || null,
      rating: data.vote_average || 0,
      overview: data.overview || '',
      posterURL: image(data.poster_path),
      backdropURL: image(data.backdrop_path, 'w1280'),
      cast: (data.credits?.cast || []).slice(0, 12).map(c => ({ id: String(c.id), name: c.name, character: c.character, profileURL: image(c.profile_path, 'w185') })),
      videos: (data.videos?.results || []).filter(v => v.site === 'YouTube').slice(0, 3),
      providersAU: data['watch/providers']?.results?.AU || null,
      imdbId: data.external_ids?.imdb_id || data.imdb_id || null,
      imdbURL: (data.external_ids?.imdb_id || data.imdb_id) ? `https://www.imdb.com/title/${data.external_ids?.imdb_id || data.imdb_id}/` : null,
      trailerURL: trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
app.use(vite.middlewares);

app.listen(port, () => {
  console.log(`Double Take running at http://localhost:${port}`);
});
