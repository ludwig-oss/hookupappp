import { useEffect, useState } from 'react';
import { sceneHubAPI, type LiveSceneMode, type LiveSceneStatus, type SceneChallenge, type ScenePerson } from '../api/sceneHub';
import './SceneHub.css';

const MODES: Array<{ id: LiveSceneMode; label: string; hint: string }> = [
  { id: 'nightlife', label: 'Clubbing', hint: 'Venue, music, Dance Challenges' },
  { id: 'study', label: 'Study / Cafe', hint: 'Quick 15-min coffee break ping' },
  { id: 'gym', label: 'Gym', hint: 'Spot, run, or smoothie nearby' },
  { id: 'campus', label: 'Campus', hint: 'Verified students on your campus' },
  { id: 'errands', label: 'Shopping', hint: 'Thrift, mall, grab a bite' },
];

export default function LiveScenePanel() {
  const [open, setOpen] = useState(false);
  const [scene, setScene] = useState<LiveSceneStatus | null>(null);
  const [people, setPeople] = useState<ScenePerson[]>([]);
  const [challenges, setChallenges] = useState<SceneChallenge[]>([]);
  const [mode, setMode] = useState<LiveSceneMode>('nightlife');
  const [venueLabel, setVenueLabel] = useState('');
  const [detail, setDetail] = useState('');
  const [musicPref, setMusicPref] = useState('');
  const [prompt, setPrompt] = useState('Hit the smoothest two-step');
  const [error, setError] = useState('');

  const load = () => {
    sceneHubAPI.scene().then((data) => {
      setScene(data.scene);
      setPeople(data.people || []);
      setChallenges(data.challenges || []);
      if (data.scene?.mode) setMode(data.scene.mode);
    }).catch(() => undefined);
  };

  useEffect(() => {
    load();
  }, []);

  const expires = scene?.expiresAt ? new Date(scene.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';

  return (
    <div className="live-scene-wrap">
      <button type="button" className={`live-scene-pill ${scene ? 'is-on' : ''}`} onClick={() => setOpen((v) => !v)}>
        {scene ? `Live Scene · ${scene.mode} · until ${expires}` : 'Live Scene check-in'}
      </button>
      {open && (
        <div className="live-scene-card">
          <p className="live-scene-copy">Opt-in status expires after 3 hours. Nearby people only see a venue zone, never exact GPS.</p>
          <div className="live-scene-modes">
            {MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                className={mode === item.id ? 'is-active' : ''}
                onClick={() => setMode(item.id)}
                title={item.hint}
              >
                {item.label}
              </button>
            ))}
          </div>
          <input value={venueLabel} onChange={(e) => setVenueLabel(e.target.value)} placeholder="Venue or area (not a street address)" />
          <input value={detail} onChange={(e) => setDetail(e.target.value)} placeholder={mode === 'study' ? 'What you are studying' : mode === 'errands' ? 'Out thrift shopping / mall browsing' : 'What you are up to'} />
          {mode === 'nightlife' && (
            <input value={musicPref} onChange={(e) => setMusicPref(e.target.value)} placeholder="Music preference" />
          )}
          {error && <p className="live-scene-error">{error}</p>}
          <div className="live-scene-actions">
            <button
              type="button"
              onClick={async () => {
                setError('');
                try {
                  await sceneHubAPI.checkIn({ mode, venueLabel, detail, musicPref });
                  load();
                } catch (err: any) {
                  setError(err.response?.data?.error || 'Could not check in');
                }
              }}
            >
              Check in for 3 hours
            </button>
            {scene && (
              <button type="button" onClick={async () => { await sceneHubAPI.clearScene(); load(); }}>
                End check-in
              </button>
            )}
          </div>

          {(mode === 'nightlife' || scene?.mode === 'nightlife') && (
            <div className="live-scene-challenges">
              <h4>Dance & Vibe Challenges</h4>
              <input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Dance Move Challenge prompt" />
              <div className="live-scene-actions">
                <button type="button" onClick={async () => { await sceneHubAPI.challenge({ kind: 'dance', prompt }); load(); }}>
                  Launch Dance Move Challenge
                </button>
                <button type="button" onClick={async () => { await sceneHubAPI.challenge({ kind: 'dj_duel', prompt: 'Vote the next track vibe' }); load(); }}>
                  Song Request / DJ Duel
                </button>
              </div>
              {challenges.map((challenge) => (
                <div key={challenge.id} className="challenge-card">
                  <strong>{challenge.kind === 'dance' ? 'Dance Move Challenge' : challenge.kind === 'dj_duel' ? 'DJ Duel' : 'Coffee break'}</strong>
                  <p>{challenge.prompt}</p>
                  {challenge.status === 'open' && (
                    <button type="button" onClick={async () => { await sceneHubAPI.respondChallenge(challenge.id, true); load(); }}>
                      Accept challenge
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {mode === 'study' && (
            <button type="button" onClick={async () => { await sceneHubAPI.challenge({ kind: 'coffee_break', prompt: 'Quick 15-min coffee break?' }); load(); }}>
              Send a 15-min coffee break ping
            </button>
          )}

          {people.length > 0 && (
            <div className="live-scene-people">
              <h4>People in this scene</h4>
              {people.map((person) => (
                <div key={person.id} className="scene-person">
                  <span>{person.name}</span>
                  <small>{person.distanceLabel}{person.venueLabel ? ` · ${person.venueLabel}` : ''}{person.campusVerified ? ' · Campus verified' : ''}</small>
                  {person.detail && <small>{person.detail}</small>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
