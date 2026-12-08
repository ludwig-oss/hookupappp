import { StyleSheet, Text, View } from 'react-native';

const RULES = [
  'Harassment, threats, stalking, hate, discrimination, impersonation, scams, spam, coercion, and unwanted sexual messages are not allowed.',
  'Explicit sexual content, pornography, escorting, prostitution, sexual services, and asking for money for sex are not allowed.',
  'Sexual content involving anyone under 18 is forbidden. This dating service is for adults 18 and older.',
  'Do not share someone else’s address, phone number, or intimate images without their consent.',
  'Ban evasion and repeating abuse after a block or report is not allowed.',
];

/** Draft for review before App Store submission. This is not legal advice. */
export function CommunityGuidelines() {
  return (
    <View style={styles.wrap}>
      <Text style={styles.draft}>Draft for a lawyer to replace before App Store submission. This is not legal advice.</Text>
      <Text style={styles.title}>Community Guidelines</Text>
      <Text style={styles.body}>Hook Up is an adult dating app. Report and Block are free. A report does not show your name to the other person.</Text>
      {RULES.map((rule) => (
        <Text key={rule} style={styles.body}>{`• ${rule}`}</Text>
      ))}
      <Text style={styles.body}>If you are in immediate danger, contact local emergency services. The app cannot send the police for you.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  draft: { color: '#fde68a', fontSize: 13, lineHeight: 18 },
  title: { color: '#f4efe8', fontSize: 18, fontWeight: '700' },
  body: { color: 'rgba(255,255,255,0.86)', fontSize: 14, lineHeight: 20 },
});
