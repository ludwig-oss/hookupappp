import { useEffect, useRef, useState } from 'react';
import { mechanicsAPI, RELATIONSHIP_INTENT_OPTIONS, type RelationshipIntent } from '../api/mechanics';
import './ChatCapacityBanner.css';

const POSES = ['Touch your left ear', 'Smile and give a thumbs up', 'Look to your right', 'Hold up two fingers'];

export default function ProfileMechanicsPanel({
  isOwnProfile,
  profile,
  onUpdated,
}: {
  isOwnProfile: boolean;
  profile: {
    isVerified?: boolean;
    photoVerifiedAt?: string | null;
    relationshipIntent?: string | null;
    voicePrompt?: { url: string; durationSec: number; promptText: string } | null;
    blindVibeEnabled?: boolean;
  };
  onUpdated?: () => void;
}) {
  const [intent, setIntent] = useState<RelationshipIntent | ''>((profile.relationshipIntent as RelationshipIntent) || '');
  const [blind, setBlind] = useState(Boolean(profile.blindVibeEnabled));
  const [referral, setReferral] = useState('');
  const [pose] = useState(() => POSES[Math.floor(Math.random() * POSES.length)]);
  const [note, setNote] = useState('');
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    setIntent((profile.relationshipIntent as RelationshipIntent) || '');
    setBlind(Boolean(profile.blindVibeEnabled));
  }, [profile.relationshipIntent, profile.blindVibeEnabled]);

  useEffect(() => {
    if (!isOwnProfile) return;
    mechanicsAPI.referral().then((r) => setReferral(r.code)).catch(() => {});
  }, [isOwnProfile]);

  const saveIntent = async (next: RelationshipIntent) => {
    setIntent(next);
    await mechanicsAPI.saveSettings({ relationshipIntent: next });
    onUpdated?.();
  };

  const recordVoice = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    chunksRef.current = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunksRef.current.push(e.data);
    };
    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
      const reader = new FileReader();
      reader.onloadend = async () => {
        await mechanicsAPI.saveSettings({
          voicePrompt: {
            url: reader.result,
            durationSec: 15,
            promptText: 'A 15-second hello',
          },
        });
        setNote('Voice prompt saved.');
        onUpdated?.();
      };
      reader.readAsDataURL(blob);
    };
    mediaRef.current = recorder;
    recorder.start();
    window.setTimeout(() => {
      if (recorder.state === 'recording') recorder.stop();
    }, 15000);
    setNote('Recording 15 seconds…');
  };

  const verifyPose = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      const video = document.createElement('video');
      video.srcObject = stream;
      video.playsInline = true;
      video.muted = true;
      await video.play();
      await new Promise((r) => window.setTimeout(r, 700));
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 640;
      canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
      stream.getTracks().forEach((t) => t.stop());
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      await mechanicsAPI.verifyPose(pose, dataUrl);
      setNote('Verified. Your badge is live.');
      onUpdated?.();
    } catch {
      setNote('Allow camera access to complete pose verification.');
    }
  };

  return (
    <div className="profile-mechanics-panel" style={{ marginTop: 12 }}>
      {(profile.isVerified || profile.photoVerifiedAt) && <span className="verified-badge">Verified</span>}
      {profile.relationshipIntent && (
        <span className="intent-badge">
          {RELATIONSHIP_INTENT_OPTIONS.find((o) => o.id === profile.relationshipIntent)?.label || profile.relationshipIntent}
        </span>
      )}
      {profile.voicePrompt?.url && (
        <div className="voice-prompt-player">
          <audio controls src={profile.voicePrompt.url} preload="none" />
          <span>{profile.voicePrompt.promptText}</span>
        </div>
      )}
      {isOwnProfile && (
        <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
          <label>
            Relationship intention
            <select value={intent} onChange={(e) => void saveIntent(e.target.value as RelationshipIntent)}>
              <option value="">Choose…</option>
              {RELATIONSHIP_INTENT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={blind}
              onChange={(e) => {
                setBlind(e.target.checked);
                mechanicsAPI.saveSettings({ blindVibeEnabled: e.target.checked }).then(() => onUpdated?.()).catch(() => {});
              }}
            />{' '}
            Blind Vibe Check — chat 10 messages with blurred photos
          </label>
          <button type="button" className="profile-location-btn" onClick={() => void recordVoice()}>
            Record 15-second voice prompt
          </button>
          {!(profile.isVerified || profile.photoVerifiedAt) && (
            <button type="button" className="profile-location-btn" onClick={() => void verifyPose()}>
              Verify with pose: {pose}
            </button>
          )}
          {referral && <p style={{ fontSize: 13 }}>Referral code: <strong>{referral}</strong></p>}
          {note && <p style={{ fontSize: 13 }}>{note}</p>}
        </div>
      )}
    </div>
  );
}
