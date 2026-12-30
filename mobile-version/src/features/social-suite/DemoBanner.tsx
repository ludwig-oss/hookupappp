import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../ui/theme';
import { disableDemoMode, enableDemoMode, resetDemoMode } from './demoMode';
import { useDemoMode } from './useDemoMode';

export function DemoBanner() {
  const on = useDemoMode();
  return (
    <View style={styles.banner}>
      <Text style={styles.title}>🧪 Demo Mode {on ? 'ON' : 'OFF'}</Text>
      <Text style={styles.copy}>
        {on ? 'Session-only sandbox. Nothing is written to the real database.' : 'Turn on to test Social Suite with in-memory profiles.'}
      </Text>
      <View style={styles.row}>
        {on ? (
          <>
            <Pressable style={styles.chip} onPress={() => resetDemoMode()}>
              <Text style={styles.chipText}>Reset Demo</Text>
            </Pressable>
            <Pressable style={styles.chipOn} onPress={() => disableDemoMode()}>
              <Text style={styles.chipText}>Turn Off & Wipe</Text>
            </Pressable>
          </>
        ) : (
          <Pressable style={styles.chipOn} onPress={() => enableDemoMode()}>
            <Text style={styles.chipText}>Turn On Demo Mode</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { borderWidth: 1, borderColor: colors.pink, borderRadius: 12, padding: 10, marginBottom: 12 },
  title: { color: colors.text, fontWeight: '700', marginBottom: 4 },
  copy: { color: colors.muted, marginBottom: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 8 },
  chipOn: { backgroundColor: colors.pink, borderColor: colors.pink, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 8 },
  chipText: { color: colors.text, fontWeight: '600' },
});
