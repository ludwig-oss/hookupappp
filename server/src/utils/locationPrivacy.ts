/** Server-side distance labels. Never send another person's exact coordinates. */

export function roundDistanceMeters(meters: number): number {
  if (!Number.isFinite(meters) || meters < 0) return 0;
  if (meters < 100) return Math.max(10, Math.round(meters / 10) * 10);
  if (meters < 1000) return Math.round(meters / 50) * 50;
  return Math.round(meters / 100) * 100;
}

export function distanceLabel(meters: number, sameVenue = false): string {
  if (sameVenue) return 'In the same venue zone';
  const rounded = roundDistanceMeters(meters);
  if (rounded < 1000) return `~${rounded} m away`;
  const km = Math.max(1, Math.round(rounded / 1000));
  return `~${km} km away`;
}

export function stripExactLocation<T extends Record<string, unknown>>(row: T): Omit<T, 'location' | 'homeLocation' | 'lat' | 'lon'> {
  const next = { ...row };
  delete next.location;
  delete next.homeLocation;
  delete next.lat;
  delete next.lon;
  return next;
}
