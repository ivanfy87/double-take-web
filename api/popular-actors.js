import { requireApiKey, tmdb, image } from './_tmdb.js';

export default async function handler(_req, res) {
  if (!requireApiKey(res)) return;
  try {
    const data = await tmdb('/trending/person/day', {});
    const people = (data.results || [])
      .filter(person => person.known_for_department === 'Acting')
      .slice(0, 12);
    res.json({ results: people.map(person => ({
      id: String(person.id),
      name: person.name,
      profileURL: image(person.profile_path, 'w185'),
      popularity: person.popularity || 0
    })) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}
