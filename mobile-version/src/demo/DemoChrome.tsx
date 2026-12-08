import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../state/AuthContext';
import { isDemoMode, setDemoMode, subscribeDemoMode } from './mode';
import { DEMO_TOKEN } from './seed';
import { accountAsSession, getDemoState, resetDemoData, subscribeDemoStore, updateDemo } from './store';

export function DemoChrome() {
  const insets = useSafeAreaInsets();
  const { login, logout } = useAuth();
  const [on, setOn] = useState(isDemoMode());
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState(getDemoState().notifications);
  const [empty, setEmpty] = useState(getDemoState().ui.empty);

  useEffect(() => subscribeDemoMode(() => setOn(isDemoMode())), []);
  useEffect(
    () =>
      subscribeDemoStore(() => {
        const next = getDemoState();
        setNotes(next.notifications);
        setEmpty(next.ui.empty);
      }),
    []
  );

  if (!on) return null;
  const unread = notes.filter((note) => !note.read).length;

  const reset = () => {
    const fresh = resetDemoData();
    login(accountAsSession(fresh.me), DEMO_TOKEN, { stayLoggedIn: false });
    setOpen(false);
  };

  const exit = () => {
    setDemoMode(false);
    resetDemoData();
    logout();
    setOpen(false);
  };

  return (
    <View pointerEvents="box-none" style={[styles.host, { top: insets.top + 4 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Demo Mode" onPress={() => setOpen((value) => !value)} style={styles.pill}>
        <Text style={styles.pillText}>Demo Mode{unread ? ` · ${unread}` : ''}</Text>
      </Pressable>
      {open ? (
        <View style={styles.sheet}>
          <Text style={styles.copy}>Practice data stays on this phone. Reload, reset, or exit and it is gone. Nothing is emailed, charged, or saved to the live app.</Text>
          <Text style={styles.kicker}>NOTIFICATIONS</Text>
          <ScrollView style={styles.notes}>
            {notes.length === 0 ? <Text style={styles.copy}>No notifications.</Text> : null}
            {notes.map((note) => (
              <View key={note.id} style={styles.note}>
                <Text style={styles.noteTitle}>{note.read ? note.title : `• ${note.title}`}</Text>
                <Text style={styles.copy}>{note.body}</Text>
                <View style={styles.row}>
                  {!note.read ? (
                    <Pressable
                      onPress={() =>
                        updateDemo((draft) => {
                          const found = draft.notifications.find((item) => item.id === note.id);
                          if (found) found.read = true;
                        })
                      }
                    >
                      <Text style={styles.link}>Mark read</Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={() =>
                      updateDemo((draft) => {
                        draft.notifications = draft.notifications.filter((item) => item.id !== note.id);
                      })
                    }
                  >
                    <Text style={styles.link}>Delete</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </ScrollView>
          <Pressable
            onPress={() =>
              updateDemo((draft) => {
                draft.ui.empty = !draft.ui.empty;
              })
            }
            style={styles.action}
          >
            <Text style={styles.actionText}>{empty ? 'Show sample data' : 'Preview empty state'}</Text>
          </Pressable>
          <Pressable
            onPress={() =>
              updateDemo((draft) => {
                draft.ui.failNext = true;
              })
            }
            style={styles.action}
          >
            <Text style={styles.actionText}>Fail the next save</Text>
          </Pressable>
          <Pressable onPress={reset} style={styles.action}>
            <Text style={styles.actionText}>Reset Demo Data</Text>
          </Pressable>
          <Pressable onPress={exit} style={styles.action}>
            <Text style={styles.actionText}>Exit Demo Mode</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', right: 10, zIndex: 50, alignItems: 'flex-end', maxWidth: 280 },
  pill: { backgroundColor: '#f59e0b', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  pillText: { color: '#1a1203', fontSize: 12, fontWeight: '800' },
  sheet: { marginTop: 8, backgroundColor: '#1c1430', borderRadius: 16, padding: 12, gap: 8, borderWidth: 1, borderColor: '#f59e0b' },
  copy: { color: '#f7f3ff', fontSize: 12, lineHeight: 17 },
  kicker: { color: '#fbbf24', fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  notes: { maxHeight: 160 },
  note: { paddingVertical: 6, borderTopWidth: 1, borderTopColor: '#3a2d58' },
  noteTitle: { color: '#fff', fontSize: 13, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 12, marginTop: 4 },
  link: { color: '#00d4ff', fontSize: 12, fontWeight: '700' },
  action: { backgroundColor: '#2a2140', borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10 },
  actionText: { color: '#fff', fontSize: 13, fontWeight: '700', textAlign: 'center' },
});
