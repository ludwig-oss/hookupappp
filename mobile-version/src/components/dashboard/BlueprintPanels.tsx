import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { profileAPI } from '../../api/profile';
import { shell } from './chrome';

const STYLES = [
  { id: 'traditional_provider', label: 'Traditional Provider & Homemaker Dynamic' },
  { id: 'proportional_teamwork', label: 'Proportional Teamwork (e.g., 70/30 Split)' },
  { id: 'equal_partnership', label: '50/50 Modern Partnership' },
  { id: 'ambition_growth', label: 'Ambition & Growth-Focused (Building Together)' },
];

const GOAL_HINTS = ['Buying first home', 'Launching a studio', 'Building debt-free savings'];

function money(value: number) {
  return Math.round(value).toLocaleString();
}

function num(value: string) {
  return Number(value) || 0;
}

function Field({
  label,
  value,
  onChange,
  keyboardType = 'number-pad',
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  keyboardType?: 'number-pad' | 'default';
}) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: shell.muted, fontSize: 12 }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType={keyboardType}
        placeholder={label}
        placeholderTextColor={shell.muted}
        style={{ color: shell.white, borderWidth: 1, borderColor: shell.line, borderRadius: 8, padding: 10 }}
      />
    </View>
  );
}

export function RoadmapPanel() {
  const [style, setStyle] = useState('');
  const [goals, setGoals] = useState([
    { title: '', progress: '0' },
    { title: '', progress: '0' },
    { title: '', progress: '0' },
  ]);
  const [note, setNote] = useState('');

  useEffect(() => {
    void profileAPI.getCurrentUser().then((me) => {
      setStyle(me.partnershipStyle || '');
      const next = [0, 1, 2].map((index) => {
        const goal = me.roadmapGoals?.[index];
        return { title: goal?.title || '', progress: String(goal?.progress ?? 0) };
      });
      setGoals(next);
    }).catch(() => undefined);
  }, []);

  return (
    <View style={{ padding: 16, gap: 10 }}>
      <Text style={{ color: shell.white, fontSize: 18, fontWeight: '700' }}>My 3-Year Vision & Roadmap</Text>
      {STYLES.map((item) => (
        <Pressable key={item.id} onPress={() => setStyle(item.id)} style={{ padding: 10, borderRadius: 8, borderWidth: 1, borderColor: style === item.id ? shell.cyan : shell.line }}>
          <Text style={{ color: shell.white }}>{item.label}</Text>
        </Pressable>
      ))}
      {goals.map((goal, index) => {
        const pct = Math.max(0, Math.min(100, Number(goal.progress) || 0));
        return (
          <View key={index} style={{ gap: 6 }}>
            <TextInput
              value={goal.title}
              onChangeText={(title) => setGoals((prev) => prev.map((item, i) => (i === index ? { ...item, title } : item)))}
              placeholder={GOAL_HINTS[index]}
              placeholderTextColor={shell.muted}
              style={{ color: shell.white, borderWidth: 1, borderColor: shell.line, borderRadius: 8, padding: 10 }}
            />
            <TextInput
              value={goal.progress}
              onChangeText={(progress) => setGoals((prev) => prev.map((item, i) => (i === index ? { ...item, progress } : item)))}
              keyboardType="number-pad"
              placeholder="Progress 0-100"
              placeholderTextColor={shell.muted}
              style={{ color: shell.white, borderWidth: 1, borderColor: shell.line, borderRadius: 8, padding: 10 }}
            />
            <View style={{ height: 10, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
              <View style={{ width: `${pct}%`, height: '100%', backgroundColor: shell.pink }} />
            </View>
            <Text style={{ color: shell.muted, fontSize: 12 }}>{pct}%</Text>
          </View>
        );
      })}
      <Pressable
        onPress={() => {
          const roadmapGoals = goals
            .map((goal) => ({
              title: goal.title.trim(),
              progress: Math.max(0, Math.min(100, Number(goal.progress) || 0)),
            }))
            .filter((goal) => goal.title)
            .slice(0, 3);
          void profileAPI.updateProfile({
            partnershipStyle: style || null,
            roadmapGoals,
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
  const [mode, setMode] = useState<'seventy' | 'proportional' | 'custom'>('seventy');
  const [customA, setCustomA] = useState('70');
  const [breach, setBreach] = useState(false);
  const [breachShift, setBreachShift] = useState('20');
  const [monthsSaved, setMonthsSaved] = useState('12');
  const [homeHours, setHomeHours] = useState('12');
  const [careHours, setCareHours] = useState('8');
  const [supportHours, setSupportHours] = useState('6');
  const [hourlyValue, setHourlyValue] = useState('18');
  const [dateNights, setDateNights] = useState('4');
  const [dateCost, setDateCost] = useState('45');
  const [travelMonthly, setTravelMonthly] = useState('120');
  const [savingsTarget, setSavingsTarget] = useState('400');

  const a = num(incomeA);
  const b = num(incomeB);
  const pool = a + b;
  const splitA = mode === 'proportional'
    ? Math.round((a / Math.max(1, pool)) * 100)
    : Math.max(0, Math.min(100, num(customA)));
  const splitB = 100 - splitA;
  const future = pool * 0.25;
  const months = Math.max(1, num(monthsSaved) || 1);
  const saved = future * months;
  const shareA = saved * (splitA / 100);
  const shareB = saved * (splitB / 100);
  const shift = Math.max(15, Math.min(25, num(breachShift) || 20));
  const bonus = breach ? saved * (shift / 100) : 0;
  const nonMoney = (num(homeHours) + num(careHours) + num(supportHours)) * num(hourlyValue);
  const lifestyle = num(dateNights) * num(dateCost) + num(travelMonthly) + num(savingsTarget);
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
      <Text style={{ color: shell.white, fontSize: 18, fontWeight: '700' }}>Couple Blueprint & Financial Split Simulator</Text>
      <Text style={{ color: '#f9a8d4', fontSize: 12 }}>
        Educational planning simulator to spark honest money conversations—consult a licensed legal/financial advisor for formal agreements.
      </Text>
      <Field label="Partner A monthly income" value={incomeA} onChange={setIncomeA} />
      <Field label="Partner B monthly income" value={incomeB} onChange={setIncomeB} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {([
          ['seventy', '70 / 30 split'],
          ['proportional', 'Proportional income'],
          ['custom', 'Custom'],
        ] as const).map(([id, label]) => (
          <Pressable
            key={id}
            onPress={() => {
              setMode(id);
              if (id === 'seventy') setCustomA('70');
            }}
            style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: mode === id ? shell.cyan : shell.line }}
          >
            <Text style={{ color: shell.white }}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {mode !== 'proportional' ? (
        <Field label="Partner A contribution %" value={customA} onChange={setCustomA} />
      ) : null}
      <Text style={{ color: shell.white }}>Current split: Partner A {splitA}% · Partner B {splitB}%</Text>
      <Text style={{ color: shell.white, fontWeight: '700' }}>25% Future Fund</Text>
      <Text style={{ color: shell.text }}>A quarter of the pooled monthly income ({money(future)}) is set aside automatically.</Text>
      {buckets.map(([label, value]) => (
        <View key={label} style={{ gap: 4 }}>
          <Text style={{ color: shell.text }}>{label}: {money(value)}</Text>
          <View style={{ height: 10, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
            <View style={{ width: '33%', height: '100%', backgroundColor: shell.pink }} />
          </View>
        </View>
      ))}
      <Text style={{ color: shell.white, fontWeight: '700' }}>Fair separation snapshot</Text>
      <Field label="Months of saving modeled" value={monthsSaved} onChange={setMonthsSaved} />
      <Text style={{ color: shell.white }}>
        If savings were divided by contribution, Partner A would receive {money(shareA)} and Partner B {money(shareB)} from a {money(saved)} pool.
      </Text>
      <Pressable onPress={() => setBreach((on) => !on)} style={{ minHeight: 48, justifyContent: 'center' }}>
        <Text style={{ color: shell.white }}>{breach ? '✓' : '○'} Infidelity / Breach-of-Trust Clause</Text>
      </Pressable>
      {breach ? (
        <>
          <Text style={{ color: '#f9a8d4', fontSize: 12 }}>
            Educational disclaimer: this optional clause is a conversation prompt, not a legal contract. Formal agreements need a licensed advisor and verified facts.
          </Text>
          <Field label="Protective reallocation % (15-25)" value={breachShift} onChange={setBreachShift} />
          <Text style={{ color: shell.white }}>
            If a formal agreement and verified proof of breach were established, {money(bonus)} could shift to the faithful partner.
          </Text>
        </>
      ) : null}
      <Text style={{ color: shell.white, fontWeight: '700' }}>Non-monetary contribution estimator</Text>
      <Field label="Domestic hours / week" value={homeHours} onChange={setHomeHours} />
      <Field label="Childcare hours / week" value={careHours} onChange={setCareHours} />
      <Field label="Support hours / week" value={supportHours} onChange={setSupportHours} />
      <Field label="Hourly value" value={hourlyValue} onChange={setHourlyValue} />
      <Text style={{ color: shell.white }}>Unpaid weekly contribution valued at {money(nonMoney)} · monthly {money(nonMoney * 4)}.</Text>
      <Text style={{ color: shell.white, fontWeight: '700' }}>12-month lifestyle & date budget</Text>
      <Field label="Date nights / month" value={dateNights} onChange={setDateNights} />
      <Field label="Cost per date" value={dateCost} onChange={setDateCost} />
      <Field label="Travel set-aside" value={travelMonthly} onChange={setTravelMonthly} />
      <Field label="Monthly savings target" value={savingsTarget} onChange={setSavingsTarget} />
      <Text style={{ color: shell.white }}>Together this plan uses {money(lifestyle)} per month · {money(lifestyle * 12)} across 12 months.</Text>
    </View>
  );
}
