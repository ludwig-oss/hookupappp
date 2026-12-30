import { useEffect, useState } from 'react';

const SEEN_KEY = 'aswp.scout.tutorial.v1';

export function ScoutTutorial() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      setOpen(localStorage.getItem(SEEN_KEY) !== '1');
    } catch {
      setOpen(true);
    }
  }, []);

  if (!open) return null;

  const close = () => {
    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {
      /* ignore */
    }
    setOpen(false);
  };

  return (
    <div className="scout-pop" role="dialog" aria-labelledby="scout-pop-title">
      <div className="scout-pop-card">
        <h3 id="scout-pop-title">How Scout works</h3>
        <p>Search a profession, then a city or country. The list is people who do that work there.</p>
        <p>The line under a name is the best quality they wrote for that job. Years are work experience, not age. Scout is 18 and over.</p>
        <p>Open a name. Just Talk is a chat. Building is a contract, then a short live check, then a partnership you can plan.</p>
        <button type="button" onClick={close}>Close</button>
      </div>
    </div>
  );
}
