import { useEffect, useRef, useState } from 'react';
import { voiceSpeedAPI, type VoiceRadioState } from '../../api/voiceSpeed';
import './VoiceSpeedDate.css';

function remainLabel(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')} left`;
}

async function recordClip(ms = 8000): Promise<string> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const recorder = new MediaRecorder(stream);
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size) chunks.push(event.data);
  };
  const done = new Promise<string>((resolve, reject) => {
    recorder.onerror = () => reject(new Error('Could not record audio.'));
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read the clip.'));
      reader.readAsDataURL(blob);
    };
  });
  recorder.start();
  window.setTimeout(() => {
    if (recorder.state !== 'inactive') recorder.stop();
  }, ms);
  return done;
}

export default function VoiceSpeedDatePanel({ onOpenChat }: { onOpenChat?: (userId: string, name: string) => void }) {
  const [data, setData] = useState<VoiceRadioState | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const recording = useRef(false);

  const load = () => {
    voiceSpeedAPI.radio().then((next) => {
      setData(next);
      setError('');
    }).catch(() => setError((current) => current || 'Could not load voice radio.'));
  };

  useEffect(() => {
    load();
    const poll = window.setInterval(load, 8000);
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, []);

  const run = async (work: () => Promise<VoiceRadioState>) => {
    setBusy(true);
    setError('');
    try {
      setData(await work());
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(message || (err instanceof Error ? err.message : 'Voice radio failed.'));
    } finally {
      setBusy(false);
    }
  };

  const session = data?.session || null;
  const remaining = session ? Math.max(0, new Date(session.endsAt).getTime() - now) : 0;

  return (
    <section className="voice-radio" aria-label="Blind voice speed dating">
      <h2>Blind Voice Speed Date</h2>
      <p className="voice-radio-meta">
        Audio only. No camera and no photos until you both like the round. The radio queue lines up the next compatible voice from your likes and activity tastes.
      </p>
      {error && <p className="voice-radio-meta">{error}</p>}

      {!session && (
        <div className="voice-radio-stage">
          <div className="voice-radio-blind" aria-hidden>🎙️</div>
          <p className="voice-radio-meta">{(data?.queue || []).length} people waiting in your radio queue.</p>
          <div className="voice-radio-actions">
            <button type="button" disabled={busy} onClick={() => void run(() => voiceSpeedAPI.start())}>
              Play next voice date
            </button>
          </div>
        </div>
      )}

      {session && (
        <div className="voice-radio-stage">
          <span className={`voice-radio-label ${session.label}`}>{session.labelText}</span>
          <div className="voice-radio-blind" aria-hidden>
            {session.revealed && session.partner?.profilePicture ? (
              <img src={session.partner.profilePicture} alt="" style={{ width: 88, height: 88, borderRadius: '50%', objectFit: 'cover' }} />
            ) : '🎧'}
          </div>
          <strong>{session.partner?.name || 'Mystery voice'}</strong>
          <p className="voice-radio-meta">
            {session.status === 'matched' ? 'You both liked this voice date.' : remainLabel(remaining)}
            {session.revealed ? '' : ' · Photos stay hidden'}
          </p>
          {session.theirVoiceUrl && !session.theirClip && (
            <audio controls src={session.theirVoiceUrl} />
          )}
          {session.theirClip && <audio controls src={session.theirClip} />}
          {session.myClip && <p className="voice-radio-meta">Your clip is in.</p>}
          <div className="voice-radio-actions">
            {session.status !== 'matched' && (
              <button
                type="button"
                disabled={busy || recording.current}
                onClick={() => {
                  recording.current = true;
                  void run(async () => {
                    const clip = await recordClip();
                    recording.current = false;
                    return voiceSpeedAPI.clip(session.id, clip);
                  }).finally(() => {
                    recording.current = false;
                  });
                }}
              >
                {session.myClip ? 'Re-record 8s clip' : 'Record 8s clip'}
              </button>
            )}
            {session.theirClip && session.myLike == null && (
              <>
                <button type="button" disabled={busy} onClick={() => void run(() => voiceSpeedAPI.decide(session.id, true))}>Like</button>
                <button type="button" className="ghost" disabled={busy} onClick={() => void run(() => voiceSpeedAPI.decide(session.id, false))}>Pass</button>
              </>
            )}
            {(session.status === 'matched' || (session.myClip && session.theirClip)) && !session.revealed && (
              <button type="button" disabled={busy} onClick={() => void run(() => voiceSpeedAPI.reveal(session.id))}>Reveal photos</button>
            )}
            {session.status === 'matched' && session.partner && onOpenChat && (
              <button type="button" onClick={() => onOpenChat(session.partner!.id, session.partner!.name)}>Open chat</button>
            )}
            <button type="button" className="ghost" disabled={busy} onClick={() => void run(() => voiceSpeedAPI.skip(session.id))}>
              Next in queue
            </button>
          </div>
        </div>
      )}

      <h2 style={{ marginTop: 16 }}>Radio queue</h2>
      <div className="voice-radio-queue">
        {(data?.queue || []).map((card) => (
          <button
            key={card.userId}
            type="button"
            className="voice-radio-card"
            disabled={busy}
            onClick={() => void run(() => voiceSpeedAPI.start(card.userId))}
            style={{ textAlign: 'left', background: 'rgba(255,255,255,0.04)', borderRadius: 12 }}
          >
            <span className={`voice-radio-label ${card.label}`}>{card.labelText}</span>
            <div>{card.displayName}</div>
            <p className="voice-radio-meta">
              {card.shared.length ? `Shared: ${card.shared.join(', ')}` : 'Fresh radio pick'}
              {card.hasVoicePrompt ? ' · Has a voice intro' : ''}
            </p>
          </button>
        ))}
      </div>
    </section>
  );
}
