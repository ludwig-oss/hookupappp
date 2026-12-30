import { useMemo, useState } from 'react';
import { socialSuiteAPI } from './api';

const APPEARANCE = ['Wardrobe refresh', 'New hairstyle', 'Grooming'];
const LIFESTYLE = ['Fitness routine', 'Trying new hobbies', 'Trying new social spots'];

export default function PotentialMatchModal({
  userId,
  onPass,
  onClose,
}: {
  userId: string;
  onPass: () => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState<'ask' | 'edit'>('ask');
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const toggle = (item: string) => {
    setPicked((current) => (current.includes(item) ? current.filter((row) => row !== item) : [...current, item]));
  };

  const send = async () => {
    setBusy(true);
    setError('');
    try {
      await socialSuiteAPI.createGlowup(userId, picked);
      setSent(true);
    } catch {
      setError('Could not send the glow-up invite.');
    } finally {
      setBusy(false);
    }
  };

  const groups = useMemo(() => [
    { title: 'Appearance & Style', items: APPEARANCE },
    { title: 'Lifestyle & Activities', items: LIFESTYLE },
  ], []);

  return (
    <div className="potential-sheet-backdrop" role="presentation">
      <div className="potential-sheet" role="dialog" aria-label="See potential">
        {step === 'ask' ? (
          <>
            <h2>Wait—do you see potential in them if they changed a few things?</h2>
            <div className="social-suite-row">
              <button type="button" className="ghost" onClick={onPass}>No, Pass</button>
              <button type="button" onClick={() => setStep('edit')}>Yes, I See Potential</button>
            </div>
          </>
        ) : sent ? (
          <>
            <h2>Glow-up invite sent</h2>
            <p>They will get a note that someone sees potential in them for a Glow-Up Date.</p>
            <button type="button" onClick={onClose}>Close</button>
          </>
        ) : (
          <>
            <h2>Constructive change ideas</h2>
            <p>Pick positive suggestions. They can accept and send ideas back.</p>
            {groups.map((group) => (
              <div key={group.title}>
                <p>{group.title}</p>
                <div className="social-suite-row">
                  {group.items.map((item) => (
                    <button key={item} type="button" className={picked.includes(item) ? 'is-active' : 'ghost'} onClick={() => toggle(item)}>
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {error ? <p>{error}</p> : null}
            <div className="social-suite-row">
              <button type="button" className="ghost" onClick={onPass}>No, Pass</button>
              <button type="button" disabled={busy || picked.length === 0} onClick={() => void send()}>
                {busy ? 'Sending…' : 'Send Glow-Up Invite'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
