import { useEffect, useRef, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { voiceSpeedAPI, type VoiceRadioState } from '../../api/voiceSpeed';
import { Hint, NeonButton, Notice, PanelTitle, StageFrame, shell } from './chrome';

function remainLabel(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')} left`;
}

async function recordClip(ms = 8000): Promise<string> {
  if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Voice recording needs a microphone in this browser.');
  }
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
  setTimeout(() => {
    if (recorder.state !== 'inactive') recorder.stop();
  }, ms);
  return done;
}

export function VoiceSpeedDatePanel({ onOpenChat }: { onOpenChat?: (userId: string, name: string) => void }) {
  const [data, setData] = useState<VoiceRadioState | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const recording = useRef(false);

  const load = () => {
    voiceSpeedAPI.radio().then((next) => {
      setData(next);
      setError('');
    }).catch(() => setError('Could not load voice radio.'));
  };

  useEffect(() => {
    load();
    const poll = setInterval(load, 8000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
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
    <StageFrame>
      <PanelTitle icon="🎙️">Blind Voice Speed Date</PanelTitle>
      <Hint>
        Audio only. No camera and no photos until you both like the round. The radio queue lines up the next compatible voice from your likes and activity tastes.
      </Hint>
      {error ? <Notice tone="danger">{error}</Notice> : null}

      {!session ? (
        <View style={{ marginTop: 12 }}>
          <Hint>{`${(data?.queue || []).length} people waiting in your radio queue.`}</Hint>
          <NeonButton label="Play next voice date" onPress={() => void run(() => voiceSpeedAPI.start())} disabled={busy} />
        </View>
      ) : (
        <View style={{ marginTop: 12, gap: 8 }}>
          <Text style={{ color: shell.goldText }}>{session.labelText}</Text>
          {session.revealed && session.partner?.profilePicture ? (
            <Image source={{ uri: session.partner.profilePicture }} style={{ width: 72, height: 72, borderRadius: 36 }} />
          ) : (
            <Text style={{ fontSize: 32 }}>🎧</Text>
          )}
          <Text style={{ color: shell.white, fontWeight: '700' }}>{session.partner?.name || 'Mystery voice'}</Text>
          <Hint>
            {`${session.status === 'matched' ? 'You both liked this voice date.' : remainLabel(remaining)}${session.revealed ? '' : ' · Photos stay hidden'}`}
          </Hint>
          {session.myClip ? <Hint>Your clip is in.</Hint> : null}
          {session.theirClip ? <Hint>Their clip is ready. Play it on the web radio if this device cannot stream the data clip.</Hint> : null}
          {session.status !== 'matched' ? (
            <NeonButton
              label={session.myClip ? 'Re-record 8s clip' : 'Record 8s clip'}
              disabled={busy || recording.current}
              onPress={() => {
                recording.current = true;
                void run(async () => {
                  const clip = await recordClip();
                  recording.current = false;
                  return voiceSpeedAPI.clip(session.id, clip);
                }).finally(() => {
                  recording.current = false;
                });
              }}
            />
          ) : null}
          {session.theirClip && session.myLike == null ? (
            <>
              <NeonButton label="Like" onPress={() => void run(() => voiceSpeedAPI.decide(session.id, true))} disabled={busy} />
              <NeonButton label="Pass" tone="ghost" onPress={() => void run(() => voiceSpeedAPI.decide(session.id, false))} disabled={busy} />
            </>
          ) : null}
          {(session.status === 'matched' || (session.myClip && session.theirClip)) && !session.revealed ? (
            <NeonButton label="Reveal photos" onPress={() => void run(() => voiceSpeedAPI.reveal(session.id))} disabled={busy} />
          ) : null}
          {session.status === 'matched' && session.partner && onOpenChat ? (
            <NeonButton label="Open chat" onPress={() => onOpenChat(session.partner!.id, session.partner!.name)} />
          ) : null}
          <NeonButton label="Next in queue" tone="ghost" onPress={() => void run(() => voiceSpeedAPI.skip(session.id))} disabled={busy} />
        </View>
      )}

      <Text style={{ color: shell.white, marginTop: 16, fontWeight: '700' }}>Radio queue</Text>
      {(data?.queue || []).map((card) => (
        <View key={card.userId} style={{ marginTop: 10, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: shell.line }}>
          <Text style={{ color: shell.goldText }}>{card.labelText}</Text>
          <Text style={{ color: shell.white }}>{card.displayName}</Text>
          <Hint>
            {`${card.shared.length ? `Shared: ${card.shared.join(', ')}` : 'Fresh radio pick'}${card.hasVoicePrompt ? ' · Has a voice intro' : ''}`}
          </Hint>
          <NeonButton label="Play this voice" onPress={() => void run(() => voiceSpeedAPI.start(card.userId))} disabled={busy} />
        </View>
      ))}
    </StageFrame>
  );
}
