import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, Vibration, View } from 'react-native';
import * as Location from 'expo-location';
import { colors } from '../../ui/theme';
import { socialSuiteAPI } from './api';
import { DemoBanner } from './DemoBanner';
import { subscribeDemo } from './demoMode';
import { useDemoMode } from './useDemoMode';
import type { RadarNearbyHit, RadarPublicProfile } from './types';

const HAIR = ['black', 'brown', 'blonde', 'red', 'gray', 'other'];
const BUILD = ['slim', 'athletic', 'average', 'curvy', 'muscular', 'plus'];

const emptyProfile: RadarPublicProfile = {
  optedIn: false,
  ghostMode: false,
  gender: '',
  lookingForGender: 'anyone',
  heightCm: null,
  hairColor: '',
  bodyType: '',
  lookingHeightMin: null,
  lookingHeightMax: null,
  lookingHairColors: [],
  lookingBodyTypes: [],
  locationFresh: false,
};

function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active ? styles.chipOn : null]}>
      <Text style={styles.chipText}>{label}</Text>
    </Pressable>
  );
}

export function RadarScreen() {
  const demo = useDemoMode();
  const [profile, setProfile] = useState<RadarPublicProfile>(emptyProfile);
  const [nearby, setNearby] = useState<RadarNearbyHit | null>(null);
  const [status, setStatus] = useState('Radar is off until you opt in.');
  const [error, setError] = useState('');
  const alerted = useRef(false);

  useEffect(() => {
    const load = () => socialSuiteAPI.getRadar().then(setProfile).catch(() => setError('Could not load Type Radar.'));
    void load();
    return subscribeDemo(() => {
      alerted.current = false;
      setNearby(null);
      void load();
    });
  }, []);

  useEffect(() => {
    if (!profile.optedIn || profile.ghostMode) {
      setNearby(null);
      return;
    }
    let cancelled = false;
    const tick = async () => {
      try {
        if (!demo) {
          const permission = await Location.requestForegroundPermissionsAsync();
          if (permission.status !== 'granted') throw new Error('Location permission is needed for the 50m radar.');
          const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          await socialSuiteAPI.pingLocation(position.coords.latitude, position.coords.longitude);
        } else {
          await socialSuiteAPI.pingLocation(0, 0);
        }
        const scan = await socialSuiteAPI.scan();
        if (cancelled) return;
        setNearby(scan.nearby);
        if (scan.nearby?.nearby) {
          setStatus('Someone matching your type is within 50m.');
          if (!alerted.current) {
            alerted.current = true;
            Vibration.vibrate([180, 80, 180]);
          }
        } else {
          alerted.current = false;
          setStatus('Scanning a fuzzy 50m zone. Exact pins stay hidden.');
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not scan nearby.');
      }
    };
    void tick();
    const id = setInterval(() => void tick(), 15000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [profile.optedIn, profile.ghostMode, demo]);

  const simulateNearby = async () => {
    setError('');
    const scan = await socialSuiteAPI.simulateNearby();
    setProfile(await socialSuiteAPI.getRadar());
    setNearby(scan.nearby);
    setStatus('Someone matching your type is within 50m.');
    alerted.current = true;
    Vibration.vibrate([180, 80, 180]);
  };

  const save = async (patch: Partial<RadarPublicProfile>) => {
    setError('');
    setProfile(await socialSuiteAPI.saveRadar(patch));
  };

  const toggle = (key: 'lookingHairColors' | 'lookingBodyTypes', value: string) => {
    const list = profile[key];
    setProfile({
      ...profile,
      [key]: list.includes(value) ? list.filter((item) => item !== value) : [...list, value],
    });
  };

  return (
    <View>
      <DemoBanner />
      <Text style={styles.copy}>Opt in to find mutual type matches within 50 meters. Radar starts off. Ghost Mode pauses discovery. Exact GPS is never shown.</Text>
      <View style={styles.row}>
        <Chip label={profile.optedIn ? 'Radar on' : 'Opt in to Radar'} active={profile.optedIn} onPress={() => void save({ optedIn: !profile.optedIn })} />
        <Chip label={profile.ghostMode ? 'Ghost Mode on' : 'Ghost Mode'} active={profile.ghostMode} onPress={() => profile.optedIn && void save({ ghostMode: !profile.ghostMode })} />
      </View>
      <Text style={styles.muted}>{status}</Text>
      {demo ? <Chip label="Simulate Nearby Match (within 50m)" active onPress={() => void simulateNearby()} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Text style={styles.heading}>Your attributes</Text>
      <View style={styles.row}>
        {(['male', 'female', 'other'] as const).map((item) => (
          <Chip key={item} label={item} active={profile.gender === item} onPress={() => setProfile({ ...profile, gender: item })} />
        ))}
      </View>
      <TextInput
        style={styles.input}
        keyboardType="numeric"
        placeholder="Height cm"
        placeholderTextColor={colors.muted}
        value={profile.heightCm != null ? String(profile.heightCm) : ''}
        onChangeText={(value) => setProfile({ ...profile, heightCm: value ? Number(value) : null })}
      />
      <View style={styles.row}>
        {HAIR.map((item) => (
          <Chip key={item} label={item} active={profile.hairColor === item} onPress={() => setProfile({ ...profile, hairColor: item })} />
        ))}
      </View>
      <View style={styles.row}>
        {BUILD.map((item) => (
          <Chip key={item} label={item} active={profile.bodyType === item} onPress={() => setProfile({ ...profile, bodyType: item })} />
        ))}
      </View>

      <Text style={styles.heading}>Looking for</Text>
      <View style={styles.row}>
        {(['anyone', 'male', 'female'] as const).map((item) => (
          <Chip key={item} label={item} active={profile.lookingForGender === item} onPress={() => setProfile({ ...profile, lookingForGender: item })} />
        ))}
      </View>
      <TextInput
        style={styles.input}
        keyboardType="numeric"
        placeholder="Min height cm"
        placeholderTextColor={colors.muted}
        value={profile.lookingHeightMin != null ? String(profile.lookingHeightMin) : ''}
        onChangeText={(value) => setProfile({ ...profile, lookingHeightMin: value ? Number(value) : null })}
      />
      <TextInput
        style={styles.input}
        keyboardType="numeric"
        placeholder="Max height cm"
        placeholderTextColor={colors.muted}
        value={profile.lookingHeightMax != null ? String(profile.lookingHeightMax) : ''}
        onChangeText={(value) => setProfile({ ...profile, lookingHeightMax: value ? Number(value) : null })}
      />
      <View style={styles.row}>
        {HAIR.map((item) => (
          <Chip key={`look-${item}`} label={item} active={profile.lookingHairColors.includes(item)} onPress={() => toggle('lookingHairColors', item)} />
        ))}
      </View>
      <View style={styles.row}>
        {BUILD.map((item) => (
          <Chip key={`look-${item}`} label={item} active={profile.lookingBodyTypes.includes(item)} onPress={() => toggle('lookingBodyTypes', item)} />
        ))}
      </View>
      <Chip label="Save preferences" active onPress={() => void save(profile)} />

      {nearby ? (
        <View style={styles.compass}>
          <Text style={styles.heading}>Look {nearby.compass}</Text>
          <Text style={styles.copy}>{nearby.hint} This is a general 50m zone, not a pin.</Text>
          <Text style={styles.arrow}>↑</Text>
          <Text style={styles.muted}>Arrow points toward the {nearby.compass} zone ({nearby.bearingDeg}°).</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  copy: { color: colors.text, lineHeight: 20, marginBottom: 10 },
  muted: { color: colors.muted, marginBottom: 8 },
  error: { color: colors.danger, marginBottom: 8 },
  heading: { color: colors.text, fontWeight: '700', marginTop: 12, marginBottom: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 8 },
  chipOn: { backgroundColor: colors.pink, borderColor: colors.pink },
  chipText: { color: colors.text, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, color: colors.text, padding: 10, marginBottom: 8 },
  compass: { marginTop: 16, alignItems: 'center' },
  arrow: { color: colors.pink, fontSize: 48, marginVertical: 8 },
});
