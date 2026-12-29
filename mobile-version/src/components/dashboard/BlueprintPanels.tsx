import { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { profileAPI } from '../../api/profile';
import { shell } from './chrome';

const STYLES = [
  { id: 'traditional_provider', label: 'Traditional Provider & Homemaker Dynamic' },
  { id: 'proportional_teamwork', label: 'Proportional Teamwork (e.g., 70/30 Split)' },
  { id: 'equal_partnership', label: '50/50 Modern Partnership' },
  { id: 'ambition_growth', label: 'Ambition & Growth-Focused (Building Together)' },
];

function money(value: number) {
  return Math.round(value).toLocaleString();
}

export function RoadmapPanel() {
  const [style, setStyle] = useState('');
  const [title, setTitle] = useState('');
  const [progress, setProgress] = useState('0');
  const [note, setNote] = useState('');

  return (
    <View style={{ padding: 16, gap: 10 }}>
      <Text style={{ color: shell.white, fontSize: 18, fontWeight: '700' }}>My 3-Year Vision & Roadmap</Text>
      {STYLES.map((item) => (
        <Pressable key={item.id} onPress={() => setStyle(item.id)} style={{ padding: 10, borderRadius: 8, borderWidth: 1, borderColor: style === item.id ? shell.cyan : shell.line }}>
          <Text style={{ color: shell.white }}>{item.label}</Text>
        </Pressable>
      ))}
      <TextInput value={title} onChangeText={setTitle} placeholder="Buying first home" placeholderTextColor={shell.muted} style={{ color: shell.white, borderWidth: 1, borderColor: shell.line, borderRadius: 8, padding: 10 }} />
      <TextInput value={progress} onChangeText={setProgress} keyboardType="number-pad" placeholder="Progress 0-100" placeholderTextColor={shell.muted} style={{ color: shell.white, borderWidth: 1, borderColor: shell.line, borderRadius: 8, padding: 10 }} />
      <Pressable
        onPress={() => {
          const pct = Math.max(0, Math.min(100, Number(progress) || 0));
          void profileAPI.updateProfile({
            partnershipStyle: style || null,
            roadmapGoals: title.trim() ? [{ title: title.trim(), progress: pct }] : [],
          }).then(() => setNote('Roadmap saved.')).catch(() => setNote('Could not save the roadmap.'));
        }}
        style={{ minHeight: 48, borderRadius: 12, backgroundColor: 'rgba(255,107,157,0.2)', alignItems: 'center', justifyContent: 'center' }}
      >
        <Text style={{ color: shell.white, fontWeight: '700' }}>Save roadmap</Text>
      </Pressable>
      {note ? <Text style={{ color: shell.cyan }}>{note}</Text> : null}
    </View>
  );
}

export function BlueprintPanel() {
  const [incomeA, setIncomeA] = useState('3200');
  const [incomeB, setIncomeB] = useState('2400');
  const [breach, setBreach] = useState(false);
  const a = Number(incomeA) || 0;
  const b = Number(incomeB) || 0;
  const pool = a + b;
  const future = pool * 0.25;
  const splitA = 70;
  const saved = future * 12;
  const shareA = saved * (splitA / 100);
  const shareB = saved - shareA;
  const bonus = breach ? saved * 0.2 : 0;
  const buckets = useMemo(
    () => [
      ['Housing / Home Deposit Fund', future / 3],
      ['Health & Family Insurance', future / 3],
      ['Emergency Safety Net', future / 3],
    ] as const,
    [future]
  );

  return (
    <View style={{ padding: 16, gap: 10 }}>
      <Text style={{ color: shell.white, fontSize: 18, fontWeight: '700' }}>Couple Blueprint & Future Simulator</Text>
      <Text style={{ color: '#f9a8d4', fontSize: 12 }}>
        Educational planning simulator to spark honest money conversations—consult a licensed legal/financial advisor for formal agreements.
      </Text>
      <TextInput value={incomeA} onChangeText={setIncomeA} keyboardType="number-pad" placeholder="Partner A monthly income" placeholderTextColor={shell.muted} style={{ color: shell.white, borderWidth: 1, borderColor: shell.line, borderRadius: 8, padding: 10 }} />
      <TextInput value={incomeB} onChangeText={setIncomeB} keyboardType="number-pad" placeholder="Partner B monthly income" placeholderTextColor={shell.muted} style={{ color: shell.white, borderWidth: 1, borderColor: shell.line, borderRadius: 8, padding: 10 }} />
      <Text style={{ color: shell.white }}>Default 70% / 30% split. Future fund (25%): {money(future)}</Text>
      {buckets.map(([label, value]) => (
        <Text key={label} style={{ color: shell.text }}>{label}: {money(value)}</Text>
      ))}
      <Text style={{ color: shell.white }}>12-month separation snapshot: A {money(shareA)} · B {money(shareB)}</Text>
      <Pressable onPress={() => setBreach((on) => !on)} style={{ minHeight: 48, justifyContent: 'center' }}>
        <Text style={{ color: shell.white }}>{breach ? '✓' : '○'} Infidelity / Breach-of-Trust Clause</Text>
      </Pressable>
      {breach ? <Text style={{ color: shell.white }}>Protective reallocation of 20% ({money(bonus)}) to the faithful partner.</Text> : null}
      <Text style={{ color: shell.muted }}>Non-monetary hours and date budgets can be modeled in the web planner and saved as a conversation, not a contract.</Text>
    </View>
  );
}
