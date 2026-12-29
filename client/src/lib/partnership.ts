export const PARTNERSHIP_STYLE_OPTIONS = [
  { id: 'traditional_provider', label: 'Traditional Provider & Homemaker Dynamic' },
  { id: 'proportional_teamwork', label: 'Proportional Teamwork (e.g., 70/30 Split)' },
  { id: 'equal_partnership', label: '50/50 Modern Partnership' },
  { id: 'ambition_growth', label: 'Ambition & Growth-Focused (Building Together)' },
] as const;

export type PartnershipStyleId = (typeof PARTNERSHIP_STYLE_OPTIONS)[number]['id'];

export interface RoadmapGoal {
  title: string;
  progress: number;
}

export function partnershipLabel(id?: string | null): string | null {
  return PARTNERSHIP_STYLE_OPTIONS.find((item) => item.id === id)?.label || null;
}
