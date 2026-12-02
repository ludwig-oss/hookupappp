import { useEffect, useState } from 'react';
import axios from 'axios';
import FashionDesk from '../components/fashion/FashionDesk';
import type { AiGuideCharacter } from '../api/aiGuides';
import { persistAuth } from '../lib/authStorage';
import { clearLoggedOutFlag } from '../lib/endSession';

/** Opens Elena’s outfit desk the same way the hair desk opens, so the body models can be viewed. */
const ELENA: AiGuideCharacter = {
  id: 'elena',
  name: 'Elena Volkov',
  specialty: 'Style, face & first impression',
  tagline: 'Look like you already belong.',
  personality: 'Crisp and visual. She reads skin and bone, then clothes and hair.',
  thinking: 'Three photos, then fit, hair, one signature. Not a shopping list.',
  portrait: '/ai-guides/elena.png',
  voice: { hint: 'female', pitch: 0.98, rate: 0.96 },
  ratings: { directness: 7, warmth: 5, datingIq: 6, texting: 4, style: 10, boundaries: 6, healing: 3, attraction: 8 },
  expertise: ['fashion', 'appearances', 'skin', 'hair', 'first dates', 'presence'],
  categoryIds: ['style-fashion', 'first-date'],
  lens: 'feminine',
  desk: 'fashion',
  charStyle: {
    actionCue: '*Studies your silhouette like a fitting room mirror.*',
    catchphrases: ['Look like you belong', 'One signature', 'Fit first'],
    mindset: 'Visual presence. Clothes and face as confidence, not a costume.',
  },
};

export default function FashionDemo() {
  const [ready, setReady] = useState(false);
  const [who, setWho] = useState('Demo user');

  useEffect(() => {
    let cancel = false;
    const local = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!local) {
      setReady(true);
      return;
    }
    clearLoggedOutFlag();
    axios
      .post('/api/auth/dev-demo')
      .then((res) => {
        if (cancel) return;
        const user = res.data?.user;
        const token = res.data?.token;
        if (user && token) {
          persistAuth(user, token, false);
          axios.defaults.headers.common.Authorization = `Bearer ${token}`;
          setWho(user.name || user.username || 'Demo user');
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancel) setReady(true);
      });
    return () => {
      cancel = true;
    };
  }, []);

  if (!ready) {
    return (
      <div style={{ minHeight: '100vh', background: '#0c0c10', color: '#fff', padding: 24 }}>
        Opening the outfit desk as the demo user...
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: '#0c0c10', color: '#fff' }}>
      <p style={{ margin: 0, padding: '10px 16px', color: '#c4a574', fontSize: 13 }}>Demo user · {who}</p>
      <FashionDesk guide={ELENA} onClose={() => { window.location.assign('/'); }} onSpeaking={() => undefined} />
    </div>
  );
}
