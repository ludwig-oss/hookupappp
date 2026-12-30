export const PLACE_OPTIONS = [
  { id: 'park', label: 'Park' },
  { id: 'library', label: 'Library' },
  { id: 'market', label: 'Market' },
  { id: 'museum', label: 'Museum' },
  { id: 'cafe', label: 'Cafe' },
  { id: 'thrift', label: 'Thrift / shops' },
  { id: 'street', label: 'Neighborhood walk' },
  { id: 'garden', label: 'Garden' },
  { id: 'community', label: 'Community spot' },
  { id: 'transit', label: 'Transit / plaza' },
] as const;

export type PlaceId = (typeof PLACE_OPTIONS)[number]['id'];

const PLACE_KEYWORDS: Record<string, string[]> = {
  park: ['park', 'playground', 'recreation ground', 'picnic'],
  library: ['library'],
  market: ['market', 'farmers', 'bazaar'],
  museum: ['museum', 'gallery'],
  cafe: ['cafe', 'café', 'coffee'],
  thrift: ['thrift', 'charity shop', 'mall', 'shopping', 'boutique'],
  street: ['street', 'road', 'neighbourhood', 'neighborhood', 'walk'],
  garden: ['garden', 'botanic'],
  community: ['community', 'volunteer', 'food bank', 'hall'],
  transit: ['station', 'transit', 'bus', 'train', 'subway', 'plaza', 'metro'],
  home: ['home', 'house', 'apartment'],
};

const HEADED_KEY = 'headed-today';

export function isMovementPlace(placeType: string): boolean {
  return Boolean(placeType) && placeType !== 'home';
}

export function isMovementText(text: string): boolean {
  return /\b(walk|stroll|park|picnic|hike|neighborhood|neighbourhood|photo walk|field day|garden|market|transit)\b/i.test(text);
}

export function placeFromText(text: string): string {
  const hay = text.toLowerCase();
  for (const [place, words] of Object.entries(PLACE_KEYWORDS)) {
    if (words.some((word) => hay.includes(word))) return place;
  }
  return '';
}

export function matchesPlace(placeType: string, detected: string): boolean {
  if (!placeType || !detected) return false;
  if (placeType === detected) return true;
  if (placeType === 'street' && (detected === 'park' || detected === 'transit')) return true;
  if (placeType === 'garden' && detected === 'park') return true;
  return false;
}

export function readHeadedToday(): string {
  try {
    return sessionStorage.getItem(HEADED_KEY) || '';
  } catch {
    return '';
  }
}

export function writeHeadedToday(place: string): void {
  try {
    if (place) sessionStorage.setItem(HEADED_KEY, place);
    else sessionStorage.removeItem(HEADED_KEY);
  } catch {
    /* ignore */
  }
}

export async function detectCurrentPlace(
  reverseGeocode: (lat: number, lon: number) => Promise<{ displayName?: string; city?: string }>,
): Promise<{ place: string; label: string }> {
  const position = await new Promise<GeolocationPosition>((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Location is not available in this browser.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 12000 });
  });
  const geo = await reverseGeocode(position.coords.latitude, position.coords.longitude);
  const label = geo.displayName || geo.city || 'Current area';
  return { place: placeFromText(label), label };
}
