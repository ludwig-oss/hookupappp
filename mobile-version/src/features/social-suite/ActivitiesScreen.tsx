import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../ui/theme';
import { socialSuiteAPI } from './api';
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

  useEffect(() => {
    const load = () => socialSuiteAPI.activities(category, budget).then(setIdeas).catch(() => setError('Could not load activity ideas.'));
    load();
    return subscribeDemo(load);
  }, [category, budget, demo]);

  return (
    <View>
      <DemoBanner />
      <Text style={styles.copy}>Low-cost first dates, couple plans, friend hangouts, and family outings.</Text>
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
      {ideas.map((idea) => (
        <View key={idea.id} style={styles.card}>
          <Text style={styles.title}>{idea.title}</Text>
          <Text style={styles.muted}>{idea.costLabel} · {idea.placeType}</Text>
          <Text style={styles.copy}>{idea.summary}</Text>
          <Text style={styles.copy}>Save money: {idea.savingsTip}</Text>
          <Pressable onPress={() => void socialSuiteAPI.savePlan(idea.id)} style={styles.chip}>
            <Text style={styles.chipText}>Save plan</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  copy: { color: colors.text, lineHeight: 20, marginBottom: 8 },
  muted: { color: colors.muted, marginBottom: 6 },
  error: { color: colors.danger, marginBottom: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 8 },
  chipOn: { backgroundColor: colors.pink, borderColor: colors.pink },
  chipText: { color: colors.text, fontWeight: '600' },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 12, marginBottom: 10 },
  title: { color: colors.text, fontWeight: '700', marginBottom: 4 },
});
