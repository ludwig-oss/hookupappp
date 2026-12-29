import { createHash } from 'crypto';
import { Request, Response } from 'express';
import {
  createBuzz,
  getBuzzesForUser,
  getSentBuzzes,
  respondToBuzz,
  getNearbyUsers,
  getVenueCounts,
  getCountsForOsmVenues,
  getComfortingMessage,
  findPendingBetween,
  deleteBuzz,
} from '../models/connections.js';
import { updateUserLocation, getUserById, updateUserProfile } from '../models/user.js';
import { ensureMatchConversation } from '../models/chat.js';
import { fetchVenuesByType, fetchAnyNamedVenues, fetchVenuesByName, OsmVenue } from '../utils/overpass.js';
import { sanitizeBuzzLocation } from '../utils/sanitize.js';
import { sendPushToUser } from '../realtime/push.js';
import { textForUser } from '../utils/localizeForUser.js';

export const sendBuzz = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId as string | undefined;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { toUserId, location } = req.body;
    if (!toUserId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const alreadyWaiting = await findPendingBetween(toUserId, userId);
    if (alreadyWaiting) {
      return res.json({
        needsResponse: true,
        buzzId: alreadyWaiting.id,
        message: 'They already showed interest. Accept or decline.',
      });
    }

    const buzz = await createBuzz({
      fromUserId: userId,
      toUserId,
      location: sanitizeBuzzLocation(location),
    });

    const raced = await findPendingBetween(toUserId, userId);
    if (raced) {
      await deleteBuzz(buzz.id, userId);
      return res.json({
        needsResponse: true,
        buzzId: raced.id,
        message: 'They already showed interest. Accept or decline.',
      });
    }

    void (async () => {
      const title = await textForUser(toUserId, 'Someone nearby is interested');
      const body = await textForUser(toUserId, 'Accept to talk, or decline. You are added to chat only if you accept.');
      await sendPushToUser(toUserId, {
        title,
        body,
        data: { type: 'buzz_incoming', vibrate: '1' },
      }, 'interest');
    })().catch(() => {});

    res.json({ message: 'Interest sent. They can accept or decline.', buzz });
  } catch (error: any) {
    console.error('Send buzz error:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
};

export const getMyBuzzes = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId as string | undefined;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const receivedRaw = await getBuzzesForUser(userId);
    let sent = await getSentBuzzes(userId);

    const received = await Promise.all(
      receivedRaw.map(async (b) => {
        const fromUser = await getUserById(b.fromUserId);
        return {
          ...b,
          fromUserProfilePicture: fromUser?.profilePicture ?? null,
          fromUserName: fromUser?.name ?? null,
          fromUsername: fromUser?.username ?? null,
        };
      })
    );

    sent = sent.map((b) => (b.status === 'rejected' ? { ...b, comfortingMessageForSender: getComfortingMessage() } : b));

    res.json({ received, sent });
  } catch (error) {
    console.error('Get buzzes error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const respondBuzz = async (req: Request, res: Response) => {
  try {
    const { buzzId, response } = req.body;
    const userId = (req as any).userId as string | undefined;
    const validResponses = ['accepted', 'rejected', 'talk_later'];
    if (!buzzId || !validResponses.includes(response)) {
      return res.status(400).json({ error: 'Buzz ID and response (accepted, rejected, or talk_later) are required' });
    }
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const result = await respondToBuzz(String(buzzId), response, userId);
    if (!result) {
      return res.status(404).json({ error: 'Buzz not found' });
    }
    const buzz = result.buzz;
    const otherId = buzz.fromUserId === userId ? buzz.toUserId : buzz.fromUserId;

    if ((response === 'accepted' || response === 'talk_later') && otherId) {
      void import('../models/circlePrivacy.js').then(({ recordInteraction }) => recordInteraction(userId, otherId, 'match')).catch(() => undefined);
      try {
        await ensureMatchConversation(userId, otherId);
      } catch (chatErr: any) {
        if (chatErr?.code === 'CHAT_LIMIT') {
          return res.status(403).json({ error: chatErr.message, code: 'CHAT_LIMIT', capacity: chatErr.capacity });
        }
        // Accept must still succeed even if the opener message fails (common with mocks / racey JSON writes)
        console.error('ensureMatchConversation after buzz accept:', chatErr);
      }
      void (async () => {
        const title = await textForUser(otherId, 'They accepted your interest');
        const body = await textForUser(otherId, 'You can talk in Communications now.');
        await sendPushToUser(otherId, {
          title,
          body,
          data: { type: 'buzz_accepted', vibrate: '1' },
        }, 'matches');
      })().catch(() => {});
      return res.json({
        buzz: {
          ...buzz,
          createdAt: buzz.createdAt instanceof Date ? buzz.createdAt.toISOString() : buzz.createdAt,
          respondedAt:
            buzz.respondedAt instanceof Date ? buzz.respondedAt.toISOString() : buzz.respondedAt ?? null,
        },
        comfortingMessage: result.comfortingMessage,
        openChat: true,
        chatUserId: otherId,
      });
    }
    if (response === 'rejected' && otherId) {
      void (async () => {
        const title = await textForUser(otherId, 'Not interested');
        const body = await textForUser(otherId, 'They declined. They were not added to chat.');
        await sendPushToUser(otherId, {
          title,
          body,
          data: { type: 'buzz_rejected', vibrate: '1' },
        }, 'interest');
      })().catch(() => {});
    }
    res.json({
      buzz: {
        ...buzz,
        createdAt: buzz.createdAt instanceof Date ? buzz.createdAt.toISOString() : buzz.createdAt,
        respondedAt:
          buzz.respondedAt instanceof Date ? buzz.respondedAt.toISOString() : buzz.respondedAt ?? null,
      },
      comfortingMessage: result.comfortingMessage,
    });
  } catch (error: any) {
    console.error('Respond to buzz error:', error);
    const msg = String(error?.message || 'Internal server error');
    const status = /not found|already responded/i.test(msg) ? 400 : 500;
    res.status(status).json({ error: msg });
  }
};

export const getMyLocation = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const user = await getUserById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const loc = user.location;
    res.json({
      lat: loc?.lat ?? null,
      lon: loc?.lon ?? null,
      accuracy: loc?.accuracy ?? null,
      updatedAt: loc?.updatedAt ?? null,
      city: user.city ?? '',
      country: user.country ?? '',
    });
  } catch (error) {
    console.error('Get my location error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

function headerValue(req: Request, name: string): string {
  const v = req.headers[name];
  if (Array.isArray(v)) return v[0] || '';
  return typeof v === 'string' ? v : '';
}

function isPrivateIp(ip: string): boolean {
  if (!ip) return true;
  const host = ip.replace(/^::ffff:/, '').trim();
  if (!host || host === '::1' || host === '0.0.0.0') return true;
  if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) return true;
  const m = /^172\.(\d+)\./.exec(host);
  if (m) {
    const n = Number(m[1]);
    if (n >= 16 && n <= 31) return true;
  }
  return host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80');
}

/** Real phone IP. The site proxies through Vercel, so prefer the header Vercel sets. */
function clientIp(req: Request): string {
  const candidates = [
    headerValue(req, 'x-vercel-forwarded-for'),
    headerValue(req, 'cf-connecting-ip'),
    headerValue(req, 'x-real-ip'),
    headerValue(req, 'x-forwarded-for'),
    req.ip || req.socket?.remoteAddress || '',
  ];
  for (const raw of candidates) {
    for (const part of raw.split(',')) {
      const ip = part.trim().replace(/^::ffff:/, '');
      if (ip && !isPrivateIp(ip)) return ip;
    }
  }
  return '';
}

function networkKeyFor(req: Request): string | undefined {
  const ip = clientIp(req);
  if (!ip) return undefined;
  return createHash('sha256').update(ip).digest('hex').slice(0, 24);
}

async function readJson(url: string): Promise<Record<string, unknown> | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7000);
  try {
    const response = await fetch(url, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'ASWP/1.0 (Connections location)' },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as Record<string, unknown>;
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Approximate place from the phone's public IP when GPS is blocked. Same wifi → same pin. */
export const locateByIp = async (req: Request, res: Response) => {
  try {
    const ip = clientIp(req);
    if (!ip) return res.json({ lat: null, lon: null });

    const who = await readJson(`https://ipwho.is/${encodeURIComponent(ip)}`);
    const whoLat = Number(who?.latitude);
    const whoLon = Number(who?.longitude);
    if (who?.success !== false && Number.isFinite(whoLat) && Number.isFinite(whoLon)) {
      return res.json({
        lat: whoLat,
        lon: whoLon,
        accuracy: 8000,
        city: typeof who?.city === 'string' ? who.city : '',
        country: typeof who?.country === 'string' ? who.country : '',
        countryCode: typeof who?.country_code === 'string' ? who.country_code.toUpperCase() : '',
        source: 'ip',
      });
    }

    const api = await readJson(`https://ipapi.co/${encodeURIComponent(ip)}/json/`);
    const apiLat = Number(api?.latitude);
    const apiLon = Number(api?.longitude);
    if (Number.isFinite(apiLat) && Number.isFinite(apiLon) && !api?.error) {
      return res.json({
        lat: apiLat,
        lon: apiLon,
        accuracy: 8000,
        city: typeof api?.city === 'string' ? api.city : '',
        country: typeof api?.country_name === 'string' ? api.country_name : '',
        countryCode: typeof api?.country_code === 'string' ? String(api.country_code).toUpperCase() : '',
        source: 'ip',
      });
    }

    return res.json({ lat: null, lon: null });
  } catch (error) {
    console.error('IP location error:', error);
    return res.json({ lat: null, lon: null });
  }
};

export const updateLocation = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId as string | undefined;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { lat, lon, accuracy, venue, venueType, connectionsVisible } = req.body;
    const latNum = Number(lat);
    const lonNum = Number(lon);
    if (!Number.isFinite(latNum) || !Number.isFinite(lonNum)) {
      return res.status(400).json({ error: 'Latitude and longitude are required' });
    }

    const networkKey = networkKeyFor(req);
    const parsedAcc = Number(accuracy);
    const nextAccuracy = Number.isFinite(parsedAcc) && parsedAcc > 0 ? parsedAcc : undefined;
    await updateUserLocation(userId, {
      lat: latNum,
      lon: lonNum,
      ...(nextAccuracy != null ? { accuracy: nextAccuracy } : {}),
      ...(networkKey ? { networkKey } : {}),
    });

    const city = typeof req.body.city === 'string' ? req.body.city.trim() : '';
    const country = typeof req.body.country === 'string' ? req.body.country.trim() : '';
    const profilePatch: { connectionsVisible?: boolean; city?: string; country?: string } = {};
    if (typeof connectionsVisible === 'boolean') {
      profilePatch.connectionsVisible = connectionsVisible;
    } else {
      const user = await getUserById(userId);
      if (user && user.connectionsVisible === undefined) profilePatch.connectionsVisible = true;
    }
    if (city) profilePatch.city = city;
    if (country) profilePatch.country = country;
    if (Object.keys(profilePatch).length > 0) {
      await updateUserProfile(userId, profilePatch);
    }

    void import('../models/nearbyHints.js').then(({ refreshNearbyHint }) => refreshNearbyHint(userId)).catch(() => undefined);
    res.json({ message: 'Location updated successfully' });
  } catch (error) {
    console.error('Update location error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getConnectionPrefs = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const user = await getUserById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ connectionsVisible: user.connectionsVisible !== false });
  } catch (error) {
    console.error('Get connection prefs error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const patchConnectionVisibility = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const { connectionsVisible } = req.body as { connectionsVisible?: boolean };
    if (typeof connectionsVisible !== 'boolean') {
      return res.status(400).json({ error: 'connectionsVisible boolean required' });
    }
    const user = await updateUserProfile(userId, { connectionsVisible });
    res.json({ connectionsVisible: user?.connectionsVisible !== false });
  } catch (error) {
    console.error('Patch connection visibility error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getNearby = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId as string | undefined;
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const lat = parseFloat(req.query.lat as string);
    const lon = parseFloat(req.query.lon as string);
    const radius = parseInt(req.query.radius as string, 10) || 50;
    const accuracyRaw = parseFloat(req.query.accuracy as string);
    const accuracy = Number.isFinite(accuracyRaw) ? accuracyRaw : undefined;

    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return res.status(400).json({ error: 'Latitude and longitude are required' });
    }

    const nearby = await getNearbyUsers(userId, lat, lon, radius, accuracy);
    void import('../models/dailyMomentum.js').then(({ recordMomentum }) => recordMomentum(userId, 'picks')).catch(() => undefined);
    try {
      const { getUserById } = await import('../models/user.js');
      const { decorateDiscoveryUser, discoveryScore, matchesDiscoveryFilters } = await import('../models/connectionMechanics.js');
      const viewer = await getUserById(userId);
      const decorated = [];
      for (const row of nearby) {
        const full = await getUserById(row.id);
        if (!full) continue;
        if (viewer && !matchesDiscoveryFilters(viewer, full, {
          verifiedOnly: viewer.discoverVerifiedOnly,
          relationshipIntent: viewer.discoverRelationshipIntent,
        })) continue;
        const extra = await decorateDiscoveryUser(userId, row, full);
        decorated.push({
          ...extra,
          discoveryScore: await discoveryScore(full),
          circleQuiet: Boolean((row as { circleQuiet?: boolean }).circleQuiet),
        });
      }
      decorated.sort((a, b) => {
        if (Boolean(a.circleQuiet) !== Boolean(b.circleQuiet)) return a.circleQuiet ? 1 : -1;
        return (b.discoveryScore || 0) - (a.discoveryScore || 0);
      });
      return res.json({ users: decorated });
    } catch {
      res.json({ users: nearby });
    }
  } catch (error) {
    console.error('Get nearby users error:', error);
    const msg = error instanceof Error ? error.message : 'Internal server error';
    res.status(500).json({ error: msg || 'Internal server error' });
  }
};

export const getVenues = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId as string | undefined;
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const lat = parseFloat(req.query.lat as string);
    const lon = parseFloat(req.query.lon as string);
    const radius = parseInt(req.query.radius as string) || 1000;

    if (!lat || !lon) {
      return res.status(400).json({ error: 'Latitude and longitude are required' });
    }

    const venues = await getVenueCounts(userId, lat, lon, radius);
    res.json({ venues });
  } catch (error) {
    console.error('Get venue counts error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getComfortingMsg = async (req: Request, res: Response) => {
  try {
    const message = getComfortingMessage();
    res.json({ message });
  } catch (error) {
    console.error('Get comforting message error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const SEARCH_PLACES_RADIUS_M = 2500;
const SEARCH_ANY_RADIUS_M = 4000;
const VALID_PLACE_TYPES = ['bar', 'supermarket', 'mall', 'park', 'amusement_park', 'cinema', 'club', 'cafe', 'restaurant', 'gym', 'museum', 'library', 'theatre', 'shopping'];
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org';
const NOMINATIM_REVERSE = `${NOMINATIM_URL}/reverse`;
const USER_AGENT = 'ASWP/1.0 (Connections live location)';

function mergeOsmVenues(...lists: OsmVenue[][]): OsmVenue[] {
  const seen = new Set<string>();
  const out: OsmVenue[] = [];
  for (const list of lists) {
    for (const v of list) {
      const key = `${v.lat.toFixed(5)}-${v.lon.toFixed(5)}-${v.name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(v);
    }
  }
  return out;
}

/** Search real places — type optional ("none" = any place/shop by name). Live OSM + Nominatim. */
export const searchPlaces = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const q = (req.query.q as string)?.trim();
    const typeRaw = ((req.query.type as string) || 'none').toLowerCase().trim();
    if (!q) return res.status(400).json({ error: 'Query q (location or place name, e.g. Berlin) is required' });

    const placeType =
      !typeRaw || typeRaw === 'none' || typeRaw === 'any'
        ? null
        : VALID_PLACE_TYPES.includes(typeRaw)
          ? typeRaw
          : null;

    const geoLimit = placeType ? 1 : 15;
    const geoUrl = `${NOMINATIM_URL}/search?q=${encodeURIComponent(q)}&format=json&limit=${geoLimit}&addressdetails=0`;
    let geoRes: Awaited<ReturnType<typeof fetch>>;
    try {
      geoRes = await fetch(geoUrl, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(15_000),
      });
    } catch (fetchErr: unknown) {
      const msg = String((fetchErr as Error)?.message || fetchErr);
      console.error('Nominatim search fetch failed:', msg);
      if (/certificate|UNABLE_TO_VERIFY|SSL|TLS/i.test(msg)) {
        return res.status(502).json({
          error:
            'Map lookup blocked by TLS on this machine. Restart with NODE_OPTIONS=--use-system-ca (npm run dev:sim already sets this).',
        });
      }
      return res.status(502).json({ error: 'Could not reach map geocoder. Try again in a moment.' });
    }
    if (!geoRes.ok) return res.status(502).json({ error: 'Geocoding unavailable' });
    const geoData = await geoRes.json();
    const hits = Array.isArray(geoData) ? geoData : [];
    const first = hits[0];
    if (!first || first.lat == null || first.lon == null) {
      return res.json({ places: [], message: 'Location not found. Try a different city, shop, or place name.' });
    }
    const lat = parseFloat(first.lat);
    const lon = parseFloat(first.lon);

    let osmVenues: OsmVenue[];
    if (placeType) {
      osmVenues = await fetchVenuesByType(lat, lon, SEARCH_PLACES_RADIUS_M, placeType);
      if (!osmVenues.length) {
        // Still return the geocoded pin so preference counts can show for that spot
        osmVenues = [
          {
            id: Number(first.osm_id) || -1,
            name: String(first.display_name || q).split(',')[0]?.trim() || q,
            venueType: placeType,
            lat,
            lon,
          },
        ];
      }
    } else {
      // Any place: the searched spots themselves + OSM name matches + nearby named shops/POIs (live map)
      const fromNominatim: OsmVenue[] = hits
        .map((h: any, i: number) => {
          const hLat = parseFloat(h.lat);
          const hLon = parseFloat(h.lon);
          if (!Number.isFinite(hLat) || !Number.isFinite(hLon)) return null;
          const display = String(h.display_name || q).split(',')[0]?.trim() || q;
          return {
            id: Number(h.osm_id) || -(i + 1),
            name: display,
            venueType: String(h.type || h.class || 'place'),
            lat: hLat,
            lon: hLon,
          } as OsmVenue;
        })
        .filter(Boolean) as OsmVenue[];

      const [byName, nearbyAny] = await Promise.all([
        fetchVenuesByName(lat, lon, SEARCH_ANY_RADIUS_M, q).catch(() => [] as OsmVenue[]),
        fetchAnyNamedVenues(lat, lon, SEARCH_PLACES_RADIUS_M, 60).catch(() => [] as OsmVenue[]),
      ]);

      const qLower = q.toLowerCase();
      const namePreferred = nearbyAny.filter((v) => v.name.toLowerCase().includes(qLower.split(/\s+/)[0] || qLower));
      osmVenues = mergeOsmVenues(fromNominatim, byName, namePreferred, nearbyAny).slice(0, 80);
    }

    const places = await getCountsForOsmVenues(userId, osmVenues);
    const mostConcentrated = places.length > 0 ? places[0] : null;
    res.json({
      places,
      locationName: first.display_name || q,
      mostConcentrated,
      liveMap: true,
    });
  } catch (error) {
    console.error('Search places error:', error);
    const msg = error instanceof Error ? error.message : 'Search failed';
    res.status(500).json({ error: msg || 'Search failed' });
  }
};

/** Forward geocode: place name (e.g. "Berlin") -> lat, lon, displayName */
export async function forwardGeocode(req: Request, res: Response) {
  try {
    const q = (req.query.q as string)?.trim();
    if (!q) {
      return res.status(400).json({ error: 'Query q (place name) is required' });
    }
    const url = `${NOMINATIM_URL}/search?q=${encodeURIComponent(q)}&format=json&limit=1`;
    const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (!response.ok) return res.status(502).json({ error: 'Geocoding unavailable' });
    const data = await response.json();
    const first = Array.isArray(data) ? data[0] : null;
    if (!first || first.lat == null || first.lon == null) {
      return res.json({ lat: null, lon: null, displayName: null });
    }
    res.json({
      lat: parseFloat(first.lat),
      lon: parseFloat(first.lon),
      displayName: first.display_name || q,
    });
  } catch (error) {
    console.error('Forward geocode error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

export const reverseGeocode = async (req: Request, res: Response) => {
  try {
    const lat = parseFloat(req.query.lat as string);
    const lon = parseFloat(req.query.lon as string);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return res.status(400).json({ error: 'lat and lon required' });
    }
    const url = `${NOMINATIM_REVERSE}?lat=${lat}&lon=${lon}&format=json&addressdetails=1&accept-language=en`;
    const response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
    });
    if (!response.ok) {
      return res.status(502).json({ error: 'Geocoding service unavailable' });
    }
    const data = (await response.json()) as { address?: Record<string, string>; display_name?: string };
    const addr = data.address || {};
    const city = addr.city || addr.town || addr.village || addr.municipality || addr.county || '';
    const country = addr.country || '';
    const countryCode = (addr.country_code || '').toUpperCase();
    const displayName = data.display_name || [city, country].filter(Boolean).join(', ') || 'Unknown';
    res.json({ city, country, countryCode, displayName });
  } catch (error) {
    console.error('Reverse geocode error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
