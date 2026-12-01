import { useEffect, useRef, useState } from 'react';
import { loadFitCuts, type BodyBuild, type BodyFitPieces } from '../../lib/bodyFit';
import { createBodyView } from '../../lib/bodyView3d';

export default function BodyFitCanvas({
  build,
  topUrl,
  bottomUrl,
  shoeUrl,
  dressUrl,
  faceUrl,
  topTitle,
  bottomTitle,
  shoeTitle,
  dressTitle,
}: BodyFitPieces & { build: BodyBuild }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(true);
  const who = build === 'female' ? 'Female' : 'Male';

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const ac = new AbortController();
    const view = createBodyView(host, build);
    setBusy(true);
    view.ready
      .then(() => loadFitCuts({ topUrl, bottomUrl, shoeUrl, dressUrl, faceUrl }, ac.signal))
      .then((cuts) => {
        if (ac.signal.aborted) return;
        view.dress(cuts, { top: topTitle, bottom: bottomTitle, shoes: shoeTitle, dress: dressTitle });
      })
      .catch(() => undefined)
      .finally(() => {
        if (!ac.signal.aborted) setBusy(false);
      });
    return () => {
      ac.abort();
      view.dispose();
    };
  }, [bottomTitle, bottomUrl, build, dressTitle, dressUrl, faceUrl, shoeTitle, shoeUrl, topTitle, topUrl]);

  return (
    <div className="fashion-fit-stage" ref={hostRef}>
      <span className="fashion-fit-badge">{who} model</span>
      <span className="fashion-fit-turn">Drag to turn</span>
      {busy ? <p className="fashion-fitting">Cutting cloth to the {who.toLowerCase()} model…</p> : null}
    </div>
  );
}
