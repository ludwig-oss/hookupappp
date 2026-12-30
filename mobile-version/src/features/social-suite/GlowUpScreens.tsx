import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../ui/theme';
import { socialSuiteAPI } from './api';
import { DemoBanner } from './DemoBanner';
import { demoPassProfile, demoProfiles, subscribeDemo } from './demoMode';
import { useDemoMode } from './useDemoMode';
import type { DemoProfile } from './demoCatalog';
import type { GlowupPublic } from './types';

const IDEAS = ['Wardrobe refresh', 'New hairstyle', 'Grooming', 'Fitness routine', 'Trying new hobbies', 'Trying new social spots'];

export function GlowUpInboxScreen({ onOpenTrial }: { onOpenTrial: (id: string) => void }) {
  const demo = useDemoMode();
  const [rows, setRows] = useState<GlowupPublic[]>([]);
  const [profiles, setProfiles] = useState<DemoProfile[]>(demoProfiles());
  const [passId, setPassId] = useState<string | null>(null);
  const load = () => socialSuiteAPI.listGlowup().then(setRows).catch(() => setRows([]));
  useEffect(() => {
    void load();
    return subscribeDemo(() => {
      setProfiles(demoProfiles());
      void load();
    });
  }, []);
  return (
    <View>
      <DemoBanner />
      <Text style={styles.copy}>Glow-up invites appear here after someone sees potential, or after you send one.</Text>
      {demo ? (
        <View style={styles.card}>
          <Text style={styles.title}>Demo profiles</Text>
          <Text style={styles.copy}>Reject a sandbox profile to open the See Potential modal. These people exist only in this session.</Text>
          {profiles.map((person) => (
            <View key={person.id} style={styles.profile}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{person.name}</Text>
                <Text style={styles.muted}>
                  {person.gender === 'female' ? 'Woman' : 'Man'} · {person.heightCm} cm · {person.hairColor} hair · {person.bodyType}
                </Text>
                <Text style={styles.copy}>{person.bio}</Text>
              </View>
              <Pressable style={styles.chip} onPress={() => setPassId(person.id)}>
                <Text style={styles.chipText}>Pass</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      {passId ? (
        <PotentialMatchModal
          userId={passId}
          onPass={() => {
            demoPassProfile(passId);
            setPassId(null);
          }}
          onClose={() => {
            setPassId(null);
            void load();
          }}
        />
      ) : null}
      {rows.map((row) => (
        <View key={row.id} style={styles.card}>
          <Text style={styles.title}>{row.role === 'to' ? 'Someone sees potential in you' : 'You sent a glow-up invite'}</Text>
          <Text style={styles.muted}>Status: {row.status}</Text>
          {row.role === 'to' && row.status === 'pending' ? (
            <View style={styles.row}>
              <Pressable style={styles.chipOn} onPress={() => void socialSuiteAPI.respondGlowup(row.id, true).then(load)}>
                <Text style={styles.chipText}>Accept challenge</Text>
              </Pressable>
              <Pressable style={styles.chip} onPress={() => void socialSuiteAPI.respondGlowup(row.id, false).then(load)}>
                <Text style={styles.chipText}>Pass</Text>
              </Pressable>
            </View>
          ) : null}
          {demo && row.role === 'from' && row.status === 'pending' ? (
            <Pressable style={styles.chipOn} onPress={() => void socialSuiteAPI.simulateOtherAccept(row.id).then(load)}>
              <Text style={styles.chipText}>Simulate Other User Accepting & Sending Reverse List</Text>
            </Pressable>
          ) : null}
          {['accepted', 'dating', 'verdict', 'matched', 'passed'].includes(row.status) ? (
            <Pressable style={styles.chipOn} onPress={() => onOpenTrial(row.id)}>
              <Text style={styles.chipText}>Open Shopping & Makeover Date</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
    </View>
  );
}

export function TrialDateScreen({ challengeId }: { challengeId: string }) {
  const demo = useDemoMode();
  const [row, setRow] = useState<GlowupPublic | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const load = async () => {
    const next = (await socialSuiteAPI.listGlowup()).find((item) => item.id === challengeId) || null;
    setRow(next);
    if (next?.mySuggestions.length) setPicked(next.mySuggestions);
  };
  useEffect(() => {
    void load();
    return subscribeDemo(() => {
      void load();
    });
  }, [challengeId]);
  if (!row) {
    return (
      <View>
        <DemoBanner />
        <Text style={styles.copy}>Loading glow-up date…</Text>
      </View>
    );
  }
  return (
    <View>
      <DemoBanner />
      <Text style={styles.copy}>Their ideas: {row.theirSuggestions.join(', ') || 'None yet'}</Text>
      {demo && row.status === 'pending' ? (
        <Pressable style={styles.chipOn} onPress={() => void socialSuiteAPI.simulateOtherAccept(row.id).then(setRow)}>
          <Text style={styles.chipText}>Simulate Other User Accepting & Sending Reverse List</Text>
        </Pressable>
      ) : null}
      <View style={styles.row}>
        {IDEAS.map((item) => (
          <Pressable
            key={item}
            style={[styles.chip, picked.includes(item) ? styles.chipOn : null]}
            onPress={() => setPicked((current) => (current.includes(item) ? current.filter((entry) => entry !== item) : [...current, item]))}
          >
            <Text style={styles.chipText}>{item}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable style={styles.chipOn} onPress={() => void socialSuiteAPI.saveGlowupSuggestions(row.id, picked).then(setRow)}>
        <Text style={styles.chipText}>Save my list</Text>
      </Pressable>
      <Text style={styles.title}>AI Makeover Guide</Text>
      <Text style={styles.copy}>{row.makeoverGuide || 'Ask the coach for budget outfits, styling ideas, and public spots.'}</Text>
      <Pressable style={styles.chipOn} onPress={() => void socialSuiteAPI.buildGlowupGuide(row.id).then(setRow)}>
        <Text style={styles.chipText}>Build makeover guide</Text>
      </Pressable>
      {row.status !== 'verdict' && row.status !== 'matched' && row.status !== 'passed' ? (
        <Pressable style={styles.chipOn} onPress={() => void socialSuiteAPI.completeGlowup(row.id).then(setRow)}>
          <Text style={styles.chipText}>We finished the date</Text>
        </Pressable>
      ) : (
        <View>
          <Text style={styles.title}>Tonight&apos;s Verdict</Text>
          {row.myVote ? (
            <Text style={styles.copy}>{row.matched == null ? 'Waiting for their private vote.' : row.matched ? 'You both chose Official Match.' : 'This glow-up date ended as a pass.'}</Text>
          ) : (
            <View style={styles.row}>
              <Pressable style={styles.chipOn} onPress={() => void socialSuiteAPI.voteGlowup(row.id, 'match').then(setRow)}>
                <Text style={styles.chipText}>Official Match</Text>
              </Pressable>
              <Pressable style={styles.chip} onPress={() => void socialSuiteAPI.voteGlowup(row.id, 'pass').then(setRow)}>
                <Text style={styles.chipText}>Pass</Text>
              </Pressable>
            </View>
          )}
          {demo && row.myVote && row.matched == null ? (
            <View style={styles.row}>
              <Pressable style={styles.chipOn} onPress={() => void socialSuiteAPI.simulateOtherVote(row.id, 'match').then(setRow)}>
                <Text style={styles.chipText}>Simulate their Official Match</Text>
              </Pressable>
              <Pressable style={styles.chip} onPress={() => void socialSuiteAPI.simulateOtherVote(row.id, 'pass').then(setRow)}>
                <Text style={styles.chipText}>Simulate their Pass</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

export function PotentialMatchModal({
  userId,
  onPass,
  onClose,
}: {
  userId: string;
  onPass: () => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState<'ask' | 'edit'>('ask');
  const [picked, setPicked] = useState<string[]>([]);
  if (step === 'ask') {
    return (
      <View style={styles.sheet}>
        <Text style={styles.title}>Wait—do you see potential in them if they changed a few things?</Text>
        <Pressable style={styles.chip} onPress={onPass}><Text style={styles.chipText}>No, Pass</Text></Pressable>
        <Pressable style={styles.chipOn} onPress={() => setStep('edit')}><Text style={styles.chipText}>Yes, I See Potential</Text></Pressable>
      </View>
    );
  }
  return (
    <View style={styles.sheet}>
      <Text style={styles.title}>Constructive change ideas</Text>
      <View style={styles.row}>
        {IDEAS.map((item) => (
          <Pressable
            key={item}
            style={[styles.chip, picked.includes(item) ? styles.chipOn : null]}
            onPress={() => setPicked((current) => (current.includes(item) ? current.filter((entry) => entry !== item) : [...current, item]))}
          >
            <Text style={styles.chipText}>{item}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable style={styles.chip} onPress={onPass}><Text style={styles.chipText}>No, Pass</Text></Pressable>
      <Pressable
        style={styles.chipOn}
        onPress={() => void socialSuiteAPI.createGlowup(userId, picked).then(onClose)}
      >
        <Text style={styles.chipText}>Send Glow-Up Invite</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  copy: { color: colors.text, lineHeight: 20, marginBottom: 8 },
  muted: { color: colors.muted, marginBottom: 6 },
  title: { color: colors.text, fontWeight: '700', marginBottom: 8 },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 12, marginBottom: 10 },
  profile: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginBottom: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8 },
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 8 },
  chipOn: { backgroundColor: colors.pink, borderColor: colors.pink, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 8 },
  chipText: { color: colors.text, fontWeight: '600' },
  sheet: { borderWidth: 1, borderColor: colors.pink, borderRadius: 16, padding: 12, marginBottom: 12 },
});
