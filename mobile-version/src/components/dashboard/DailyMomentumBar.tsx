import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import axios from 'axios';
import { API_BASE } from '../../api/config';
import { colors } from '../../ui/theme';

type MomentumStatus = {
  percent: number;
  connectionStreak: number;
  picks: boolean;
  opener: boolean;
  reply: boolean;
  scene: boolean;
  streakFreezeUntil: string | null;
};

export function DailyMomentumBar({
  compact = false,
  onOpen,
}: {
  compact?: boolean;
  onOpen?: () => void;
}) {
  const [status, setStatus] = useState<MomentumStatus | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    axios.get(`${API_BASE}/api/hub/momentum`).then((res) => setStatus(res.data as MomentumStatus)).catch(() => setStatus(null));
  };

  useEffect(() => {
    load();
    const id = setInterval(load, 45000);
    return () => clearInterval(id);
  }, []);

  if (!status) return null;
  const frozen = status.streakFreezeUntil && new Date(status.streakFreezeUntil).getTime() > Date.now();

  if (compact) {
    return (
      <Pressable onPress={onOpen} style={styles.compact}>
        <Text style={styles.compactText}>{status.percent}%</Text>
        <Text style={styles.streak}>{status.connectionStreak}d</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Daily Connection {status.percent}%</Text>
      <Text style={styles.meta}>{status.connectionStreak}-day streak</Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.max(0, Math.min(100, status.percent))}%` }]} />
      </View>
      <Text style={styles.meta}>
        Picks {status.picks ? 'done' : '+25%'} · Reply {status.reply ? 'done' : '+25%'}
      </Text>
      <Pressable
        disabled={busy || Boolean(frozen)}
        onPress={() => {
          setBusy(true);
          axios.post(`${API_BASE}/api/hub/momentum/freeze`, {}).then(load).finally(() => setBusy(false));
        }}
        style={styles.freeze}
      >
        <Text style={styles.freezeText}>{frozen ? 'Weekend Pause on' : 'Weekend Pause'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 8, minWidth: 132, maxWidth: 168 },
  title: { color: colors.text, fontWeight: '700', fontSize: 12 },
  meta: { color: colors.muted, fontSize: 11, marginTop: 4 },
  track: { height: 6, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)', marginTop: 6, overflow: 'hidden' },
  fill: { height: 6, backgroundColor: colors.pink },
  freeze: { marginTop: 6, borderWidth: 1, borderColor: colors.pink, borderRadius: 999, paddingVertical: 4, paddingHorizontal: 8 },
  freezeText: { color: colors.text, fontSize: 11, fontWeight: '600' },
  compact: { borderWidth: 1, borderColor: colors.pink, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4, flexDirection: 'row', gap: 6 },
  compactText: { color: colors.text, fontSize: 11, fontWeight: '700' },
  streak: { color: colors.pink, fontSize: 11, fontWeight: '700' },
});
