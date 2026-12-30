import { useEffect, useMemo, useState } from 'react';
import { dancePairAPI, type DanceGenre, type DanceMove, type DanceState } from '../api/dancePair';
import {
  demoAgree,
  demoDanceCandidate,
  demoDanceState,
  demoEject,
  demoFollowup,
  demoMessage,
  demoMiss,
  demoMove,
  demoPrompt,
  demoSmoke,
  demoStyle,
  demoTalk,
  startDemoDance,
} from '../lib/demoDancePair';
import { openChatWithUser } from '../lib/openChat';

const DECADES = ['1970s', '1980s', '1990s', '2000s', '2010s', '2020s'];

function clock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function isDemoId(id?: string | null) {
  return Boolean(id && (id.startsWith('demo-') || id.startsWith('demo-dance-')));
}

function babySteps(move: DanceMove): string[] {
  if (move.steps?.length) return move.steps;
  return [
    'Stand still. Put your feet a little apart, like two train tracks.',
    'Bend your knees a tiny bit. Soft knees, not a big squat.',
    'Listen for the beat. Nod your head: one, two, three, four.',
    `Now try ${move.name}, very slowly: ${move.cue}`,
    'Do that same small move four times. Slow is perfect.',
    'Stop, smile, and ask: want to try this with me?',
  ];
}

function hoursLeft(iso: string | null | undefined, now: number): string {
  if (!iso) return 'about 10 hours';
  const ms = Math.max(0, new Date(iso).getTime() - now);
  const totalMin = Math.max(1, Math.ceil(ms / 60_000));
  const hours = Math.floor(totalMin / 60);
  const minutes = totalMin % 60;
  if (hours <= 0) return `${minutes} min`;
  return `${hours}h ${minutes}m`;
}

export default function DancePairPanel() {
  const [music, setMusic] = useState<DanceGenre | ''>('');
  const [decade, setDecade] = useState('all');
  const [state, setState] = useState<DanceState | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const demo = isDemoId(state?.pair?.partner.id) || isDemoId(state?.candidate?.id) || Boolean(state?.pair?.id.startsWith('demo-dance-'));

  const load = async (genre = music) => {
    try {
      const next = await dancePairAPI.state(genre || undefined);
      const demoActive = demoDanceState(next, genre || undefined);
      if (next.lock?.message) {
        setState(next);
        setError('');
        return;
      }
      if (demoActive.pair || demoActive.lock.message) {
        setState(demoActive);
        setError('');
        return;
      }
      setState(next.candidate || next.pair ? next : demoActive);
      setError('');
    } catch {
      setError('Could not load dance pairing.');
    }
  };

  useEffect(() => {
    void load();
    const poll = window.setInterval(() => void load(), 4000);
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, [music]);

  const apply = (next: DanceState) => setState(next);

  const run = async (work: () => Promise<DanceState>) => {
    setError('');
    try {
      apply(await work());
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(message || 'Dance pairing failed.');
    }
  };

  const moves = useMemo(() => {
    const list = state?.allMoves?.length ? state.allMoves : state?.moves || [];
    const filtered = decade === 'all' ? list : list.filter((move) => move.decade === decade);
    const genre = (state?.pair?.music || music) as DanceGenre | '';
    if (!genre) return filtered;
    return [...filtered].sort((a, b) => Number(b.genres.includes(genre)) - Number(a.genres.includes(genre)));
  }, [state, decade]);

  const pair = state?.pair && state.pair.stage !== 'done' && state.pair.stage !== 'declined' ? state.pair : null;
  const talkLeft = pair?.talkEndsAt ? Math.max(0, new Date(pair.talkEndsAt).getTime() - now) : pair?.talkMsLeft || 0;
  const redReady = Boolean(pair?.stage === 'talk' && pair.talkEndsAt && talkLeft <= (demo ? 30_000 : 4 * 60 * 1000));

  if (!state) return <p className="live-scene-copy">Loading dance pairing…</p>;

  if (state.lock.message) {
    return (
      <div className="dance-pair">
        <h4>Dance pairing</h4>
        <p className="live-scene-copy">{state.lock.message}</p>
      </div>
    );
  }

  return (
    <div className="dance-pair">
      <h4>Dance pairing</h4>
      <p className="live-scene-copy">
        First pick the music that is playing. Then we pair you with someone nearby who is close to your type or has potential, so you can give each other a chance.
      </p>
      {error && <p className="live-scene-error">{error}</p>}

      {!pair && (
        <>
          <p className="dance-pair-label">What music are they playing?</p>
          <div className="live-scene-modes">
            {state.genres.map((genre) => (
              <button
                key={genre.id}
                type="button"
                className={music === genre.id ? 'is-active' : ''}
                onClick={() => setMusic(genre.id)}
              >
                {genre.label}
              </button>
            ))}
          </div>
          {music && state.candidate && !isDemoId(state.candidate.id) && (
            <div className="challenge-card">
              <strong>{state.candidate.name}</strong>
              <p>{state.candidate.reasonLabel} · {state.candidate.distanceLabel}</p>
              <button
                type="button"
                onClick={() => void run(async () => dancePairAPI.start(music, state.candidate?.id))}
              >
                Pair us and give each other a chance
              </button>
            </div>
          )}
          {music && (
            <div className="challenge-card">
              <strong>{demoDanceCandidate(music).name}</strong>
              <p>{demoDanceCandidate(music).reasonLabel} · {demoDanceCandidate(music).distanceLabel} · session only</p>
              <button type="button" onClick={() => apply(startDemoDance(state, music))}>
                Pair with this demo and give each other a chance
              </button>
            </div>
          )}
        </>
      )}

      {pair && (
        <>
          <div className="challenge-card">
            <strong>{pair.partner.name}</strong>
            <p>Music: {state.genres.find((genre) => genre.id === pair.music)?.label || pair.music}</p>
          </div>

          {pair.stage === 'agree' && (
            <div className="challenge-card">
              <p>Do you want to dance with {pair.partner.name}?</p>
              {pair.myAgree == null || pair.myAgree === false ? (
                <div className="live-scene-actions">
                  <button type="button" onClick={() => void run(async () => (demo ? demoAgree(state, true) : dancePairAPI.agree(pair.id, true)))}>
                    Yes, I want to dance
                  </button>
                  <button type="button" onClick={() => void run(async () => (demo ? demoAgree(state, false) : dancePairAPI.agree(pair.id, false)))}>
                    No
                  </button>
                </div>
              ) : (
                <p className="live-scene-copy">Waiting for {pair.partner.name} to agree too.</p>
              )}
            </div>
          )}

          {pair.stage === 'style' && (
            <div className="challenge-card">
              <p>You both agreed. Choose how you want to dance.</p>
              {!pair.myStyle ? (
                <div className="live-scene-actions">
                  <button type="button" onClick={() => void run(async () => (demo ? demoStyle(state, 'challenge') : dancePairAPI.style(pair.id, 'challenge')))}>
                    Challenge each other
                  </button>
                  <button type="button" onClick={() => void run(async () => (demo ? demoStyle(state, 'together') : dancePairAPI.style(pair.id, 'together')))}>
                    Dance with each other
                  </button>
                </div>
              ) : (
                <p className="live-scene-copy">Waiting for {pair.partner.name} to choose too.</p>
              )}
            </div>
          )}

          {pair.stage === 'moves' && (
            <div className="challenge-card">
              <p>Pick a dance move from the 1970s through 2026. Each move has baby steps, one small action at a time.</p>
              <div className="live-scene-modes">
                <button type="button" className={decade === 'all' ? 'is-active' : ''} onClick={() => setDecade('all')}>All years</button>
                {DECADES.map((item) => (
                  <button key={item} type="button" className={decade === item ? 'is-active' : ''} onClick={() => setDecade(item)}>
                    {item}
                  </button>
                ))}
              </div>
              <div className="dance-move-list">
                {moves.map((move) => (
                  <button
                    key={move.id}
                    type="button"
                    className={pair.myMoveId === move.id ? 'is-active' : ''}
                    onClick={() =>
                      void run(async () => {
                        if (!demo) return dancePairAPI.move(pair.id, move.id);
                        const their = moves.find((item) => item.id !== move.id) || move;
                        return demoMove(state, move, their);
                      })
                    }
                  >
                    <strong>{move.name}</strong>
                    <small>{move.decade} · {move.year}</small>
                    <ol className="dance-baby-steps">
                      {babySteps(move).map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                  </button>
                ))}
              </div>
              {pair.myMoveId && !pair.theirMoveId && <p className="live-scene-copy">Waiting for {pair.partner.name} to pick a move.</p>}
            </div>
          )}

          {(pair.stage === 'dance_chat' || pair.stage === 'smoke' || pair.stage === 'talk' || pair.stage === 'breather' || pair.stage === 'followup') && (
            <div className="dance-chat">
              <div className="dance-chat-log">
                {pair.messages.map((msg, index) => (
                  <p key={`${msg.at}-${index}`} className={msg.fromUserId === 'system' ? 'is-system' : ''}>
                    {msg.text}
                  </p>
                ))}
              </div>
              {(pair.stage === 'dance_chat' || pair.stage === 'talk') && (
                <div className="dance-chat-compose">
                  <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write in the dance chat" />
                  <button
                    type="button"
                    onClick={() => {
                      const text = draft.trim();
                      if (!text) return;
                      setDraft('');
                      void run(async () => (demo ? demoMessage(state, text) : dancePairAPI.message(pair.id, text)));
                    }}
                  >
                    Send
                  </button>
                </div>
              )}
            </div>
          )}

          {pair.stage === 'dance_chat' && (
            <button type="button" onClick={() => void run(async () => (demo ? demoSmoke(state) : dancePairAPI.smoke(pair.id)))}>
              Go for a smoke
            </button>
          )}

          {pair.stage === 'smoke' && (
            <div className="challenge-card">
              <p>Go for a smoke. Step outside, take a breath, then come back. After that you both go into the chat.</p>
              <button type="button" onClick={() => void run(async () => (demo ? demoTalk(state) : dancePairAPI.talk(pair.id)))}>
                We are back — open the chat
              </button>
            </div>
          )}

          {pair.stage === 'talk' && (
            <div className="challenge-card">
              <p>Talk about this: {pair.prompt}</p>
              <p className="dance-clock">{clock(talkLeft)} left</p>
              <div className="live-scene-actions">
                <button type="button" onClick={() => void run(async () => (demo ? demoPrompt(state) : dancePairAPI.prompt(pair.id)))}>
                  New question
                </button>
                {!demo && (
                  <button type="button" onClick={() => openChatWithUser(pair.partner.id)}>
                    Open Communications
                  </button>
                )}
              </div>
              {!redReady ? (
                <button type="button" className="dance-wingman" disabled>
                  Wingman — give them a fair chance
                </button>
              ) : (
                <button
                  type="button"
                  className="dance-eject"
                  onClick={() => void run(async () => (demo ? demoEject(state) : dancePairAPI.eject(pair.id)))}
                >
                  End round
                </button>
              )}
            </div>
          )}

          {pair.stage === 'breather' && (
            <div className="challenge-card">
              <p>
                You will reply later to see if you are a match. Take a breather.
                After clubbing hours and your meetup, in about 10 hours, we will ask if you want to continue talking.
                Time left: {hoursLeft(pair.followupAt, now)}.
              </p>
            </div>
          )}

          {pair.stage === 'followup' && (
            <div className="challenge-card">
              <p>Do you want to continue talking with {pair.partner.name}?</p>
              <div className="live-scene-actions">
                <button type="button" onClick={() => void run(async () => (demo ? demoFollowup(state, true) : dancePairAPI.followup(pair.id, true)))}>
                  Yes, continue talking
                </button>
                <button type="button" onClick={() => void run(async () => (demo ? demoFollowup(state, false) : dancePairAPI.followup(pair.id, false)))}>
                  No
                </button>
                <button type="button" onClick={() => void run(async () => (demo ? demoMiss(state) : dancePairAPI.miss(pair.id)))}>
                  Skip follow-up
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {state.pair?.stage === 'done' && (
        <p className="live-scene-copy">
          {state.pair.myFollowup ? 'You chose to keep talking. Give each other a real chance.' : 'This dance pair is closed. You can start another when you are ready.'}
        </p>
      )}
      {state.pair?.stage === 'declined' && (
        <p className="live-scene-copy">This pair did not agree to dance. Pick the music again when you want another chance.</p>
      )}
    </div>
  );
}
