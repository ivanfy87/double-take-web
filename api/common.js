import { requireApiKey, tmdb, groupCredits, findCommon } from './_tmdb.js';

export default async function handler(req, res) {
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
}
