import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { dateMatchAPI, type DateMatch, type PublicUserCard } from '../../api/dateMatch';
import { isDemoMode } from '../../demo/mode';
import { formatAxiosError } from '../../lib/apiError';
import { useAuth } from '../../state/AuthContext';
import { Field, Hint, NeonButton, Notice, PanelTitle, StageFrame, shell } from './chrome';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;
const STAGES = [
  { id: 'building', label: 'Building' },
  { id: 'stable', label: 'Stable' },
  { id: 'established', label: 'Established' },
] as const;

const DAY_LABEL: Record<(typeof DAYS)[number], string> = {
  monday: 'Mon',
  tuesday: 'Tue',
  wednesday: 'Wed',
  thursday: 'Thu',
  friday: 'Fri',
  saturday: 'Sat',
  sunday: 'Sun',
};

function nextEvening(day: string): string {
  const index = DAYS.indexOf(day as (typeof DAYS)[number]);
  const target = index < 0 ? 6 : (index + 1) % 7;
  const when = new Date();
  const add = (target - when.getDay() + 7) % 7 || 7;
  when.setDate(when.getDate() + add);
  when.setHours(19, 0, 0, 0);
  return when.toISOString();
}

function whenLabel(iso: string | null | undefined, day: string): string {
  if (!iso) return DAY_LABEL[day as (typeof DAYS)[number]] || day;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return day;
  return date.toLocaleString(undefined, { weekday: 'long', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function DateArenaPanel({ onOpenGuides }: { onOpenGuides: () => void }) {
  const { user } = useAuth();
  const myAge = Number(user?.age) || 29;
  const [options, setOptions] = useState<Array<{ id: string; label: string }>>([]);
  const [picked, setPicked] = useState<string[]>(['serious_relationship']);
  const [gap, setGap] = useState(4);
  const [stages, setStages] = useState<string[]>(['stable']);
  const [day, setDay] = useState<string>('saturday');
  const [match, setMatch] = useState<DateMatch | null>(null);
  const [other, setOther] = useState<PublicUserCard | null>(null);
  const [wallet, setWallet] = useState(0);
  const [fine, setFine] = useState(10);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [reason, setReason] = useState('');
  const [proof, setProof] = useState('');

  const load = useCallback(async () => {
    try {
      const [catalog, mine] = await Promise.all([dateMatchAPI.catalog(), dateMatchAPI.mine()]);
      setOptions(catalog.lookingFor || []);
      setFine(catalog.cancellationFineEur || 10);
      if (catalog.savedLookingFor?.length) setPicked(catalog.savedLookingFor);
      const extra = catalog as typeof catalog & { maxAgeGap?: number; lifeStages?: string[]; freeDay?: string; walletEur?: number };
      if (extra.maxAgeGap) setGap(extra.maxAgeGap);
      if (extra.lifeStages?.length) setStages(extra.lifeStages);
      if (extra.freeDay) setDay(extra.freeDay);
      if (typeof extra.walletEur === 'number') setWallet(extra.walletEur);
      const row = mine.active?.[0];
      if (row) {
        setMatch(row.match);
        setOther(row.other);
      }
    } catch (err) {
      setError(formatAxiosError(err, 'Could not load Date Arena.'));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleStage = (id: string) => {
    setStages((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const search = async () => {
    if (!picked.length) {
      setError('Pick what you are looking for.');
      return;
    }
    if (!stages.length) {
      setError('Pick at least one life stage.');
      return;
    }
    setLoading(true);
    setError('');
    setMessage('');
    try {
      await dateMatchAPI.saveLookingFor(picked);
      const result = await dateMatchAPI.search(picked, 'city', { maxAgeGap: gap, lifeStages: stages, freeDay: day });
      setMatch(result.match);
      setOther(result.other);
      if (typeof result.walletEur === 'number') setWallet(result.walletEur);
      if (result.match) setMessage(result.note || 'A partner fits the age gap, the life stage, and your free day.');
      else setMessage(result.emptyReason || 'Nobody fits that age gap, life stage, and free day yet.');
    } catch (err) {
      setError(formatAxiosError(err, 'Could not search.'));
    } finally {
      setLoading(false);
    }
  };

  const setTheDate = async () => {
    if (!match) return;
    setLoading(true);
    setError('');
    try {
      const slot = match.user2FreeSlots?.[0] || nextEvening(match.sharedDay || day);
      await dateMatchAPI.setAvailability(match.id, [slot]);
      const accepted = await dateMatchAPI.respond(match.id, true);
      if (accepted.match.status === 'picking_idea' || accepted.match.status === 'scheduled') {
        const spun = await dateMatchAPI.spin(match.id);
        setMatch(spun.match);
        setMessage(`You are set for ${spun.match.ideaTitle}. Be there, or the no-show fee applies.`);
      } else {
        setMatch(accepted.match);
        setMessage('You accepted. The date locks when they accept too.');
      }
    } catch (err) {
      setError(formatAxiosError(err, 'Could not set the date.'));
    } finally {
      setLoading(false);
    }
  };

  const cancel = async (withProof: boolean) => {
    if (!match) return;
    if (!reason.trim()) {
      setError('Say why you cannot make it.');
      return;
    }
    if (withProof && !proof.trim()) {
      setError('Add the emergency proof. A note of what happened is enough in the demo.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await dateMatchAPI.cancelDate(match.id, reason.trim(), withProof ? proof.trim() : undefined);
      setMatch(result.match);
      setMessage(result.message);
      if (typeof result.walletEur === 'number') setWallet(result.walletEur);
      setReason('');
      setProof('');
    } catch (err) {
      setError(formatAxiosError(err, 'Could not cancel that date.'));
    } finally {
      setLoading(false);
    }
  };

  const verify = async (valid: boolean) => {
    if (!match) return;
    setLoading(true);
    setError('');
    try {
      const result = await dateMatchAPI.verifyCancelProof(match.id, valid);
      setMatch(result.match);
      setMessage(result.message);
      const walletEur = (result as { walletEur?: number }).walletEur;
      if (typeof walletEur === 'number') setWallet(walletEur);
    } catch (err) {
      setError(formatAxiosError(err, 'Could not review that proof.'));
    } finally {
      setLoading(false);
    }
  };

  const intro = async (step: 'start' | 'join' | 'ready') => {
    if (!match) return;
    setLoading(true);
    setError('');
    try {
      const result =
        step === 'start'
          ? await dateMatchAPI.startIntro(match.id)
          : step === 'join'
            ? await dateMatchAPI.partnerJoinsIntro(match.id)
            : await dateMatchAPI.markReady(match.id);
      setMatch(result.match);
      setMessage(result.message);
    } catch (err) {
      setError(formatAxiosError(err, 'The intro call did not start.'));
    } finally {
      setLoading(false);
    }
  };

  const decide = async (decision: 'the_one' | 'next_week') => {
    if (!match) return;
    setLoading(true);
    setError('');
    try {
      const result = await dateMatchAPI.weeklyDecision(match.id, decision);
      setMatch(result.match);
      setOther(result.other);
      setMessage(result.message);
    } catch (err) {
      setError(formatAxiosError(err, 'Could not update the weekly date.'));
    } finally {
      setLoading(false);
    }
  };

  const noShow = async () => {
    if (!match) return;
    setLoading(true);
    setError('');
    try {
      const result = await dateMatchAPI.reportNoShow(match.id);
      setMatch(result.match);
      setMessage(result.message);
      if (typeof result.walletEur === 'number') setWallet(result.walletEur);
    } catch (err) {
      setError(formatAxiosError(err, 'Could not record the no-show.'));
    } finally {
      setLoading(false);
    }
  };

  const ageLow = Math.max(18, myAge - gap);
  const ageHigh = myAge + gap;
  const scheduled = match?.status === 'scheduled';
  const waitingProof = match?.status === 'cancel_pending_proof';
  const canPlan = match && (match.status === 'awaiting_accept' || match.status === 'pending' || match.status === 'picking_idea');

  return (
    <StageFrame>
      <PanelTitle icon="⚔️">Date Arena</PanelTitle>
      <Hint>
        {`Each week the app sets one date on your free day. You meet them on an intro call first. The date stays locked only after you are both ready. It repeats the next week until you choose the one. Missing the date without emergency proof costs €${fine}.`}
      </Hint>
      {isDemoMode() ? <Notice>{`Demo wallet €${wallet}. Nothing is charged to a card.`}</Notice> : null}
      <NeonButton label="Get a guide" tone="gold" onPress={onOpenGuides} />

      <Text style={styles.label}>{`Age gap: up to ${gap} years (ages ${ageLow}–${ageHigh})`}</Text>
      <View style={styles.row}>
        <View style={styles.flex}>
          <NeonButton label="Closer" tone="ghost" onPress={() => setGap((value) => Math.max(1, value - 1))} />
        </View>
        <View style={styles.flex}>
          <NeonButton label="Wider" tone="ghost" onPress={() => setGap((value) => Math.min(20, value + 1))} />
        </View>
      </View>

      <Text style={styles.label}>Where they are in life</Text>
      <View style={styles.chips}>
        {STAGES.map((stage) => {
          const on = stages.includes(stage.id);
          return (
            <Pressable key={stage.id} onPress={() => toggleStage(stage.id)} style={[styles.chip, on && styles.chipOn]}>
              <Text style={styles.chipText}>{stage.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.label}>Your free day each week</Text>
      <View style={styles.chips}>
        {DAYS.map((item) => {
          const on = day === item;
          return (
            <Pressable key={item} onPress={() => setDay(item)} style={[styles.chip, on && styles.chipOn]}>
              <Text style={styles.chipText}>{DAY_LABEL[item]}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.chips}>
        {options.map((option) => {
          const on = picked.includes(option.id);
          return (
            <Pressable
              key={option.id}
              onPress={() => setPicked((prev) => (prev.includes(option.id) ? prev.filter((item) => item !== option.id) : [...prev, option.id]))}
              style={[styles.chip, on && styles.chipOn]}
            >
              <Text style={styles.chipText}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {error ? <Notice tone="danger">{error}</Notice> : null}
      {message ? <Notice>{message}</Notice> : null}
      <NeonButton label={loading ? 'Working…' : 'Find a partner'} onPress={() => void search()} disabled={loading} />

      {other && match ? (
        <View style={styles.card}>
          {other.profilePicture ? <Image source={{ uri: other.profilePicture }} style={styles.photo} /> : null}
          <Text style={styles.name}>{other.name}</Text>
          <Text style={styles.meta}>
            {`${other.age ? `${other.age}` : 'Age set'} · ${other.lifeStage || match.lifeStage || 'life stage'} · ${other.city || match.meetingCity || ''}`}
          </Text>
          <Text style={styles.meta}>
            {`${match.ageGap ?? '—'} years apart · free ${match.sharedDay || day} · ${match.status.replace(/_/g, ' ')}`}
          </Text>
          {match.ideaTitle ? <Text style={styles.plan}>{match.ideaTitle}</Text> : null}
          {match.ideaDetail ? <Text style={styles.meta}>{match.ideaDetail}</Text> : null}
          {match.scheduledAt ? <Text style={styles.plan}>{whenLabel(match.scheduledAt, match.sharedDay || day)}</Text> : null}
        </View>
      ) : null}

      {canPlan ? <NeonButton label="Set this date" onPress={() => void setTheDate()} disabled={loading} /> : null}

      {scheduled && match?.introPhase !== 'done' ? (
        <View style={styles.call}>
          <Text style={styles.plan}>{`Week ${match?.week || 1} intro call`}</Text>
          <Text style={styles.meta}>On this phone only. Their real phone does not ring.</Text>
          {match?.introPhase === 'live' && other?.profilePicture ? (
            <Image source={{ uri: other.profilePicture }} style={styles.photo} accessibilityLabel={`${other.name} on the intro call`} />
          ) : null}
          {match?.introPhase !== 'live' ? (
            <NeonButton label="Start the intro call" onPress={() => void intro('start')} disabled={loading} />
          ) : null}
          {match?.introPhase === 'live' && !match.partnerJoined ? (
            <NeonButton label="They pick up" tone="gold" onPress={() => void intro('join')} disabled={loading} />
          ) : null}
          {match?.introPhase === 'live' && match.partnerJoined ? (
            <NeonButton label="I'm ready for the date" onPress={() => void intro('ready')} disabled={loading} />
          ) : null}
        </View>
      ) : null}

      {scheduled && match?.userReady ? (
        <>
          <Hint>The call is done and you are both ready. Go on this date, or set up someone else next week.</Hint>
          <NeonButton label="This is the one" tone="gold" onPress={() => void decide('the_one')} disabled={loading} />
          <NeonButton label="Not yet — set up next week" tone="magenta" onPress={() => void decide('next_week')} disabled={loading} />
        </>
      ) : null}

      {scheduled ? (
        <>
          <Hint>{`Show up. If you cancel with no emergency proof, you owe them €${fine}. If they do not show, they owe you €${fine}.`}</Hint>
          <Field label="Why you cannot make it" value={reason} onChangeText={setReason} placeholder="Work ran late, or a real emergency" />
          <Field label="Emergency proof" value={proof} onChangeText={setProof} placeholder="Doctor note, family emergency, what happened" />
          <NeonButton label="Send emergency proof" tone="gold" onPress={() => void cancel(true)} disabled={loading} />
          <NeonButton label={`Cancel with no proof — owe €${fine}`} tone="danger" onPress={() => void cancel(false)} disabled={loading} />
          {isDemoMode() ? (
            <NeonButton label={`They didn't show — they owe you €${fine}`} tone="magenta" onPress={() => void noShow()} disabled={loading} />
          ) : null}
        </>
      ) : null}

      {waitingProof ? (
        <>
          <Hint>The proof is in. In this demo you can answer as the other person.</Hint>
          <Text style={styles.meta}>{match?.cancelProofUrl}</Text>
          <NeonButton label="Proof is real — no fee" tone="gold" onPress={() => void verify(true)} disabled={loading} />
          <NeonButton label={`Proof is not valid — charge €${fine}`} tone="danger" onPress={() => void verify(false)} disabled={loading} />
        </>
      ) : null}
    </StageFrame>
  );
}

const styles = StyleSheet.create({
  label: { color: shell.text, fontSize: 13, marginBottom: 6, marginTop: 4 },
  row: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: 'rgba(0,212,255,0.35)', paddingHorizontal: 12, paddingVertical: 8 },
  chipOn: { backgroundColor: 'rgba(0,212,255,0.16)', borderColor: shell.cyan },
  chipText: { color: shell.text, fontSize: 13 },
  card: { marginTop: 8, marginBottom: 8 },
  photo: { width: 96, height: 96, borderRadius: 16, marginBottom: 8 },
  name: { color: shell.white, fontSize: 20, fontWeight: '800' },
  meta: { color: shell.faint, fontSize: 13, marginTop: 4 },
  plan: { color: shell.goldText, fontSize: 16, fontWeight: '700', marginTop: 8 },
  call: { marginTop: 8, marginBottom: 8, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(0,212,255,0.35)' },
});
