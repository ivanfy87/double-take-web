# Double Take Web

A lean web rebuild of the original Double Take app idea: search two actors and find the movies/TV shows they have both appeared in.

## What this version includes

- Actor search using TMDb
- Popular actor suggestions
- Shared movies / TV / upcoming sections
- Poster cards with year, rating, and character names
- Detail modal with overview, cast, trailer metadata, and Australian watch-provider data where available
- A small local backend so the TMDb API key is not exposed in browser JavaScript
- Original Double Take visual assets from the app project

## What was intentionally removed for v1

- Login/sign-up
- Firebase
- Profiles
- Trivia
- Favourites
- Recent searches
- App-only settings

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create a `.env` file:

```bash
cp .env.example .env
```

3. Add your TMDb API key to `.env`:

```bash
TMDB_API_KEY=your_tmdb_api_key_here
PORT=5174
```

4. Run the site:

```bash
npm run dev
```

5. Open:

```text
http://localhost:5174
```

## Notes

- Do not place the TMDb API key directly in frontend JavaScript.
- The current backend is intentionally simple and local-development friendly.
- For deployment, use Vercel/Netlify/Render/Fly.io/etc. and store `TMDB_API_KEY` as a server-side environment variable.
- Keep the TMDb attribution notice visible somewhere on the site.

## Suggested next steps

1. Add a better empty-state screen.
2. Add filters for Movies / TV / Upcoming.
3. Add sorting controls: newest, oldest, rating, popularity.
4. Add shareable URLs, e.g. `/compare/tom-hanks/meg-ryan`.
5. Add watch-provider logos to the detail modal.
6. Add an SEO landing page explaining the tool.
