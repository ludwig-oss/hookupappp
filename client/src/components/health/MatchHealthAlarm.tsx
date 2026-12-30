import { useEffect, useRef, useState } from 'react';
import { matchHealthAPI, type MatchHealthSnapshot } from '../../api/matchHealth';
import { askNotifyPermission, vibratePhone } from '../../lib/deviceNotify';
import './MatchHealth.css';

function playAlarmTone() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 740;
    gain.gain.value = 0.0001;
    osc.connect(gain);
    gain.connect(ctx.destination);
    const t = ctx.currentTime;
    gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    osc.start(t);
    osc.stop(t + 0.58);
    osc.onended = () => {
      void ctx.close().catch(() => {});
    };
  } catch {
    /* ignore */
  }
}

export default function MatchHealthAlarm({
  onOpenShortcut,
}: {
  onOpenShortcut: (id: 'voicespeed' | 'dailyreels') => void;
}) {
  const [health, setHealth] = useState<MatchHealthSnapshot | null>(null);
  const ringing = useRef(false);

  const load = () => {
    matchHealthAPI.get().then(setHealth).catch(() => undefined);
  };

  useEffect(() => {
    askNotifyPermission();
    load();
    const id = window.setInterval(load, 20000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!health?.alarmActive) {
      ringing.current = false;
      return;
    }
    if (!health.alarmDue) {
      ringing.current = false;
      return;
    }
    if (ringing.current) return;
    ringing.current = true;
    void matchHealthAPI.ack().catch(() => undefined);
    if (health.soundEnabled) playAlarmTone();
    if (health.vibrateEnabled) vibratePhone([400, 120, 400, 120, 400, 120, 600]);
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification(health.zone === 'critical' ? 'Dating Health critical' : 'Dating Health is low', {
          body: 'Turn off or snooze this alarm, then refill your Match Health Bar.',
          tag: 'match-health-alarm',
          renotify: true,
          silent: !health.soundEnabled,
        } as NotificationOptions);
      }
    } catch {
      /* ignore */
    }
  }, [health]);

  if (!health?.alarmActive) return null;

  const snooze = async () => {
    setHealth(await matchHealthAPI.snooze(30));
  };
  const turnOff = async () => {
    setHealth(await matchHealthAPI.off());
  };

  return (
    <div className="match-health-alarm" role="alertdialog" aria-label="Match Health alarm">
      <div className="match-health-alarm-card">
        <h2>{health.zone === 'critical' ? 'Dating Health critical' : 'Dating Health is low'}</h2>
        <p>
          Your Match Health Bar is at {health.percent}%. This alarm keeps reminding you until you tap Turn Off or Snooze.
        </p>
        <div className="match-health-actions">
          <button type="button" onClick={() => onOpenShortcut('voicespeed')}>Voice Speed Date</button>
          <button type="button" onClick={() => onOpenShortcut('dailyreels')}>Daily Reels</button>
          <button type="button" className="ghost" onClick={() => void snooze()}>Snooze</button>
          <button type="button" className="ghost" onClick={() => void turnOff()}>Turn Off</button>
        </div>
      </div>
    </div>
  );
}
