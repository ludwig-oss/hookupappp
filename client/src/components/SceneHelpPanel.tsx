import { useEffect, useState } from 'react';
import { DEMO_PROFILES } from '../features/social-suite/demoCatalog';
import { nextSceneHelpPrompt, type SceneHelpMode } from '../lib/sceneHelpPrompts';
import type { ScenePerson } from '../api/sceneHub';

const DEMO_BY_MODE: Record<SceneHelpMode, string> = {
  study: 'demo-sofia',
  gym: 'demo-maya',
  campus: 'demo-jonas',
  errands: 'demo-amir',
};

export default function SceneHelpPanel({
  mode,
  people,
}: {
  mode: SceneHelpMode;
  people: ScenePerson[];
}) {
  const [prompt, setPrompt] = useState(() => nextSceneHelpPrompt(mode));
  const nearby = people[0];
  const demo = DEMO_PROFILES.find((profile) => profile.id === DEMO_BY_MODE[mode]) || DEMO_PROFILES[0];
  const name = nearby?.name || demo.name;
  const reason = nearby ? 'Nearby in this scene' : 'Nearby and close to your type · demo';

  useEffect(() => {
    setPrompt(nextSceneHelpPrompt(mode));
  }, [mode]);

  return (
    <div className="scene-help">
      <h4>Nearby help</h4>
      <p className="live-scene-copy">
        If someone next to you is your type, give them a chance with a small opinion or a bit of help.
      </p>
      <div className="challenge-card">
        <strong>{name}</strong>
        <p>{reason}</p>
        <p>{prompt}</p>
        <button type="button" onClick={() => setPrompt(nextSceneHelpPrompt(mode))}>
          Another idea
        </button>
      </div>
    </div>
  );
}
