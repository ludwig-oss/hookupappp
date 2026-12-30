import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../../ui/theme';
import { socialSuiteAPI } from './api';
import { DemoBanner } from './DemoBanner';
import type { GuideChatTurn } from './types';

export function AIGuideScreen() {
  const [turns, setTurns] = useState<GuideChatTurn[]>([
    { role: 'assistant', content: 'Ask for an icebreaker, help decoding a text, or advice on dating, relationships, or family planning.' },
  ]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async () => {
    const message = draft.trim();
    if (!message || busy) return;
    const nextTurns = [...turns, { role: 'user' as const, content: message }];
    setTurns(nextTurns);
    setDraft('');
    setBusy(true);
    setError('');
    try {
      const result = await socialSuiteAPI.chat(message, nextTurns);
      setTurns([...nextTurns, { role: 'assistant', content: result.reply }]);
    } catch {
      setError('The guide could not reply just now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <DemoBanner />
      <Text style={styles.copy}>Dating, social, and relationship coaching. Nearby radar context can shape icebreakers without sharing exact location.</Text>
      {turns.map((turn, index) => (
        <View key={`${turn.role}-${index}`} style={[styles.bubble, turn.role === 'user' ? styles.user : styles.assistant]}>
          <Text style={styles.copy}>{turn.content}</Text>
        </View>
      ))}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <TextInput
        style={styles.input}
        placeholder="Decode this text, or give me an icebreaker…"
        placeholderTextColor={colors.muted}
        value={draft}
        onChangeText={setDraft}
        multiline
      />
      <Pressable onPress={() => void send()} style={styles.send}>
        <Text style={styles.sendText}>{busy ? 'Thinking…' : 'Send'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  copy: { color: colors.text, lineHeight: 20 },
  error: { color: colors.danger, marginVertical: 8 },
  bubble: { borderRadius: 12, padding: 10, marginBottom: 8 },
  user: { backgroundColor: colors.pink },
  assistant: { backgroundColor: colors.card },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, color: colors.text, padding: 10, minHeight: 72, marginTop: 8 },
  send: { marginTop: 8, backgroundColor: colors.pink, borderRadius: 10, padding: 12, alignItems: 'center' },
  sendText: { color: colors.bg, fontWeight: '700' },
});
