import { FormEvent, useState } from 'react';
import { socialSuiteAPI } from './api';
import SocialSuiteShell from './SocialSuiteShell';
import type { GuideChatTurn } from './types';

export default function AIGuideScreen() {
  const [turns, setTurns] = useState<GuideChatTurn[]>([
    { role: 'assistant', content: 'Ask for an icebreaker, help decoding a text, a glow-up makeover plan, or advice on dating, relationships, or family planning.' },
  ]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || busy) return;
    const nextTurns = [...turns, { role: 'user' as const, content: message }];
    setTurns(nextTurns);
    setDraft('');
    setBusy(true);
    setError('');
    try {
      const result = await socialSuiteAPI.chat(message, nextTurns.filter((turn) => turn.role === 'user' || turn.role === 'assistant'));
      setTurns([...nextTurns, { role: 'assistant', content: result.reply }]);
    } catch {
      setError('The guide could not reply just now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SocialSuiteShell title="AI Dating Guide">
      <section className="social-suite-card">
        <p>Dating, styling, and relationship coaching, including Potential Match makeovers. If Type Radar sees a mutual match within 50m, icebreakers can use that context without sharing exact location.</p>
        <div className="guide-log">
          {turns.map((turn, index) => (
            <div key={`${turn.role}-${index}`} className={`guide-bubble ${turn.role}`}>{turn.content}</div>
          ))}
        </div>
        {error ? <p>{error}</p> : null}
        <form onSubmit={(event) => void send(event)}>
          <label>
            Message
            <textarea rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Decode this text, or give me an icebreaker…" />
          </label>
          <button type="submit" disabled={busy}>{busy ? 'Thinking…' : 'Send'}</button>
        </form>
      </section>
    </SocialSuiteShell>
  );
}
