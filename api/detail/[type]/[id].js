import { requireApiKey, tmdb, image } from '../../_tmdb.js';

export default async function handler(req, res) {
  if (!requireApiKey(res)) return;
  try {
    const type = req.query.type === 'tv' ? 'tv' : 'movie';
    const id = req.query.id;
    const append = type === 'movie' ? 'credits,release_dates,videos,watch/providers,external_ids' : 'credits,content_ratings,videos,watch/providers,external_ids';
    const data = await tmdb(`/${type}/${id}`, { append_to_response: append });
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
}
