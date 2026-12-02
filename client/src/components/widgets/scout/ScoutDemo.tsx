import { useEffect, useState } from 'react';
import { scoutDemosFor, type ScoutSearchDemo } from './scoutSearchDemo';

const SEEN_KEY = 'aswp.scout.tutorial.v1';

export function ScoutTutorial() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      setOpen(localStorage.getItem(SEEN_KEY) !== '1');
    } catch {
      setOpen(true);
    }
  }, []);

  if (!open) return null;

  const close = () => {
    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {
      /* ignore */
    }
    setOpen(false);
  };

  return (
    <div className="scout-pop" role="dialog" aria-labelledby="scout-pop-title">
      <div className="scout-pop-card">
        <h3 id="scout-pop-title">How Scout works</h3>
        <p>Search a profession, then a city or country. The list is people who do that work there.</p>
        <p>The line under a name is the best quality they wrote for that job. Years are work experience, not age. Scout is 18 and over.</p>
        <p>Open a name. Just Talk is a chat. Building is a contract, then a short live check, then a partnership you can plan.</p>
        <button type="button" onClick={close}>Close</button>
      </div>
    </div>
  );
}

export function ScoutPeople({
  profession,
  place,
}: {
  profession: string;
  place: string;
}) {
  const people = scoutDemosFor(profession, place);
  const [picked, setPicked] = useState<ScoutSearchDemo | null>(null);
  const [mode, setMode] = useState<'look' | 'talk' | 'building' | 'signed'>('look');
  const [draft, setDraft] = useState('');
  const [lines, setLines] = useState<string[]>([]);
  const [goal, setGoal] = useState('');

  useEffect(() => {
    setPicked(null);
    setMode('look');
  }, [profession, place]);

  if (!profession && !place) return null;

  if (picked) {
    return (
      <article className="scout-card scout-person">
        <button type="button" className="scout-ghost" onClick={() => { setPicked(null); setMode('look'); }}>Back to list</button>
        <h4>{picked.name}</h4>
        <p className="scout-meta">{picked.professionLabel} · {picked.city}, {picked.country}</p>
        <p className="scout-meta">Age {picked.age} · {picked.years} yrs experience · quality {picked.quality}</p>
        <p className="scout-best">{picked.best}</p>
        <div className="scout-actions">
          <button type="button" onClick={() => { setMode('talk'); setLines([`${picked.name}: Tell me what you want to build.`]); }}>Just Talk</button>
          <button type="button" className="scout-blue" onClick={() => setMode('building')}>Building</button>
        </div>
        {mode === 'talk' ? (
          <div className="scout-chat">
            {lines.map((line) => <p key={line} className="scout-meta">{line}</p>)}
            <input value={draft} placeholder="Write a message" onChange={(event) => setDraft(event.target.value)} />
            <button
              type="button"
              onClick={() => {
                const text = draft.trim();
                if (!text) return;
                setLines((prev) => [...prev, `You: ${text}`, `${picked.name}: Got it. We can keep this in chat.`]);
                setDraft('');
              }}
            >
              Send
            </button>
          </div>
        ) : null}
        {mode === 'building' || mode === 'signed' ? (
          <div className="scout-chat">
            <p className="scout-meta">Demo contract: you and {picked.name} split what you track, 50/50, until one of you ends it.</p>
            {mode === 'building' ? (
              <button type="button" onClick={() => setMode('signed')}>Sign</button>
            ) : (
              <>
                <p className="scout-meta">Signed. Partnership is open.</p>
                <input value={goal} placeholder="Add a shared goal" onChange={(event) => setGoal(event.target.value)} />
                {goal.trim() ? <p className="scout-meta">Goal saved: {goal.trim()}</p> : null}
              </>
            )}
          </div>
        ) : null}
      </article>
    );
  }

  if (!people.length) return <p className="scout-lead">Nobody in that profession and place. Try another city or country.</p>;

  return (
    <div className="scout-demos">
      {people.map((person) => (
        <button key={person.id} type="button" className="scout-card scout-person" onClick={() => setPicked(person)}>
          <strong>{person.name}</strong>
          <span className="scout-meta"> · {person.professionLabel} · {person.city}, {person.country}</span>
          <p className="scout-best">{person.best}</p>
          <p className="scout-meta">Age {person.age} · {person.years} yrs experience</p>
        </button>
      ))}
    </div>
  );
}
