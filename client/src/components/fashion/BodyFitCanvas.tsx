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
        view.dress(cuts);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!ac.signal.aborted) setBusy(false);
      });
    return () => {
      ac.abort();
      view.dispose();
    };
  }, [bottomUrl, build, dressUrl, faceUrl, shoeUrl, topUrl]);

  return (
    <div className="fashion-fit-stage" ref={hostRef}>
      <span className="fashion-fit-badge">{who} model</span>
      {busy ? <p className="fashion-fitting">Dressing the {who.toLowerCase()} 3D model…</p> : null}
    </div>
  );
}
