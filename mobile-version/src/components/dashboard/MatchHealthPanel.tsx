import { useEffect, useState } from 'react';
import { Text, Vibration, View } from 'react-native';
import { matchHealthAPI, type MatchHealthSnapshot } from '../../api/matchHealth';
import { Hint, NeonButton, Notice, PanelTitle, StageFrame, shell } from './chrome';

export function MatchHealthBar({ onOpen }: { onOpen: () => void }) {
  const [health, setHealth] = useState<MatchHealthSnapshot | null>(null);

  useEffect(() => {
    const load = () => {
      matchHealthAPI.get().then(setHealth).catch(() => setHealth(null));
    };
    load();
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, []);

  if (!health) return null;
  return (
    <View style={{ marginBottom: 10, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: shell.line }}>
      <Text style={{ color: shell.white, fontWeight: '700' }}>{`Dating Health Bar  ${health.percent}%`}</Text>
      <View style={{ height: 8, marginTop: 8, borderRadius: 999, backgroundColor: '#2a2a2a', overflow: 'hidden' }}>
        <View style={{ width: `${health.percent}%`, height: 8, backgroundColor: health.percent <= 20 ? '#ef4444' : health.percent <= 40 ? '#f59e0b' : '#ff6b9d' }} />
      </View>
      <Hint>{health.refillHint}</Hint>
      <NeonButton label="Open Match Health" tone="ghost" onPress={onOpen} />
    </View>
  );
}

export function MatchHealthPanel({ onOpenShortcut }: { onOpenShortcut: (id: 'voicespeed' | 'dailyreels') => void }) {
  const [health, setHealth] = useState<MatchHealthSnapshot | null>(null);
  const [error, setError] = useState('');

  const load = () => {
    matchHealthAPI.get().then((next) => {
      setHealth(next);
      setError('');
    }).catch(() => setError('Could not load Match Health.'));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <StageFrame>
      <PanelTitle icon="💗">Match Health Bar</PanelTitle>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Hint>{`Dating Health drops after ${health?.graceHours || 24} hours without a match, chat, or date.`}</Hint>
      <Text style={{ color: shell.white, marginTop: 8, fontWeight: '700' }}>{`${health?.percent ?? 0}% · ${health?.zone || 'full'}`}</Text>
      <Hint>{`Idle for ${health?.idleHours ?? 0} hours.`}</Hint>
      {health?.alarmOff ? <Notice>Alarm is off until your Dating Health refills.</Notice> : null}
      <NeonButton
        label={`Sound ${health?.soundEnabled === false ? 'off' : 'on'}`}
        tone="ghost"
        onPress={() => void matchHealthAPI.prefs({ soundEnabled: !(health?.soundEnabled !== false) }).then(setHealth)}
      />
      <NeonButton
        label={`Vibration ${health?.vibrateEnabled === false ? 'off' : 'on'}`}
        tone="ghost"
        onPress={() => {
          const next = !(health?.vibrateEnabled !== false);
          if (next) Vibration.vibrate([0, 400, 120, 400]);
          void matchHealthAPI.prefs({ vibrateEnabled: next }).then(setHealth);
        }}
      />
      <NeonButton label="Snooze 30 min" tone="ghost" onPress={() => void matchHealthAPI.snooze(30).then(setHealth)} />
      <NeonButton label="Turn Off" tone="ghost" onPress={() => void matchHealthAPI.off().then(setHealth)} />
      <NeonButton label="Blind Voice Speed Date" onPress={() => onOpenShortcut('voicespeed')} />
      <NeonButton label="Daily Activity Reels" onPress={() => onOpenShortcut('dailyreels')} />
    </StageFrame>
  );
}

export function MatchHealthAlarm({ onOpenShortcut }: { onOpenShortcut: (id: 'voicespeed' | 'dailyreels') => void }) {
  const [health, setHealth] = useState<MatchHealthSnapshot | null>(null);

  useEffect(() => {
    const load = () => {
      matchHealthAPI.get().then(setHealth).catch(() => undefined);
    };
    load();
    const id = setInterval(load, 20000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!health?.alarmDue) return;
    void matchHealthAPI.ack().catch(() => undefined);
    if (health.vibrateEnabled) Vibration.vibrate([0, 400, 120, 400, 120, 600]);
  }, [health?.alarmDue, health?.vibrateEnabled]);

  if (!health?.alarmActive) return null;
  return (
    <View style={{ margin: 12, padding: 14, borderRadius: 16, backgroundColor: '#1a0d16', borderWidth: 1, borderColor: '#ff4d8d' }}>
      <Text style={{ color: shell.white, fontWeight: '700' }}>
        {health.zone === 'critical' ? 'Dating Health critical' : 'Dating Health is low'}
      </Text>
      <Hint>{`Match Health is at ${health.percent}%. This alarm keeps reminding you until you tap Turn Off or Snooze.`}</Hint>
      <NeonButton label="Voice Speed Date" onPress={() => onOpenShortcut('voicespeed')} />
      <NeonButton label="Daily Reels" onPress={() => onOpenShortcut('dailyreels')} />
      <NeonButton label="Snooze" tone="ghost" onPress={() => void matchHealthAPI.snooze(30).then(setHealth)} />
      <NeonButton label="Turn Off" tone="ghost" onPress={() => void matchHealthAPI.off().then(setHealth)} />
    </View>
  );
}
