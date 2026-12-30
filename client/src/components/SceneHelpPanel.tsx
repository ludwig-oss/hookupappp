import { useEffect, useState } from 'react';
import { nextSceneHelpPrompt, type SceneHelpMode } from '../lib/sceneHelpPrompts';
import type { ScenePerson } from '../api/sceneHub';

export default function SceneHelpPanel({
  mode,
  people,
}: {
  mode: SceneHelpMode;
  people: ScenePerson[];
}) {
  const [prompt, setPrompt] = useState(() => nextSceneHelpPrompt(mode));
  const nearby = people[0];

  useEffect(() => {
    setPrompt(nextSceneHelpPrompt(mode));
  }, [mode]);

  return (
    <div className="scene-help">
      <h4>Nearby help</h4>
      <p className="live-scene-copy">
        If someone next to you is your type, give them a chance with a small opinion or a bit of help.
      </p>
      {nearby ? (
        <div className="challenge-card">
          <strong>{nearby.name}</strong>
          <p>Nearby in this scene</p>
          <p>{prompt}</p>
          <button type="button" onClick={() => setPrompt(nextSceneHelpPrompt(mode))}>
            Another idea
          </button>
        </div>
      ) : (
        <p className="live-scene-copy">No profiles in your area yet—check back soon!</p>
      )}
    </div>
  );
}
