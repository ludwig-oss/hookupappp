import { useEffect, useState } from 'react';
import type { DemoProfile } from './demoCatalog';
import { demoPassProfile, demoProfiles, subscribeDemo } from './demoMode';
import { useDemoMode } from './useDemoMode';

export default function DemoProfileDeck() {
  const on = useDemoMode();
  const [rows, setRows] = useState<DemoProfile[]>(demoProfiles());

  useEffect(() => subscribeDemo(() => setRows(demoProfiles())), []);

  if (!on) return null;

  return (
    <section className="social-suite-card">
      <h2>Demo profiles</h2>
      <p>Reject a sandbox profile to open the See Potential modal. These people exist only in this session.</p>
      {rows.map((person) => (
        <article key={person.id} className="demo-profile">
          <div>
            <strong>{person.name}</strong>
            <p className="social-suite-muted">
              {person.gender === 'female' ? 'Woman' : 'Man'} · {person.heightCm} cm · {person.hairColor} hair · {person.bodyType} · looking for {person.lookingForGender}
            </p>
            <p>{person.bio}</p>
          </div>
          <button
            type="button"
            className="ghost"
            data-potential-pass={person.id}
            onClick={() => demoPassProfile(person.id)}
          >
            Pass
          </button>
        </article>
      ))}
    </section>
  );
}
