import { useEffect, useRef, useState } from 'react';
import { loadFitCuts, type BodyBuild, type BodyFitPieces } from '../../lib/bodyFit';
import { createBodyView } from '../../lib/bodyView3d';

export default function BodyFitCanvas({
  build,
  topUrl,
  bottomUrl,
  shoeUrl,
  dressUrl,
  accessoryUrl,
  faceUrl,
  topTitle,
  bottomTitle,
  shoeTitle,
  dressTitle,
  accessoryTitle,
}: BodyFitPieces & { build: BodyBuild }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<ReturnType<typeof createBodyView> | null>(null);
  const [busy, setBusy] = useState(true);
  const who = build === 'female' ? 'Female' : 'Male';

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const ac = new AbortController();
    const view = createBodyView(host, build);
    viewRef.current = view;
    setBusy(true);
    view.ready
      .then(() => loadFitCuts({ topUrl, bottomUrl, shoeUrl, dressUrl, accessoryUrl, faceUrl }, ac.signal))
      .then((cuts) => {
        if (ac.signal.aborted) return;
        view.dress(cuts, {
          top: topTitle,
          bottom: bottomTitle,
          shoes: shoeTitle,
          dress: dressTitle,
          accessory: accessoryTitle,
        });
      })
      .catch(() => undefined)
      .finally(() => {
        if (!ac.signal.aborted) setBusy(false);
      });
    return () => {
      ac.abort();
      view.dispose();
    };
  }, [accessoryTitle, accessoryUrl, bottomTitle, bottomUrl, build, dressTitle, dressUrl, faceUrl, shoeTitle, shoeUrl, topTitle, topUrl]);

  return (
    <div className="fashion-fit-stage" ref={hostRef}>
      <span className="fashion-fit-badge">{who} model</span>
      <span className="fashion-fit-turn">Drag to turn</span>
      <div className="fashion-fit-tools">
        <button type="button" onClick={() => viewRef.current?.zoomIn()}>
          Zoom in
        </button>
        <button type="button" onClick={() => viewRef.current?.spin()}>
          Rotate 360
        </button>
      </div>
      {busy ? <p className="fashion-fitting">Scanning the pieces and building them on the {who.toLowerCase()} model…</p> : null}
    </div>
  );
}
