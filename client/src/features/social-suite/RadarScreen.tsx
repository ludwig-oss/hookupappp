import { useEffect, useMemo, useRef, useState } from 'react';
import { socialSuiteAPI } from './api';
import SocialSuiteShell from './SocialSuiteShell';
import { subscribeDemo } from './demoMode';
import { useDemoMode } from './useDemoMode';
import type { RadarNearbyHit, RadarPublicProfile } from './types';

const HAIR = ['black', 'brown', 'blonde', 'red', 'gray', 'other'];
const BUILD = ['slim', 'athletic', 'average', 'curvy', 'muscular', 'plus'];

const emptyProfile: RadarPublicProfile = {
  optedIn: false,
  ghostMode: false,
  gender: '',
  lookingForGender: 'anyone',
  heightCm: null,
  hairColor: '',
  bodyType: '',
  lookingHeightMin: null,
  lookingHeightMax: null,
  lookingHairColors: [],
  lookingBodyTypes: [],
  locationFresh: false,
};

function toggleValue(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

async function notifyNearby() {
  try {
    if (typeof Notification !== 'undefined') {
      if (Notification.permission === 'default') await Notification.requestPermission();
      if (Notification.permission === 'granted') {
        new Notification('Someone matching your type is within 50m', {
          body: 'Open Type Radar and look around the highlighted direction. Exact location stays private.',
          tag: 'type-radar-nearby',
        });
      }
    }
  } catch {
    /* ignore */
  }
  try {
    navigator.vibrate?.([180, 80, 180]);
  } catch {
    /* ignore */
  }
}

export default function RadarScreen() {
  const demo = useDemoMode();
  const [profile, setProfile] = useState<RadarPublicProfile>(emptyProfile);
  const [nearby, setNearby] = useState<RadarNearbyHit | null>(null);
  const [heading, setHeading] = useState(0);
  const [status, setStatus] = useState('Radar is off until you opt in.');
  const [error, setError] = useState('');
  const lastAlert = useRef(false);

  const load = async () => {
    const next = await socialSuiteAPI.getRadar();
    setProfile(next);
  };

  useEffect(() => {
    void load().catch(() => setError('Could not load Type Radar.'));
    return subscribeDemo(() => {
      lastAlert.current = false;
      setNearby(null);
      void load().catch(() => setError('Could not load Type Radar.'));
    });
  }, []);

  useEffect(() => {
    const onOrient = (event: DeviceOrientationEvent) => {
      const webkit = (event as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading;
      if (typeof webkit === 'number') setHeading(webkit);
      else if (typeof event.alpha === 'number') setHeading(360 - event.alpha);
    };
    window.addEventListener('deviceorientation', onOrient);
    return () => window.removeEventListener('deviceorientation', onOrient);
  }, []);

  useEffect(() => {
    if (!profile.optedIn || profile.ghostMode) {
      setNearby(null);
      return;
    }
    let cancelled = false;
    const tick = async () => {
      try {
        if (!demo) {
          const position = await new Promise<GeolocationPosition>((resolve, reject) => {
            if (!navigator.geolocation) {
              reject(new Error('Location is not available in this browser.'));
              return;
            }
            navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 12000 });
          });
          await socialSuiteAPI.pingLocation(position.coords.latitude, position.coords.longitude);
        } else {
          await socialSuiteAPI.pingLocation(0, 0);
        }
        const scan = await socialSuiteAPI.scan();
        if (cancelled) return;
        setNearby(scan.nearby);
        if (scan.nearby?.nearby) {
          setStatus('Someone matching your type is within 50m.');
          if (!lastAlert.current) {
            lastAlert.current = true;
            void notifyNearby();
          }
        } else {
          lastAlert.current = false;
          setStatus('Scanning a fuzzy 50m zone. Exact pins stay hidden.');
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not scan nearby.');
      }
    };
    void tick();
    const id = window.setInterval(() => void tick(), 15000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [profile.optedIn, profile.ghostMode, demo]);

  const simulateNearby = async () => {
    setError('');
    const scan = await socialSuiteAPI.simulateNearby();
    setProfile(await socialSuiteAPI.getRadar());
    setNearby(scan.nearby);
    setStatus('Someone matching your type is within 50m.');
    lastAlert.current = true;
    void notifyNearby();
  };

  const save = async (patch: Partial<RadarPublicProfile>) => {
    setError('');
    const next = await socialSuiteAPI.saveRadar(patch);
    setProfile(next);
  };

  const arrowRotate = useMemo(() => {
    if (!nearby) return 0;
    return nearby.bearingDeg - heading;
  }, [nearby, heading]);

  return (
    <SocialSuiteShell title="Type Radar">
      <section className="social-suite-card">
        <p>Opt in to find mutual type matches within 50 meters. Radar starts off. Ghost Mode pauses discovery anytime. Exact GPS is never shown.</p>
        <div className="social-suite-row">
          <button type="button" className={profile.optedIn ? 'is-active' : 'ghost'} onClick={() => void save({ optedIn: !profile.optedIn })}>
            {profile.optedIn ? 'Radar on' : 'Opt in to Radar'}
          </button>
          <button
            type="button"
            className={profile.ghostMode ? 'is-active' : 'ghost'}
            disabled={!profile.optedIn}
            onClick={() => void save({ ghostMode: !profile.ghostMode })}
          >
            {profile.ghostMode ? 'Ghost Mode on' : 'Ghost Mode'}
          </button>
        </div>
        <p className="social-suite-muted">{status}</p>
        {demo ? (
          <button type="button" onClick={() => void simulateNearby()}>
            Simulate Nearby Match (within 50m)
          </button>
        ) : null}
        {error ? <p>{error}</p> : null}
      </section>

      <section className="social-suite-card">
        <h2>Your attributes</h2>
        <label>
          I am
          <select value={profile.gender} onChange={(e) => setProfile({ ...profile, gender: e.target.value as RadarPublicProfile['gender'] })}>
            <option value="">Select</option>
            <option value="male">Man</option>
            <option value="female">Woman</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label>
          Height (cm)
          <input type="number" value={profile.heightCm ?? ''} onChange={(e) => setProfile({ ...profile, heightCm: e.target.value ? Number(e.target.value) : null })} />
        </label>
        <label>
          Hair color
          <select value={profile.hairColor} onChange={(e) => setProfile({ ...profile, hairColor: e.target.value })}>
            <option value="">Select</option>
            {HAIR.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label>
          Build
          <select value={profile.bodyType} onChange={(e) => setProfile({ ...profile, bodyType: e.target.value })}>
            <option value="">Select</option>
            {BUILD.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
      </section>

      <section className="social-suite-card">
        <h2>Looking for</h2>
        <label>
          Gender
          <select value={profile.lookingForGender} onChange={(e) => setProfile({ ...profile, lookingForGender: e.target.value as RadarPublicProfile['lookingForGender'] })}>
            <option value="anyone">Anyone</option>
            <option value="male">Men</option>
            <option value="female">Women</option>
          </select>
        </label>
        <label>
          Min height (cm)
          <input type="number" value={profile.lookingHeightMin ?? ''} onChange={(e) => setProfile({ ...profile, lookingHeightMin: e.target.value ? Number(e.target.value) : null })} />
        </label>
        <label>
          Max height (cm)
          <input type="number" value={profile.lookingHeightMax ?? ''} onChange={(e) => setProfile({ ...profile, lookingHeightMax: e.target.value ? Number(e.target.value) : null })} />
        </label>
        <p>Hair colors</p>
        <div className="social-suite-row">
          {HAIR.map((item) => (
            <button key={item} type="button" className={profile.lookingHairColors.includes(item) ? 'is-active' : 'ghost'} onClick={() => setProfile({ ...profile, lookingHairColors: toggleValue(profile.lookingHairColors, item) })}>
              {item}
            </button>
          ))}
        </div>
        <p>Builds</p>
        <div className="social-suite-row">
          {BUILD.map((item) => (
            <button key={item} type="button" className={profile.lookingBodyTypes.includes(item) ? 'is-active' : 'ghost'} onClick={() => setProfile({ ...profile, lookingBodyTypes: toggleValue(profile.lookingBodyTypes, item) })}>
              {item}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => void save(profile)}>Save preferences</button>
      </section>

      {nearby ? (
        <section className="social-suite-card">
          <h2>Look this way</h2>
          <p>{nearby.hint} Direction is a general {nearby.compass} zone, not a pin.</p>
          <div className="radar-compass" aria-label={`Match zone toward ${nearby.compass}`}>
            <div className="radar-arrow" style={{ transform: `translateX(-50%) rotate(${arrowRotate}deg)` }} />
            <div className="radar-compass-label">{nearby.compass}</div>
          </div>
        </section>
      ) : null}
    </SocialSuiteShell>
  );
}
