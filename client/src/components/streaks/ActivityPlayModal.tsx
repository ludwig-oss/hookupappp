import { useEffect, useRef, useState } from 'react';
import { connectionsAPI } from '../../api/connections';
import { sharedStreaksAPI, type PlayState } from '../../api/sharedStreaks';
import {
  PLACE_OPTIONS,
  detectCurrentPlace,
  isMovementText,
  matchesPlace,
  placeFromText,
  readHeadedToday,
  writeHeadedToday,
} from '../../lib/placeActivity';

type Point = { x: number; y: number };

function formatReveal(kind: string, mine: Record<string, unknown> | null, theirs: Record<string, unknown> | null) {
  if (!theirs) return 'Waiting for the other person.';
  if (kind === 'would_you_rather') return `You picked ${mine?.choice}. They picked ${theirs.choice}.`;
  if (kind === 'compatibility' || kind === 'twenty_questions') {
    const a = Array.isArray(mine?.answers) ? (mine!.answers as string[]) : [];
    const b = Array.isArray(theirs.answers) ? (theirs.answers as string[]) : [];
    const match = a.filter((item, i) => item && item === b[i]).length;
    return kind === 'compatibility' ? `You matched on ${match} of ${Math.max(a.length, 1)}.` : 'Both answers are in. Read theirs below.';
  }
  if (kind === 'two_truths') {
    const theirLie = Number(theirs.lieIndex);
    const myGuess = Number(mine?.guessIndex);
    return myGuess === theirLie ? 'You caught the lie.' : 'The lie slipped past you.';
  }
  return 'Both sides are in. Streak updated if this was today’s task.';
}

export default function ActivityPlayModal({
  streakId,
  activityId,
  onClose,
  onDone,
}: {
  streakId: string;
  activityId?: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [play, setPlay] = useState<PlayState | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [statements, setStatements] = useState(['', '', '']);
  const [lieIndex, setLieIndex] = useState(0);
  const [guessIndex, setGuessIndex] = useState<number | null>(null);
  const [choice, setChoice] = useState<'A' | 'B' | ''>('');
  const [caption, setCaption] = useState('');
  const [emoji, setEmoji] = useState('✨');
  const [photo, setPhoto] = useState('');
  const [rating, setRating] = useState(0);
  const [rewrite, setRewrite] = useState('');
  const [answers, setAnswers] = useState<string[]>(['', '', '', '', '']);
  const [idea, setIdea] = useState('');
  const [note, setNote] = useState('');
  const [message, setMessage] = useState('');
  const [headed, setHeaded] = useState(readHeadedToday());
  const [herePlace, setHerePlace] = useState('');
  const [hereLabel, setHereLabel] = useState('');
  const [placeError, setPlaceError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<Point[][]>([]);
  const drawing = useRef(false);

  const load = () => {
    sharedStreaksAPI.play(streakId, activityId).then(setPlay).catch((err) => {
      setError(err?.response?.data?.error || 'Could not open activity');
    });
  };

  useEffect(() => { load(); }, [streakId, activityId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#9d174d';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
  }, [play?.activity.gameKind]);

  const pointerPos = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height };
  };

  const redraw = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#9d174d';
    ctx.lineWidth = 3;
    for (const stroke of strokesRef.current) {
      ctx.beginPath();
      stroke.forEach((p, i) => {
        const x = p.x * canvas.width;
        const y = p.y * canvas.height;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
  };

  if (!play) {
    return (
      <div className="activity-modal-backdrop" onClick={onClose}>
        <div className="activity-modal" onClick={(e) => e.stopPropagation()}>
          <p>{error || 'Loading activity…'}</p>
        </div>
      </div>
    );
  }

  const { activity, session } = play;
  const questions = Array.isArray(activity.payload.questions) ? activity.payload.questions as Array<string | { q: string; options: string[] }> : [];
  const ideas = Array.isArray(activity.payload.ideas) ? activity.payload.ideas as string[] : [];
  const movement = activity.gameKind === 'date_night' || isMovementText(`${activity.title} ${activity.description} ${idea}`);
  const neededPlace = placeFromText(`${idea} ${activity.title} ${activity.description}`) || headed;
  const placeReady = !movement || matchesPlace(neededPlace, herePlace) || matchesPlace(neededPlace, headed) || Boolean(headed && !neededPlace);
  const myPayload = session?.myPayload || null;
  const partnerPayload = session?.partnerPayload || null;
  const waitingGuess = activity.gameKind === 'two_truths' && Boolean(myPayload?.statements) && myPayload?.guessIndex == null;
  const canGuess = waitingGuess && Array.isArray(partnerPayload?.statements);

  const submit = async (payload: Record<string, unknown>) => {
    setBusy(true);
    setError('');
    try {
      const next = await sharedStreaksAPI.submit(streakId, payload);
      setPlay({ ...play, ...next, session: next.session, reveal: next.reveal });
      onDone();
    } catch (err: unknown) {
      setError((err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Could not save');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="activity-modal-backdrop" onClick={onClose}>
      <div className="activity-modal" onClick={(e) => e.stopPropagation()}>
        <p className="shared-streaks-month">{activity.source === 'community' ? `Community · ${activity.creatorName || 'Someone'}` : 'Daily streak task'}</p>
        <h2>{activity.title}</h2>
        <p className="streak-meta">{activity.description}</p>
        {play.recovering && <p className="streak-urgency-urgent">Recovery round: finish this to restore the streak.</p>}

        {activity.gameKind === 'two_truths' && !myPayload && (
          <>
            {statements.map((value, i) => (
              <input key={i} value={value} onChange={(e) => setStatements(statements.map((s, idx) => (idx === i ? e.target.value : s)))} placeholder={`Statement ${i + 1}`} />
            ))}
            <label className="streak-meta">Which one is the lie?
              <select value={lieIndex} onChange={(e) => setLieIndex(Number(e.target.value))}>
                <option value={0}>Statement 1</option>
                <option value={1}>Statement 2</option>
                <option value={2}>Statement 3</option>
              </select>
            </label>
            <div className="streak-actions">
              <button type="button" disabled={busy} onClick={() => void submit({ statements, lieIndex })}>Lock answers</button>
            </div>
          </>
        )}

        {canGuess && (
          <>
            <p className="streak-meta">Guess their lie:</p>
            {(partnerPayload!.statements as string[]).map((line, i) => (
              <button key={line + i} type="button" className={`activity-choice${guessIndex === i ? ' is-on' : ''}`} onClick={() => setGuessIndex(i)}>
                {i + 1}. {line}
              </button>
            ))}
            <div className="streak-actions">
              <button
                type="button"
                disabled={busy || guessIndex == null}
                onClick={() => void submit({ statements: myPayload!.statements, lieIndex: myPayload!.lieIndex, guessIndex })}
              >
                Submit guess
              </button>
            </div>
          </>
        )}

        {waitingGuess && !canGuess && <p className="streak-meta">Waiting for their three statements before you guess.</p>}

        {activity.gameKind === 'would_you_rather' && !myPayload && (
          <>
            <button type="button" className={`activity-choice${choice === 'A' ? ' is-on' : ''}`} onClick={() => setChoice('A')}>{String(activity.payload.optionA || 'A')}</button>
            <button type="button" className={`activity-choice${choice === 'B' ? ' is-on' : ''}`} onClick={() => setChoice('B')}>{String(activity.payload.optionB || 'B')}</button>
            <div className="streak-actions">
              <button type="button" disabled={busy || !choice} onClick={() => void submit({ choice })}>Lock pick</button>
            </div>
          </>
        )}

        {activity.gameKind === 'vibe_check' && !myPayload && (
          <>
            <p className="streak-meta">{String(activity.payload.prompt || '')}</p>
            <input value={emoji} onChange={(e) => setEmoji(e.target.value)} maxLength={4} />
            <textarea value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Caption" rows={2} />
            <input type="file" accept="image/*" onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => setPhoto(String(reader.result || ''));
              reader.readAsDataURL(file);
            }} />
            <div className="streak-actions">
              <button type="button" disabled={busy} onClick={() => void submit({ caption, emoji, photo })}>Share vibe</button>
            </div>
          </>
        )}

        {activity.gameKind === 'wingman' && !myPayload && (
          <>
            <p className="streak-meta">Prompt: {String(activity.payload.prompt || '')}</p>
            <div className="streak-actions">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" className={rating === n ? 'is-on' : ''} onClick={() => setRating(n)}>{n}</button>
              ))}
            </div>
            <textarea value={rewrite} onChange={(e) => setRewrite(e.target.value)} placeholder="Optional rewrite" rows={2} />
            <div className="streak-actions">
              <button type="button" disabled={busy || !rating} onClick={() => void submit({ rating, rewrite })}>Send rating</button>
            </div>
          </>
        )}

        {(activity.gameKind === 'twenty_questions' || activity.gameKind === 'compatibility') && !myPayload && (
          <>
            {questions.slice(0, 5).map((item, i) => {
              const label = typeof item === 'string' ? item : item.q;
              const options = typeof item === 'string' ? null : item.options;
              return (
                <div key={label}>
                  <p className="streak-meta">{label}</p>
                  {options ? (
                    <select value={answers[i]} onChange={(e) => setAnswers(answers.map((a, idx) => (idx === i ? e.target.value : a)))}>
                      <option value="">Pick one</option>
                      {options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                  ) : (
                    <input value={answers[i]} onChange={(e) => setAnswers(answers.map((a, idx) => (idx === i ? e.target.value : a)))} />
                  )}
                </div>
              );
            })}
            <div className="streak-actions">
              <button type="button" disabled={busy} onClick={() => void submit({ answers })}>Submit answers</button>
            </div>
          </>
        )}

        {activity.gameKind === 'date_night' && !myPayload && (
          <>
            {ideas.map((item) => (
              <button key={item} type="button" className={`activity-choice${idea === item ? ' is-on' : ''}`} onClick={() => setIdea(item)}>{item}</button>
            ))}
            {movement ? (
              <>
                <p className="streak-meta">Where are you headed today? Movement plans turn on when you pick a place or when you are already there.</p>
                <div className="streak-actions">
                  {PLACE_OPTIONS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={headed === item.id ? 'is-on' : ''}
                      onClick={() => {
                        const next = headed === item.id ? '' : item.id;
                        setHeaded(next);
                        writeHeadedToday(next);
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <div className="streak-actions">
                  <button
                    type="button"
                    onClick={() => {
                      setPlaceError('');
                      void detectCurrentPlace((lat, lon) => connectionsAPI.reverseGeocode(lat, lon))
                        .then((found) => {
                          setHerePlace(found.place);
                          setHereLabel(found.label);
                        })
                        .catch((err) => setPlaceError(err instanceof Error ? err.message : 'Could not check your location.'));
                    }}
                  >
                    Check if I am there now
                  </button>
                </div>
                {hereLabel ? <p className="streak-meta">You are near: {hereLabel}{herePlace ? ` · ${herePlace}` : ''}</p> : null}
                {placeError ? <p className="streak-urgency-critical">{placeError}</p> : null}
              </>
            ) : null}
            <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a time or twist" rows={2} />
            <div className="streak-actions">
              <button type="button" disabled={busy || !idea || (movement && isMovementText(idea) && !placeReady)} onClick={() => void submit({ idea, note, headed, herePlace })}>Lock the plan</button>
            </div>
          </>
        )}

        {(activity.gameKind === 'gratitude' || activity.gameKind === 'prompt') && !myPayload && (
          <>
            <p className="streak-meta">{String(activity.payload.prompt || activity.description)}</p>
            <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={3} />
            <div className="streak-actions">
              <button type="button" disabled={busy} onClick={() => void submit({ message })}>Send</button>
            </div>
          </>
        )}

        {activity.gameKind === 'doodle' && !myPayload && (
          <>
            <p className="streak-meta">{String(activity.payload.prompt || 'Draw the prompt')}</p>
            <canvas
              ref={canvasRef}
              className="doodle-canvas"
              onPointerDown={(e) => {
                drawing.current = true;
                strokesRef.current.push([pointerPos(e)]);
              }}
              onPointerMove={(e) => {
                if (!drawing.current) return;
                strokesRef.current[strokesRef.current.length - 1]?.push(pointerPos(e));
                redraw();
              }}
              onPointerUp={() => { drawing.current = false; }}
            />
            <div className="streak-actions">
              <button type="button" onClick={() => { strokesRef.current = []; redraw(); }}>Clear</button>
              <button type="button" disabled={busy} onClick={() => void submit({ strokes: strokesRef.current })}>Send doodle</button>
            </div>
          </>
        )}

        {myPayload && !canGuess && (
          <div className="community-card">
            <strong>Your side is in.</strong>
            {!partnerPayload && <p>Waiting on them to keep the streak alive.</p>}
            {partnerPayload && activity.gameKind !== 'two_truths' && (
              <>
                <p>{formatReveal(activity.gameKind, myPayload, partnerPayload)}</p>
                {typeof partnerPayload.message === 'string' && <p>Them: {partnerPayload.message}</p>}
                {typeof partnerPayload.caption === 'string' && <p>Them: {String(partnerPayload.emoji || '')} {partnerPayload.caption}</p>}
                {typeof partnerPayload.photo === 'string' && partnerPayload.photo && <img src={partnerPayload.photo} alt="Their vibe" style={{ width: '100%', borderRadius: 12 }} />}
                {typeof partnerPayload.idea === 'string' && <p>Their plan: {partnerPayload.idea}</p>}
                {Array.isArray(partnerPayload.answers) && (partnerPayload.answers as string[]).map((line, i) => <p key={i}>Them: {line}</p>)}
              </>
            )}
            {partnerPayload && activity.gameKind === 'two_truths' && play.reveal && (
              <p>{formatReveal('two_truths', myPayload, partnerPayload)}</p>
            )}
          </div>
        )}

        {error && <p className="streak-urgency-critical">{error}</p>}
        <div className="streak-actions">
          <button type="button" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
