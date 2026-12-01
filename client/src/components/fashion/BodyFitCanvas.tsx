import { useEffect, useRef, useState } from 'react';
import { paintBodyFit, type BodyBuild, type BodyFitPieces } from '../../lib/bodyFit';

export default function BodyFitCanvas({
  build,
  topUrl,
  bottomUrl,
  shoeUrl,
  dressUrl,
  faceUrl,
}: BodyFitPieces & { build: BodyBuild }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [busy, setBusy] = useState(true);
  const who = build === 'female' ? 'Female' : 'Male';

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ac = new AbortController();
    setBusy(true);
    paintBodyFit(canvas, build, { topUrl, bottomUrl, shoeUrl, dressUrl, faceUrl }, ac.signal)
      .catch(() => undefined)
      .finally(() => {
        if (!ac.signal.aborted) setBusy(false);
      });
    return () => ac.abort();
  }, [bottomUrl, build, dressUrl, faceUrl, shoeUrl, topUrl]);

  return (
    <div className="fashion-fit-stage">
      <canvas ref={ref} className="fashion-tryon-canvas" aria-label={`${who} body wearing this outfit`} />
      <span className="fashion-fit-badge">{who} fit</span>
      {busy ? <p className="fashion-fitting">Fitting the clothes on the {who.toLowerCase()} model…</p> : null}
    </div>
  );
}
