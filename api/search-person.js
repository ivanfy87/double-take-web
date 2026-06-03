import { requireApiKey, tmdb, image } from './_tmdb.js';

export default async function handler(req, res) {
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
}
