import { disableDemoMode, enableDemoMode, resetDemoMode } from './demoMode';
import { useDemoMode } from './useDemoMode';

export default function DemoBanner() {
  const on = useDemoMode();
  return (
    <div className="demo-banner" role="status">
      <strong>🧪 Demo Mode {on ? 'ON' : 'OFF'}</strong>
      <span>{on ? 'Session-only sandbox. Nothing is written to the real database.' : 'Turn on to test Social Suite with in-memory profiles.'}</span>
      <div className="social-suite-row">
        {on ? (
          <>
            <button type="button" className="ghost" onClick={() => resetDemoMode()}>Reset Demo</button>
            <button type="button" onClick={() => disableDemoMode()}>Turn Off & Wipe</button>
          </>
        ) : (
          <button type="button" onClick={() => enableDemoMode()}>Turn On Demo Mode</button>
        )}
      </div>
    </div>
  );
}
