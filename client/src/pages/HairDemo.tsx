import { useEffect, useState } from 'react';
import StudioHost from '../studio/StudioHost';
import { aiGuidesAPI, type AiGuideCharacter } from '../api/aiGuides';
import { getAuthToken } from '../lib/authStorage';

/** Hair desk preview. Uses the signed-in account and live guide catalog. */
export default function HairDemo() {
  const [guide, setGuide] = useState<AiGuideCharacter | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancel = false;
    if (!getAuthToken()) {
      setError('Sign in to open the hair desk.');
      return;
    }
    aiGuidesAPI.list()
      .then((listed) => {
        if (cancel) return;
        const hair = (listed.guides || []).filter((g) => g.servesAll || g.desk === 'hair' || g.id === 'elena');
        if (!hair.length) throw new Error('catalog');
        setGuide(hair.find((g) => g.id === 'kayra-theodore') || hair[0]);
      })
      .catch(() => {
        if (!cancel) setError('The hair desk could not open.');
      });
    return () => {
      cancel = true;
    };
  }, []);

  if (error) {
    return (
      <div style={{ minHeight: '100vh', background: '#0c0c10', color: '#fff', padding: 24 }}>
        {error}
      </div>
    );
  }

  if (!guide) {
    return (
      <div style={{ minHeight: '100vh', background: '#0c0c10', color: '#fff', padding: 24 }}>
        Opening the hair desk...
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: '#0c0c10', color: '#fff' }}>
      <StudioHost
        onClose={() => {
          window.location.assign('/dashboard');
        }}
      />
    </div>
  );
}
