export const STYLIST_VETTING_WARNING =
  'These listings come from Google Places star ratings. This app has not licensed, interviewed, or vetted them. A high rating is not proof of skill, hygiene, or safety. Confirm the stylist’s license, portfolio, and a consultation before you book. Sculptural and editorial hair can damage hair when the technique is wrong.';

export interface LocalStylist {
  name: string;
  rating: number | null;
  ratings: number | null;
  address: string;
  mapsUrl: string;
  openNow: boolean | null;
}

export interface StylistSearch {
  configured: boolean;
  warning: string;
  stylists: LocalStylist[];
  detail: string;
}

function placesKey(): string {
  return (process.env.GOOGLE_PLACES_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
}

export async function findLocalStylists(lat: number, lng: number, technique: string): Promise<StylistSearch> {
  const warning = STYLIST_VETTING_WARNING;
  const key = placesKey();
  if (!key) {
    return {
      configured: false,
      warning,
      stylists: [],
      detail: 'Add GOOGLE_API_KEY with the Places API enabled in server/.env.',
    };
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { configured: true, warning, stylists: [], detail: 'A map location is required.' };
  }
  const endpoint = new URL('https://maps.googleapis.com/maps/api/place/nearbysearch/json');
  endpoint.searchParams.set('location', `${lat},${lng}`);
  endpoint.searchParams.set('radius', '8000');
  endpoint.searchParams.set('type', 'hair_care');
  endpoint.searchParams.set('keyword', `${technique} hair salon stylist`.slice(0, 80));
  endpoint.searchParams.set('key', key);
  const res = await fetch(endpoint, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) {
    return { configured: true, warning, stylists: [], detail: 'Google Places did not answer.' };
  }
  const data = (await res.json()) as {
    status?: string;
    results?: Array<{
      name?: string;
      rating?: number;
      user_ratings_total?: number;
      vicinity?: string;
      place_id?: string;
      opening_hours?: { open_now?: boolean };
    }>;
  };
  if (data.status && data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
    return { configured: true, warning, stylists: [], detail: `Google Places: ${data.status}.` };
  }
  const stylists = (data.results || []).slice(0, 8).map((row) => ({
    name: String(row.name || 'Salon'),
    rating: typeof row.rating === 'number' ? row.rating : null,
    ratings: typeof row.user_ratings_total === 'number' ? row.user_ratings_total : null,
    address: String(row.vicinity || ''),
    mapsUrl: row.place_id
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(String(row.name || 'salon'))}&query_place_id=${encodeURIComponent(row.place_id)}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${row.name || 'salon'} ${row.vicinity || ''}`)}`,
    openNow: typeof row.opening_hours?.open_now === 'boolean' ? row.opening_hours.open_now : null,
  }));
  return {
    configured: true,
    warning,
    stylists,
    detail: stylists.length ? 'Highest-rated salons near you. Read the warning before you open a map.' : 'No salons in that radius.',
  };
}
