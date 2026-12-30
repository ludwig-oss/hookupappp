import StudioHost from '../studio/StudioHost';
import { getAuthToken } from '../lib/authStorage';

/** Outfit desk preview. Uses the signed-in account. */
export default function FashionDemo() {
  if (!getAuthToken()) {
    return (
      <div style={{ minHeight: '100vh', background: '#0c0c10', color: '#fff', padding: 24 }}>
        Sign in to open the outfit desk.
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: '#0c0c10', color: '#fff' }}>
      <StudioHost onClose={() => { window.location.assign('/'); }} />
    </div>
  );
}
