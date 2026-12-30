/** Seeded demo / simulator accounts must never appear in live discovery. */
export function isPlaceholderUserId(id: string | null | undefined): boolean {
  if (!id) return false;
  return id.startsWith('demo-') || id.startsWith('sim_') || id.startsWith('wheel_fill_');
}
