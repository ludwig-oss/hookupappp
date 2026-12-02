import { useEffect, useRef, useState } from 'react';
import { hairstyleAPI, type AvantStyle } from '../../api/hairstyles';
import { DEMO_HEADS, DEMO_REGIONS, STUDIO_SAMPLES, type DemoGender, type DemoHead } from '../../data/demoHeads';
import { paintHairBlend } from '../../lib/hairBlendCanvas';
import './AvantGardeStudio.css';

const CATEGORIES = ['All', 'Black & African', 'Asian', 'Mexican & Latin', 'White & European'];

export default function AvantGardeStudio() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gender, setGender] = useState<DemoGender>('Women');
  const [region, setRegion] = useState('All');
  const [head, setHead] = useState<DemoHead>(DEMO_HEADS[0]);
  const [styles, setStyles] = useState<AvantStyle[]>([]);
  const [total, setTotal] = useState(0);
  const [category, setCategory] = useState('All');
  const [style, setStyle] = useState<AvantStyle | null>(null);
  const [thumbs, setThumbs] = useState<Array<{ title: string; remote: string; local: string }>>([]);
  const [refUrl, setRefUrl] = useState<string | null>(null);
  const [remoteRef, setRemoteRef] = useState<string | null>(null);
  const [sample, setSample] = useState(false);
  const [shift, setShift] = useState(0);
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('Pick a face, then a hairstyle.');
  const [remoteBlend, setRemoteBlend] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [warning, setWarning] = useState('');
  const [stylists, setStylists] = useState<
    Array<{ name: string; rating: number | null; ratings: number | null; address: string; mapsUrl: string }>
  >([]);

  const heads = DEMO_HEADS.filter((item) => item.gender === gender && (region === 'All' || item.region === region));

  useEffect(() => {
    setHead((current) => {
      const list = DEMO_HEADS.filter((item) => item.gender === gender && (region === 'All' || item.region === region));
      if (list.some((item) => item.id === current.id)) return current;
      return list[0] || current;
    });
  }, [gender, region]);

  useEffect(() => {
    let cancel = false;
    hairstyleAPI
      .list(category, gender)
      .then((data) => {
        if (cancel) return;
        setTotal(data.count);
        setStyles(data.items);
        setStyle((prev) => data.items.find((item) => item.id === prev?.id) || data.items[0] || null);
      })
      .catch(() => {
        if (!cancel) setNote('The hairstyle catalog needs the local API.');
      });
    return () => {
      cancel = true;
    };
  }, [category, gender]);

  useEffect(() => {
    if (!style) return;
    let cancel = false;
    setBusy('Fetching reference photos…');
    setRemoteBlend(null);
    hairstyleAPI
      .references(style.id)
      .then(async (data) => {
        if (cancel) return;
        if (data.images.length) {
          const resolved = await Promise.all(
            data.images.map(async (item) => ({
              title: item.title,
              remote: item.url,
              local: await hairstyleAPI.imageObjectUrl(item.url),
            }))
          );
          if (cancel) return;
          setThumbs(resolved);
          setRefUrl(resolved[0].local);
          setRemoteRef(resolved[0].remote);
          setSample(false);
          setNote(data.detail);
        } else {
          const index = Math.max(0, Number(style.id.slice(3)) - 1);
          setThumbs([]);
          setRemoteRef(null);
          setRefUrl(STUDIO_SAMPLES[index % STUDIO_SAMPLES.length]);
          setSample(true);
          setNote(data.configured ? data.detail : `${data.detail} Showing a studio sample so you can test the blend.`);
        }
      })
      .catch(() => {
        if (cancel) return;
        const index = Math.max(0, Number(style.id.slice(3)) - 1);
        setThumbs([]);
        setRemoteRef(null);
        setRefUrl(STUDIO_SAMPLES[index % STUDIO_SAMPLES.length]);
        setSample(true);
        setNote('Reference search missed. Showing a studio sample on this face.');
      })
      .finally(() => {
        if (!cancel) setBusy('');
      });
    return () => {
      cancel = true;
    };
  }, [style?.id]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || remoteBlend) return;
    canvas.width = 720;
    canvas.height = 960;
    let cancel = false;
    setBusy((prev) => prev || 'Blending hair onto this face…');
    paintHairBlend(canvas, head.src, refUrl, shift)
      .catch(() => {
        if (!cancel) setNote('That photo could not be placed on the face. Pick another reference.');
      })
      .finally(() => {
        if (!cancel) setBusy((prev) => (prev.startsWith('Blending') ? '' : prev));
      });
    return () => {
      cancel = true;
    };
  }, [head.src, refUrl, shift, remoteBlend]);

  const regenerate = () => {
    setRemoteBlend(null);
    setShift((value) => (value >= 0.28 ? 0 : Number((value + 0.08).toFixed(2))));
    if (!style || !remoteRef) return;
    const absoluteHead = new URL(head.src, window.location.origin).href;
    void hairstyleAPI.blend(absoluteHead, remoteRef, style.id).then((result) => {
      setNote(result.detail);
      if (result.blendUrl) setRemoteBlend(result.blendUrl);
    }).catch(() => undefined);
  };

  const pickReference = (item: { remote: string; local: string }) => {
    setRemoteBlend(null);
    setSample(false);
    setRemoteRef(item.remote);
    setRefUrl(item.local);
  };

  const findStylists = () => {
    if (!navigator.geolocation) {
      setWarning('This browser has no location.');
      return;
    }
    setBusy('Looking up nearby salons…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void hairstyleAPI
          .stylists(pos.coords.latitude, pos.coords.longitude, style?.techniqueTags[0] || 'hairstylist')
          .then((data) => {
            setWarning(data.warning);
            setStylists(data.stylists);
            setNote(data.detail);
          })
          .catch(() => setNote('Salon search failed.'))
          .finally(() => setBusy(''));
      },
      () => {
        setBusy('');
        setNote('Location permission is required to find salons near you.');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  return (
    <div className="ag-studio">
      <section className="ag-heads">
        <header>
          <strong>Demo face</strong>
          <span>{head.label}</span>
        </header>
        <div className="ag-chips">
          {(['Women', 'Men'] as DemoGender[]).map((item) => (
            <button key={item} type="button" className={gender === item ? 'is-on' : ''} onClick={() => setGender(item)}>
              {item}
            </button>
          ))}
        </div>
        <div className="ag-chips">
          {DEMO_REGIONS.map((item) => (
            <button key={item} type="button" className={region === item ? 'is-on' : ''} onClick={() => setRegion(item)}>
              {item === 'All' ? 'All in the world' : item}
            </button>
          ))}
        </div>
        <div className="ag-head-row">
          {heads.map((item) => (
            <button key={item.id} type="button" className={item.id === head.id ? 'is-on' : ''} onClick={() => setHead(item)}>
              <img src={item.src} alt="" />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="ag-stage">
        {remoteBlend ? (
          <img className="ag-photo" src={remoteBlend} alt={style?.name || 'Blended hairstyle'} />
        ) : (
          <canvas ref={canvasRef} className="ag-photo" />
        )}
        <p className="ag-note">
          {busy || (style ? `${style.name} · ${sample ? 'Studio sample' : 'Reference photo'}` : 'Hairstyles')}
        </p>
        <p className="ag-note">{note}</p>
        <button type="button" onClick={regenerate} disabled={!refUrl}>
          Regenerate blend
        </button>
        {thumbs.length > 0 && (
          <div className="ag-refs">
            {thumbs.map((item) => (
              <button key={item.remote} type="button" onClick={() => pickReference(item)} title={item.title}>
                <img src={item.local} alt="" />
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="ag-catalog">
        <header>
          <strong>Hairstyles</strong>
          <span>
            {styles.length} shown · {total} in the catalog
          </span>
        </header>
        <div className="ag-chips">
          {CATEGORIES.map((item) => (
            <button key={item} type="button" className={category === item ? 'is-on' : ''} onClick={() => setCategory(item)}>
              {item}
            </button>
          ))}
        </div>
        <ul>
          {styles.map((item) => (
            <li key={item.id}>
              <button type="button" className={style?.id === item.id ? 'is-on' : ''} onClick={() => setStyle(item)}>
                <b>{item.name}</b>
                <em>
                  {item.gender} · {item.difficultyLevel}
                </em>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="ag-stylists">
        <header>
          <strong>Local stylists</strong>
        </header>
        <p className="ag-warning">
          {warning ||
            'Google Places ratings are not a vetting process. This app has not licensed or interviewed these stylists. Confirm a license, a portfolio, and a consultation before you book.'}
        </p>
        <label className="ag-accept">
          <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
          I understand these stylists are not vetted by this app.
        </label>
        <button type="button" onClick={findStylists} disabled={!accepted}>
          Find top-rated salons near me
        </button>
        <ul>
          {stylists.map((item) => (
            <li key={item.mapsUrl}>
              <b>{item.name}</b>
              <span>
                {item.rating != null ? `${item.rating} ★` : 'No rating'}
                {item.ratings != null ? ` · ${item.ratings}` : ''} · {item.address}
              </span>
              {accepted ? (
                <a href={item.mapsUrl} target="_blank" rel="noreferrer">
                  Open in Google Maps
                </a>
              ) : (
                <span>Accept the warning to open the map.</span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
