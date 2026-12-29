import { Text, View } from 'react-native';
import type { ProfileData } from '../../api/profile';
import { shell } from './chrome';

const STYLE_LABELS: Record<string, string> = {
  traditional_provider: 'Traditional Provider & Homemaker Dynamic',
  proportional_teamwork: 'Proportional Teamwork (e.g., 70/30 Split)',
  equal_partnership: '50/50 Modern Partnership',
  ambition_growth: 'Ambition & Growth-Focused (Building Together)',
};

export function PartnershipProfileBlock({ profile }: { profile: ProfileData | null }) {
  const styleLabel =
    profile?.partnershipStyleLabel ||
    (profile?.partnershipStyle ? STYLE_LABELS[profile.partnershipStyle] || profile.partnershipStyle.replace(/_/g, ' ') : '');
  const badges = profile?.effortBadges || [];
  const goals = (profile?.roadmapGoals || []).filter((goal) => goal.title).slice(0, 3);

  return (
    <View style={{ marginTop: 12, gap: 8 }}>
      {styleLabel ? (
        <View
          style={{
            alignSelf: 'flex-start',
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: 'rgba(255, 143, 171, 0.45)',
            backgroundColor: 'rgba(255, 107, 157, 0.18)',
          }}
        >
          <Text style={{ color: shell.white, fontSize: 12 }}>{styleLabel}</Text>
        </View>
      ) : null}
      {badges.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {badges.map((badge) => (
            <View
              key={badge}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: 'rgba(255, 143, 171, 0.45)',
                backgroundColor: 'rgba(255, 107, 157, 0.18)',
              }}
            >
              <Text style={{ color: shell.white, fontSize: 12 }}>{badge}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <Text style={{ color: shell.white, fontSize: 16, fontWeight: '700' }}>My 3-Year Vision & Roadmap</Text>
      {goals.length === 0 ? (
        <Text style={{ color: shell.muted, fontSize: 12 }}>No 3-year roadmap milestones yet.</Text>
      ) : (
        goals.map((goal) => (
          <View key={goal.title} style={{ gap: 4 }}>
            <Text style={{ color: shell.text }}>{goal.title}</Text>
            <View style={{ height: 10, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
              <View
                style={{
                  width: `${Math.max(0, Math.min(100, goal.progress))}%`,
                  height: '100%',
                  backgroundColor: shell.pink,
                }}
              />
            </View>
            <Text style={{ color: shell.muted, fontSize: 12 }}>{goal.progress}%</Text>
          </View>
        ))
      )}
    </View>
  );
}
