import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { socialSuiteAPI } from './api';
import PotentialMatchModal from './PotentialMatchModal';
import { subscribeDemo } from './demoMode';
import type { GlowupPublic } from './types';
import './socialSuite.css';

export default function PotentialMatchHost() {
  const [targetId, setTargetId] = useState<string | null>(null);
  const [incoming, setIncoming] = useState<GlowupPublic | null>(null);
  const pendingButton = useRef<HTMLButtonElement | null>(null);
  const bypass = useRef(false);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (bypass.current) return;
      const button = (event.target as HTMLElement | null)?.closest('button[data-potential-pass]') as HTMLButtonElement | null;
      if (!button) return;
      const userId = button.getAttribute('data-potential-pass');
      if (!userId || userId.startsWith('demo-')) return;
      event.preventDefault();
      event.stopPropagation();
      pendingButton.current = button;
      setTargetId(userId);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  useEffect(() => {
    const load = () => {
      socialSuiteAPI.listGlowup()
        .then((rows) => setIncoming(rows.find((row) => row.role === 'to' && row.status === 'pending') || null))
        .catch(() => undefined);
    };
    load();
    const id = window.setInterval(load, 20000);
    const stop = subscribeDemo(load);
    return () => {
      window.clearInterval(id);
      stop();
    };
  }, []);

  const finishPass = () => {
    const button = pendingButton.current;
    setTargetId(null);
    pendingButton.current = null;
    if (!button) return;
    bypass.current = true;
    button.click();
    bypass.current = false;
  };

  return (
    <>
      {incoming ? (
        <div className="glowup-banner">
          <span>Someone sees potential in you for a Glow-Up Date!</span>
          <Link to="/glow-up">Open</Link>
        </div>
      ) : null}
      {targetId ? (
        <PotentialMatchModal
          userId={targetId}
          onPass={finishPass}
          onClose={() => {
            setTargetId(null);
            pendingButton.current = null;
          }}
        />
      ) : null}
    </>
  );
}
