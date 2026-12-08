import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { chatAPI } from '../api/chat';
import { reportsAPI, type ReportCategory } from '../api/reports';
import { formatAxiosError } from '../lib/apiError';
import { useAuth } from '../state/AuthContext';
import { shell } from './dashboard/chrome';

const REASONS: Array<{ id: ReportCategory; label: string }> = [
  { id: 'harassment', label: 'Harassment' },
  { id: 'scam', label: 'Scam or money request' },
  { id: 'fake', label: 'Impersonation' },
  { id: 'underage', label: 'Suspected under 18' },
  { id: 'inappropriate', label: 'Explicit content' },
  { id: 'violence', label: 'Threats' },
  { id: 'spam', label: 'Spam or hate' },
  { id: 'other', label: 'Something else' },
];

export const PRIVACY_POLICY_URL = '';

export function UgcSafetyActions({
  userId,
  onBlocked,
  contentKind = 'profile',
  contentId,
}: {
  userId?: string | null;
  onBlocked?: (userId: string) => void;
  contentKind?: 'profile' | 'photo' | 'message' | 'ai' | 'match';
  contentId?: string | null;
}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const target = String(userId || '');
  if (!target || (user?.id && String(user.id) === target)) return null;

  const report = async (category: ReportCategory) => {
    setBusy(true);
    setError('');
    try {
      const result = await reportsAPI.createReport(target, category, 'Reported from the phone app.', { contentKind, contentId });
      setNote(result.message || 'Report received. The other person is not told who sent it.');
      setSent(true);
    } catch (err) {
      setError(formatAxiosError(err, 'Could not send the report.'));
    } finally {
      setBusy(false);
    }
  };

  const block = async () => {
    setBusy(true);
    setError('');
    try {
      await chatAPI.blockUser(target);
      onBlocked?.(target);
    } catch (err) {
      setError(formatAxiosError(err, 'Could not block this person.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.row}>
      <Pressable onPress={() => { setOpen(true); setSent(false); setError(''); }} style={styles.report}>
        <Text style={styles.reportText}>Report (Melden)</Text>
      </Pressable>
      <Pressable disabled={busy} onPress={() => void block()} style={styles.block}>
        <Text style={styles.blockText}>Block (Blockieren)</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.card}>
            <Text style={styles.title}>Report (Melden)</Text>
            {sent ? (
              <Text style={styles.body}>{note}</Text>
            ) : (
              REASONS.map((reason) => (
                <Pressable key={reason.id} disabled={busy} onPress={() => void report(reason.id)} style={styles.reason}>
                  {busy ? <ActivityIndicator color={shell.cyan} /> : <Text style={styles.reasonText}>{reason.label}</Text>}
                </Pressable>
              ))
            )}
            <Pressable onPress={() => setOpen(false)} style={styles.close}>
              <Text style={styles.reasonText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

export function PrivacyPolicyLink() {
  return (
    <Text style={styles.policyText}>Privacy Policy, Terms, and Community Guidelines are drafts inside the app. A lawyer has to replace them before submission.</Text>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  report: { borderWidth: 1, borderColor: shell.cyan, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  reportText: { color: shell.cyan, fontSize: 12, fontWeight: '700' },
  block: { borderWidth: 1, borderColor: '#ff4d6d', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  blockText: { color: '#ff4d6d', fontSize: 12, fontWeight: '700' },
  error: { color: '#ffb4c8', fontSize: 12, width: '100%' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.62)', justifyContent: 'center', padding: 24 },
  card: { backgroundColor: '#16121c', borderRadius: 16, padding: 18, gap: 10 },
  title: { color: shell.white, fontSize: 18, fontWeight: '700' },
  body: { color: shell.text, fontSize: 15, lineHeight: 22 },
  reason: { borderWidth: 1, borderColor: shell.line, borderRadius: 10, padding: 12 },
  reasonText: { color: shell.white, fontWeight: '600' },
  close: { alignSelf: 'flex-end', padding: 8 },
  policy: { marginTop: 12, paddingVertical: 10 },
  policyText: { color: shell.cyan, fontSize: 15, fontWeight: '700', textDecorationLine: 'underline' },
});
