import { sanitizeForStorage, LIMITS } from '../utils/sanitize.js';

export const PARTNERSHIP_STYLES = [
  'traditional_provider',
  'proportional_teamwork',
  'equal_partnership',
  'ambition_growth',
] as const;

export type PartnershipStyle = (typeof PARTNERSHIP_STYLES)[number];

export const PARTNERSHIP_STYLE_LABELS: Record<PartnershipStyle, string> = {
  traditional_provider: 'Traditional Provider & Homemaker Dynamic',
  proportional_teamwork: 'Proportional Teamwork (e.g., 70/30 Split)',
  equal_partnership: '50/50 Modern Partnership',
  ambition_growth: 'Ambition & Growth-Focused (Building Together)',
};

export interface RoadmapGoal {
  title: string;
  progress: number;
}

export function normalizePartnershipStyle(value: unknown): PartnershipStyle | null {
  return PARTNERSHIP_STYLES.includes(value as PartnershipStyle) ? (value as PartnershipStyle) : null;
}

export function normalizeRoadmapGoals(value: unknown): RoadmapGoal[] {
  if (!Array.isArray(value)) return [];
  const goals: RoadmapGoal[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const title = sanitizeForStorage((item as { title?: unknown }).title, LIMITS.SHORT_LABEL);
    if (!title) continue;
    const raw = Number((item as { progress?: unknown }).progress);
    const progress = Number.isFinite(raw) ? Math.max(0, Math.min(100, Math.round(raw))) : 0;
    goals.push({ title, progress });
    if (goals.length >= 3) break;
  }
  return goals;
}

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((part) => part.length >= 3);
}

export function effortBadges(user: {
  photoVerifiedAt?: string | Date | null;
  isVerified?: boolean;
  roadmapGoals?: RoadmapGoal[];
  connectionStreak?: number;
}): string[] {
  const badges: string[] = [];
  if (user.photoVerifiedAt || user.isVerified) badges.push('Verified Profile');
  const goals = user.roadmapGoals || [];
  if (goals.some((goal) => goal.progress >= 40)) badges.push('Follows Through on Plans');
  if (goals.length > 0 || (user.connectionStreak || 0) >= 3) badges.push('Goal-Driven');
  return badges;
}

export function alignmentSummary(
  viewer: {
    partnershipStyle?: string | null;
    roadmapGoals?: RoadmapGoal[];
    growthGoals?: string[];
    photoVerifiedAt?: string | Date | null;
    isVerified?: boolean;
    connectionStreak?: number;
  },
  candidate: {
    partnershipStyle?: string | null;
    roadmapGoals?: RoadmapGoal[];
    growthGoals?: string[];
    photoVerifiedAt?: string | Date | null;
    isVerified?: boolean;
    connectionStreak?: number;
  }
) {
  let score = 28;
  const viewerStyle = normalizePartnershipStyle(viewer.partnershipStyle);
  const candidateStyle = normalizePartnershipStyle(candidate.partnershipStyle);
  if (viewerStyle && candidateStyle) {
    score += viewerStyle === candidateStyle ? 28 : 8;
  }
  const viewerTokens = new Set([
    ...(viewer.roadmapGoals || []).flatMap((goal) => tokens(goal.title)),
    ...(viewer.growthGoals || []).flatMap((goal) => tokens(goal)),
  ]);
  const candidateTokens = [
    ...(candidate.roadmapGoals || []).flatMap((goal) => tokens(goal.title)),
    ...(candidate.growthGoals || []).flatMap((goal) => tokens(goal)),
  ];
  const shared = candidateTokens.filter((token) => viewerTokens.has(token));
  score += Math.min(24, shared.length * 8);
  const reliability = Math.min(
    100,
    40 +
      ((candidate.photoVerifiedAt || candidate.isVerified) ? 25 : 0) +
      Math.min(20, (candidate.connectionStreak || 0) * 4) +
      Math.round(((candidate.roadmapGoals || []).reduce((sum, goal) => sum + goal.progress, 0) / Math.max(1, (candidate.roadmapGoals || []).length || 1)) * 0.15)
  );
  score += Math.round(reliability * 0.2);
  const alignment = Math.max(0, Math.min(100, score));
  return {
    alignment,
    reliability,
    sharedDirection: shared.slice(0, 4),
    partnershipMatch: Boolean(viewerStyle && candidateStyle && viewerStyle === candidateStyle),
    label:
      alignment >= 75
        ? 'Strong shared direction'
        : alignment >= 50
          ? 'Promising overlap'
          : 'Different pace — worth a conversation',
  };
}
