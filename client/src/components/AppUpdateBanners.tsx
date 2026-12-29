import { useState } from 'react';
import { useAppConfig } from '../hooks/useFeatureFlag';

export default function AppUpdateBanners() {
  const config = useAppConfig();
  const [hideNews, setHideNews] = useState(false);
  if (!config) return null;
  return (
    <>
      {config.updateRequired && (
        <div style={{ margin: '8px 12px', padding: 12, borderRadius: 12, background: 'rgba(251,191,36,0.18)', color: '#fff' }}>
          Please refresh to keep using the latest version of the app.
        </div>
      )}
      {!config.updateRequired && config.updateAvailable && (
        <div style={{ margin: '8px 12px', padding: 12, borderRadius: 12, background: 'rgba(255,255,255,0.08)', color: '#fff' }}>
          A newer version is ready. Refresh when it suits you.
        </div>
      )}
      {config.whatsNewBanner.active && !hideNews && (
        <div style={{ margin: '8px 12px', padding: 12, borderRadius: 12, background: 'rgba(255,143,171,0.16)', color: '#fff' }}>
          <strong>{config.whatsNewBanner.title || 'New Update: You asked, we built it!'}</strong>
          {config.whatsNewBanner.description && <p style={{ margin: '6px 0 10px' }}>{config.whatsNewBanner.description}</p>}
          <button type="button" onClick={() => setHideNews(true)}>Got it</button>
        </div>
      )}
    </>
  );
}
