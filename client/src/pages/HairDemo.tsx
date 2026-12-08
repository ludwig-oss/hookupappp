import { useEffect, useState } from 'react';
import axios from 'axios';
import AppearanceDesk from '../components/appearance/AppearanceDesk';
import { aiGuidesAPI, type AiGuideCharacter } from '../api/aiGuides';
import { persistAuth } from '../lib/authStorage';
import { clearLoggedOutFlag } from '../lib/endSession';

/** Local-only preview of the hair desk. Signs in the demo account so the catalog can load. */
export default function HairDemo() {
  const [guide, setGuide] = useState<AiGuideCharacter | null>(null);
  const [crew, setCrew] = useState<AiGuideCharacter[]>([]);
  const [who, setWho] = useState('Demo user');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancel = false;
    const local = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!local) {
      setError('The hair preview only runs on this computer.');
      return;
    }
    clearLoggedOutFlag();
    axios
      .post('/api/auth/dev-demo')
      .then(async (res) => {
        if (cancel) return;
        const user = res.data?.user;
        const token = res.data?.token;
        if (!user || !token) throw new Error('demo');
        persistAuth(user, token, false);
        axios.defaults.headers.common.Authorization = `Bearer ${token}`;
        setWho(user.name || user.username || 'Demo user');
        const listed = await aiGuidesAPI.list();
        const hair = (listed.guides || []).filter((g) => g.servesAll || g.desk === 'hair' || g.id === 'elena');
        if (!hair.length) throw new Error('catalog');
        setCrew(hair);
        setGuide(hair.find((g) => g.id === 'kayra-theodore') || hair[0]);
      })
      .catch(() => {
        if (!cancel) setError('The hair desk could not open. The local API needs to be running.');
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
        Opening the hair desk as the demo user...
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: '#0c0c10', color: '#fff' }}>
      <p style={{ margin: 0, padding: '10px 16px', color: '#c4a574', fontSize: 13 }}>Demo user · {who}</p>
      <AppearanceDesk
        guide={guide}
        hairStylists={crew}
        onPickStylist={setGuide}
        initialTab="hair"
        onClose={() => {
          window.location.assign('/dashboard');
        }}
        onSpeaking={() => undefined}
      />
    </div>
  );
}
