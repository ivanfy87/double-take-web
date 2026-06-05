import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const noMatchMessages = [
  "Hollywood missed a golden opportunity with this pairing.",
  "No buddy-cop movies, rom-coms, or epic battles starring these two... yet.",
  "Looks like these stars haven't aligned on screen.",
  "Not even a cameo together? Tragic.",
  "Still waiting for the crossover event of the century."
];

function posterStyle(url) {
  return url ? { backgroundImage: `url(${url})` } : {};
}

async function api(path) {
  const response = await fetch(path);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}

function loadStored(key) {
  try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; }
}

function saveStored(key, items) {
  localStorage.setItem(key, JSON.stringify(items.slice(0, 10)));
}

function ActorSearch({ label, selected, onSelect }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (selected && query !== selected.name) setQuery(selected.name);
  }, [selected]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed || selected?.name === trimmed) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await api(`/api/search-person?query=${encodeURIComponent(trimmed)}`);
        setResults(data.results.slice(0, 6));
      } catch (error) {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [query, selected]);

  return (
    <div className="searchBox">
      <label>{label}</label>
      <div className="inputWrap">
        <input value={query} onChange={event => { setQuery(event.target.value); setResults([]); if (selected) onSelect(null); }} placeholder="Search an actor..." />
        {loading && <span className="miniLoader" />}
      </div>
      {selected && <SelectedActor actor={selected} onClear={() => { setQuery(''); setResults([]); onSelect(null); }} />}
      {!selected && results.length > 0 && (
        <div className="suggestions">
          {results.map(actor => (
            <button type="button" key={actor.id} onClick={() => { onSelect(actor); setQuery(actor.name); setResults([]); }}>
              <Avatar url={actor.profileURL} name={actor.name} />
              <span><strong>{actor.name}</strong>{actor.knownFor?.length ? <small>{actor.knownFor.join(' • ')}</small> : null}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Avatar({ url, name }) {
  return <span className="avatar" style={posterStyle(url)}>{!url ? name?.slice(0, 1) : ''}</span>;
}

function SelectedActor({ actor, onClear }) {
  const longName = actor.name.length > 18 ? ' longName' : '';
  return <div className="selectedActor"><Avatar url={actor.profileURL} name={actor.name} /><span className={`actorName${longName}`}>{actor.name}</span><button type="button" onClick={(event) => { event.preventDefault(); event.stopPropagation(); onClear(); }} aria-label={`Clear ${actor.name}`}>×</button></div>;
}

function Hero({ actor1, actor2, onSearch, onReset, searching, hasResults }) {
  return (
    <section className="hero">
      <div className="brandRow">
        <img src="/assets/doubletake-icon.png" alt="Double Take icon" />
        <span>Double Take</span>
      </div>
      <h1>Find what two actors have been in together.</h1>
      <p>Search two performers, compare their screen credits, and discover the films and shows where they cross paths.</p>
      <div className="actorGrid">
        <ActorSearch label="First actor" selected={actor1} onSelect={() => {}} />
      </div>
      <div className="actions heroActions">
        <button className="primary" disabled={!actor1 || !actor2 || searching} onClick={onSearch}>{searching ? 'Searching...' : 'Find shared credits'}</button>
        {hasResults && <button className="ghost" onClick={onReset}>New search</button>}
      </div>
    </section>
  );
}

function MediaCard({ item, onOpen }) {
  return (
    <button type="button" className="mediaCard" onClick={() => onOpen(item)}>
      <div className="poster" style={posterStyle(item.posterURL)}>{!item.posterURL && <span>No poster</span>}</div>
      <div className="mediaMeta">
        <strong>{item.title}</strong>
        <span>{item.year || 'TBA'} {item.rating ? `• ★ ${item.rating.toFixed(1)}` : ''}</span>
        {(item.actor1Character || item.actor2Character) && <small>{[item.actor1Character, item.actor2Character].filter(Boolean).join(' / ')}</small>}
      </div>
    </button>
  );
}

function Section({ title, items, onOpen }) {
  if (!items?.length) return null;
  return <section className="resultSection"><h2>{title} <span>{items.length}</span></h2><div className="mediaGrid">{items.map(item => <MediaCard key={`${item.actualType}-${item.id}`} item={item} onOpen={onOpen} />)}</div></section>;
}

function PopularActors({ actors, onPick }) {
  if (!actors.length) return null;
  return <section className="popular"><h2>Familiar faces</h2><p className="sectionIntro">Pulled from TMDb’s daily trending actors.</p><div className="peopleRail">{actors.map(actor => <button type="button" key={actor.id} onClick={() => onPick(actor)}><Avatar url={actor.profileURL} name={actor.name} /><span>{actor.name}</span></button>)}</div></section>;
}


function RecentSearches({ searches, onLoad }) {
  if (!searches.length) return null;
  return <section className="recentBlock"><h2>Recent Searches</h2><div className="recentPairGrid">{searches.map(pair => <button type="button" key={pair.key} onClick={() => onLoad(pair)}><div><Avatar url={pair.actor1.profileURL} name={pair.actor1.name} /><Avatar url={pair.actor2.profileURL} name={pair.actor2.name} /></div><span>{pair.actor1.name} + {pair.actor2.name}</span></button>)}</div></section>;
}

function RecentlyViewed({ items, onOpen }) {
  if (!items.length) return null;
  return <section className="recentBlock"><h2>Recently Viewed</h2><div className="viewedRail">{items.map(item => <MediaCard key={`${item.actualType}-${item.id}`} item={item} onOpen={onOpen} />)}</div></section>;
}

function DetailsModal({ item, onClose }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setDetail(null);
    setError('');
    const type = item.actualType || (item.type === 'tv' ? 'tv' : 'movie');
    api(`/api/detail/${type}/${item.id}`).then(setDetail).catch(err => setError(err.message));
  }, [item]);

  return <div className="modalBackdrop" onClick={onClose}><article className="modal" onClick={event => event.stopPropagation()}>{detail?.backdropURL && <div className="backdrop" style={posterStyle(detail.backdropURL)} />}<button type="button" className="close" onClick={onClose}>×</button>{error && <p className="error">{error}</p>}{!detail && !error && <p className="loadingText">Loading details...</p>}{detail && <><div className="modalHeader"><div className="poster big" style={posterStyle(detail.posterURL)} /> <div><h2>{detail.title}</h2><p>{detail.year || 'TBA'} {detail.runtime ? `• ${detail.runtime} min` : ''} {detail.rating ? `• ★ ${detail.rating.toFixed(1)}` : ''}</p>{detail.tagline && <em>{detail.tagline}</em>}<div className="modalActions">{detail.imdbURL && <a className="primary linkButton" href={detail.imdbURL} target="_blank" rel="noreferrer">View on IMDb</a>}{detail.trailerURL && <a className="ghost linkButton" href={detail.trailerURL} target="_blank" rel="noreferrer">View Trailer</a>}</div></div></div><p>{detail.overview || 'No overview available.'}</p>{detail.providersAU?.flatrate?.length > 0 && <div className="providers"><strong>Streaming in Australia</strong><span>{detail.providersAU.flatrate.map(p => p.provider_name).join(', ')}</span></div>}<h3>Cast</h3><div className="castGrid">{detail.cast.map(cast => <div key={cast.id}><Avatar url={cast.profileURL} name={cast.name} /><strong>{cast.name}</strong><small>{cast.character}</small></div>)}</div></>}</article></div>;
}

function App() {
  const [actor1, setActor1] = useState(null);
  const [actor2, setActor2] = useState(null);
  const [popular, setPopular] = useState([]);
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const [modalItem, setModalItem] = useState(null);
  const [nextSlot, setNextSlot] = useState(1);
  const [recentSearches, setRecentSearches] = useState(() => loadStored('doubletake.recentSearches'));
  const [recentlyViewed, setRecentlyViewed] = useState(() => loadStored('doubletake.recentlyViewed'));

  useEffect(() => { api('/api/popular-actors').then(data => setPopular(data.results)).catch(() => {}); }, []);

  async function runSearch() {
    setSearching(true); setError(''); setResults(null);
    try {
      const data = await api(`/api/common?actor1=${actor1.id}&actor2=${actor2.id}`);
      setResults(data);
      const key = [actor1.id, actor2.id].sort().join('-');
      const next = [{ key, actor1, actor2 }, ...recentSearches.filter(item => item.key !== key)];
      setRecentSearches(next.slice(0, 6));
      saveStored('doubletake.recentSearches', next);
    } catch (err) { setError(err.message); }
    finally { setSearching(false); }
  }

  function pickPopular(actor) {
    if (nextSlot === 1 || !actor1) { setActor1(actor); setNextSlot(2); }
    else { setActor2(actor); setNextSlot(1); }
  }

  function loadRecent(pair) {
    setActor1(pair.actor1);
    setActor2(pair.actor2);
    setResults(null);
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openMedia(item) {
    setModalItem(item);
    const key = `${item.actualType}-${item.id}`;
    const next = [item, ...recentlyViewed.filter(existing => `${existing.actualType}-${existing.id}` !== key)];
    setRecentlyViewed(next.slice(0, 8));
    saveStored('doubletake.recentlyViewed', next);
  }

  const total = useMemo(() => (results?.movies?.length || 0) + (results?.tv?.length || 0) + (results?.upcoming?.length || 0), [results]);
  const showDiscovery = !results && !searching;

  return <main><header className="siteBrand"><img className="popcornMark" src="/assets/popcorn-icon.png" alt="" aria-hidden="true" /><img className="brandLogo" src="/assets/doubletake-logo.png" alt="Double Take" /></header><section className="hero"><h1>Find what two actors have been in together.</h1><p>Search two performers, compare their screen credits, and discover the films and shows where they cross paths.</p><div className="actorGrid"><ActorSearch key={`actor1-${actor1?.id || 'empty'}`} label="First actor" selected={actor1} onSelect={(actor) => { setActor1(actor); if (!actor) { setResults(null); setError(''); } }} /><ActorSearch key={`actor2-${actor2?.id || 'empty'}`} label="Second actor" selected={actor2} onSelect={(actor) => { setActor2(actor); if (!actor) { setResults(null); setError(''); } }} /></div><div className="actions heroActions"><button type="button" className="primary" disabled={!actor1 || !actor2 || searching} onClick={runSearch}>{searching ? 'Searching...' : 'Find shared credits'}</button>{(results || actor1 || actor2) && <button type="button" className="ghost" onClick={() => { setActor1(null); setActor2(null); setResults(null); setError(''); setNextSlot(1); }}>Reset</button>}</div>{error && <p className="error">{error}</p>}</section>{showDiscovery && <><PopularActors actors={popular} onPick={pickPopular} /><RecentSearches searches={recentSearches} onLoad={loadRecent} /><RecentlyViewed items={recentlyViewed} onOpen={openMedia} /></>}{searching && <p className="loadingText">Checking their filmographies...</p>}{results && actor1 && actor2 && <section className="summary"><h2>{actor1.name} + {actor2.name}</h2><p>{total ? `${total} shared credit${total === 1 ? '' : 's'} found.` : noMatchMessages[Math.floor(Math.random() * noMatchMessages.length)]}</p></section>}{results && <><Section title="Movies" items={results.movies} onOpen={openMedia} /><Section title="TV Shows" items={results.tv} onOpen={openMedia} /><Section title="Upcoming / TBA" items={results.upcoming} onOpen={openMedia} /></>}<footer><span>This product uses the TMDb API but is not endorsed or certified by TMDb.</span></footer>{modalItem && <DetailsModal item={modalItem} onClose={() => setModalItem(null)} />}</main>;
}

createRoot(document.getElementById('root')).render(<App />);
