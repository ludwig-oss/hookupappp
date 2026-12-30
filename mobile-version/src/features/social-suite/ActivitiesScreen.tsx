import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../ui/theme';
import { connectionsAPI } from '../../api/connections';
import {
  PLACE_OPTIONS,
  detectCurrentPlace,
  isMovementPlace,
  matchesPlace,
  readHeadedToday,
  writeHeadedToday,
} from '../../lib/placeActivity';
import { socialSuiteAPI } from './api';
import { DailyMomentumBar } from '../../components/dashboard/DailyMomentumBar';
import { DemoBanner } from './DemoBanner';
import { subscribeDemo } from './demoMode';
import { useDemoMode } from './useDemoMode';
import type { ActivityBudget, ActivityCategory, ActivityIdea } from './types';

const CATEGORIES: Array<{ id: ActivityCategory | ''; label: string }> = [
  { id: '', label: 'All' },
  { id: 'first-dates', label: 'First Dates' },
  { id: 'couples', label: 'Couples' },
  { id: 'friends', label: 'Friends' },
  { id: 'family', label: 'Family Planning' },
];

const BUDGETS: Array<{ id: ActivityBudget | ''; label: string }> = [
  { id: '', label: 'Any budget' },
  { id: 'free', label: 'Free' },
  { id: 'under-15', label: 'Under €15/$15' },
  { id: 'budget', label: 'Budget-Friendly' },
];

export function ActivitiesScreen() {
  const demo = useDemoMode();
  const [category, setCategory] = useState<ActivityCategory | ''>('');
  const [budget, setBudget] = useState<ActivityBudget | ''>('');
  const [ideas, setIdeas] = useState<ActivityIdea[]>([]);
  const [error, setError] = useState('');
  const [headed, setHeaded] = useState(readHeadedToday());
  const [herePlace, setHerePlace] = useState('');
  const [hereLabel, setHereLabel] = useState('');
  const [checking, setChecking] = useState(false);
  const [activeId, setActiveId] = useState('');

  useEffect(() => {
    const load = () => socialSuiteAPI.activities(category, budget).then(setIdeas).catch(() => setError('Could not load activity ideas.'));
    load();
    return subscribeDemo(load);
  }, [category, budget, demo]);

  const ranked = useMemo(() => {
    return [...ideas].sort((a, b) => {
      const aOn = matchesPlace(a.placeType, herePlace) || matchesPlace(a.placeType, headed) ? 1 : 0;
      const bOn = matchesPlace(b.placeType, herePlace) || matchesPlace(b.placeType, headed) ? 1 : 0;
      return bOn - aOn;
    });
  }, [ideas, herePlace, headed]);

  const chooseHeaded = (place: string) => {
    const next = headed === place ? '' : place;
    setHeaded(next);
    writeHeadedToday(next);
    setError('');
  };

  const checkHere = async () => {
    setChecking(true);
    setError('');
    try {
      if (demo) {
        const simulated = headed || 'park';
        setHerePlace(simulated);
        setHereLabel(`Demo location · ${simulated}`);
        return;
      }
      const found = await detectCurrentPlace((lat, lon) => connectionsAPI.reverseGeocode(lat, lon));
      setHerePlace(found.place);
      setHereLabel(found.label);
      if (!found.place) setError('Could not match this spot to a park, library, market, or similar place. Pick where you are headed today.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not check your location.');
    } finally {
      setChecking(false);
    }
  };

  const activate = async (idea: ActivityIdea) => {
    const movement = isMovementPlace(idea.placeType);
    const ready = !movement || matchesPlace(idea.placeType, herePlace) || matchesPlace(idea.placeType, headed);
    if (!ready) {
      setError(`This one starts when you are at a ${idea.placeType}, or after you say you are headed there today.`);
      return;
    }
    setError('');
    setActiveId(idea.id);
    await socialSuiteAPI.savePlan(idea.id);
  };

  return (
    <View>
      <DemoBanner />
      <DailyMomentumBar compact />
      <Text style={styles.copy}>Low-cost first dates, couple plans, friend hangouts, and family outings.</Text>
      <Text style={styles.copy}>Where are you headed today? Movement plans turn on when you pick a place or when you are already there.</Text>
      <View style={styles.row}>
        {PLACE_OPTIONS.map((item) => (
          <Pressable key={item.id} onPress={() => chooseHeaded(item.id)} style={[styles.chip, headed === item.id ? styles.chipOn : null]}>
            <Text style={styles.chipText}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable onPress={() => void checkHere()} style={styles.chipOn}>
        <Text style={styles.chipText}>{checking ? 'Checking…' : 'Check if I am there now'}</Text>
      </Pressable>
      {headed ? <Text style={styles.muted}>Planning for: {headed}</Text> : null}
      {hereLabel ? <Text style={styles.muted}>You are near: {hereLabel}{herePlace ? ` · ${herePlace}` : ''}</Text> : null}
      <View style={styles.row}>
        {CATEGORIES.map((item) => (
          <Pressable key={item.label} onPress={() => setCategory(item.id)} style={[styles.chip, category === item.id ? styles.chipOn : null]}>
            <Text style={styles.chipText}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.row}>
        {BUDGETS.map((item) => (
          <Pressable key={item.label} onPress={() => setBudget(item.id)} style={[styles.chip, budget === item.id ? styles.chipOn : null]}>
            <Text style={styles.chipText}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {ranked.map((idea) => {
        const movement = isMovementPlace(idea.placeType);
        const arrived = matchesPlace(idea.placeType, herePlace);
        const planned = matchesPlace(idea.placeType, headed);
        const live = arrived || planned;
        return (
          <View key={idea.id} style={[styles.card, live ? styles.cardLive : null]}>
            <Text style={styles.title}>{idea.title}</Text>
            <Text style={styles.muted}>{idea.costLabel} · {idea.placeType}{movement ? ' · movement' : ''}</Text>
            <Text style={styles.copy}>{idea.summary}</Text>
            <Text style={styles.copy}>Save money: {idea.savingsTip}</Text>
            {movement ? (
              <Text style={styles.muted}>
                {arrived ? 'You are at this kind of place. This activity is on.' : planned ? 'You are headed here today. This activity is planned.' : 'Turns on when you arrive or when you say you are headed here today.'}
              </Text>
            ) : null}
            <Pressable onPress={() => void activate(idea)} style={styles.chip}>
              <Text style={styles.chipText}>{activeId === idea.id ? 'Activity on' : movement ? (live ? 'Start this outing' : 'Plan or arrive to start') : 'Save plan'}</Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  copy: { color: colors.text, lineHeight: 20, marginBottom: 8 },
  muted: { color: colors.muted, marginBottom: 6 },
  error: { color: colors.danger, marginBottom: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 8 },
  chipOn: { backgroundColor: colors.pink, borderColor: colors.pink, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 8, marginBottom: 8 },
  chipText: { color: colors.text, fontWeight: '600' },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 12, marginBottom: 10 },
  cardLive: { borderColor: colors.pink },
  title: { color: colors.text, fontWeight: '700', marginBottom: 4 },
});
