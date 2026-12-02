import { useEffect, useState } from 'react';
import { scoutAPI, type Profession, type ScoutCard, type ScoutState } from '../../../api/scout';
import { ScoutPeople } from './ScoutDemo';

export function ScoutBoard({
  state,
  busy,
  onCycle,
  onInterest,
}: {
  state: ScoutState;
  busy: boolean;
  onCycle: (professionId?: string) => void;
  onInterest: (userId: string, mode: 'talk' | 'building') => void;
}) {
  const [query, setQuery] = useState('');
  const [place, setPlace] = useState('');
  const [options, setOptions] = useState<Profession[]>([]);
  const [filter, setFilter] = useState(state.professionId || '');
  const [filterLabel, setFilterLabel] = useState(state.professionLabel || '');

  useEffect(() => {
    const handle = window.setTimeout(() => {
      scoutAPI.professions(query).then(setOptions).catch(() => setOptions([]));
    }, 200);
    return () => window.clearTimeout(handle);
  }, [query]);

  return (
    <section className="scout-panel">
      <div className="scout-row">
        <h3>SCOUT CYCLE</h3>
        <span className="scout-meta">Experience {state.experienceScore} · list {state.listSize} · floor {state.qualityFloor}</span>
      </div>
      <label>
        Profession filter
        <input value={query} placeholder="Search lawyers, models, producers…" onChange={(event) => setQuery(event.target.value)} />
      </label>
      <label>
        City or country
        <input value={place} placeholder="Berlin, France, Nigeria…" onChange={(event) => setPlace(event.target.value)} />
      </label>
      <div className="scout-list">
        <button type="button" className={`scout-chip${!filter ? ' is-on' : ''}`} onClick={() => { setFilter(''); setFilterLabel(''); }}>Any</button>
        {options.map((item) => (
          <button key={item.id} type="button" className={`scout-chip${filter === item.id ? ' is-on' : ''}`} onClick={() => { setFilter(item.id); setFilterLabel(item.label); setQuery(item.label); }}>
            {item.label}
          </button>
        ))}
      </div>
      <ScoutPeople profession={filterLabel || query} place={place} />
      <div className="scout-actions">
        <button type="button" disabled={busy} onClick={() => onCycle(filter || undefined)}>Run cycle</button>
      </div>
      {state.board.map((card) => (
        <ScoutRow key={card.userId} card={card} busy={busy} onInterest={onInterest} />
      ))}
      {!state.board.length ? <p className="scout-lead">Run a cycle after at least one other verified scout is in range.</p> : null}
    </section>
  );
}

function ScoutRow({
  card,
  busy,
  onInterest,
}: {
  card: ScoutCard;
  busy: boolean;
  onInterest: (userId: string, mode: 'talk' | 'building') => void;
}) {
  return (
    <article className="scout-card">
      <strong>{card.name}</strong>
      <span className="scout-meta"> {card.username ? `@${card.username}` : ''} · {card.professionLabel}{card.city ? ` · ${card.city}` : ''}</span>
      <p className="scout-meta">Quality {card.quality} · {card.years} yrs experience</p>
      <div className="scout-actions">
        <button type="button" disabled={busy} onClick={() => onInterest(card.userId, 'talk')}>Show interest · Just Talk</button>
        <button type="button" className="scout-blue" disabled={busy} onClick={() => onInterest(card.userId, 'building')}>Show interest · Building</button>
      </div>
    </article>
  );
}
