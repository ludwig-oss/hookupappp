import { useState, useEffect, useContext, useRef, useCallback } from 'react';
import { AuthContext } from '../../context/AuthContext';
import { connectionsAPI, NearbyUser, VenueCount, Buzz } from '../../api/connections';
import { datingBattleAPI, type SpotlightCard } from '../../api/datingBattle';
import DatingBattle, { SpotlightLines } from './DatingBattle';
import { openChatWithUser } from '../../lib/openChat';
import { formatAxiosError } from '../../lib/apiError';
import { UgcSafetyActions } from '../UgcSafetyActions';
import { markLocationGranted, clearLocationGranted, isLocationGranted, readStoredCoords, nearbyPeopleRadiusMeters, resolveWorkingCoords, requestGpsFromUserTap, startGpsWatch } from '../../lib/locationSession';
import { askNotifyPermission, notifyDevice } from '../../lib/deviceNotify';
import SeeTranslation, { LocationSentence } from '../SeeTranslation';
import { isRtlLanguage } from '../../i18n/countryLanguage';
import { ensureInterestLocale, LOCATION_UPDATED_EVENT, useInterestLocale } from '../../i18n/useInterestLocale';
import { localizeLine } from '../../lib/localizeCopy';
import { hasHandledNearbyPerson, markProximityBannerShown, NEARBY_HANDLED_EVENT, takeConnectionsStartView } from '../../lib/proximitySession';
import './Widget.css';
import '../ChatCapacityBanner.css';
import DiscoveryExtras, { VibeBadges } from '../DiscoveryExtras';
import MissedVibesDrawer from '../MissedVibesDrawer';
import { sceneHubAPI } from '../../api/sceneHub';
import GrowthAllyPanel from '../GrowthAllyPanel';
import CircleOverlapModal from '../CircleOverlapModal';
import type { VibeUser } from '../../api/vibe';
import { demoIncomingBuzzes, demoNearbyUsers, isDemoBuzzId, isDemoNearbyId } from '../../lib/demoNearby';
import { openDemoChat } from '../../lib/demoChat';

const locationApi = {
  getMyLocation: () => connectionsAPI.getMyLocation(),
  forwardGeocode: (q: string) => connectionsAPI.forwardGeocode(q),
  updateLocation: (data: Parameters<typeof connectionsAPI.updateLocation>[0]) =>
    connectionsAPI.updateLocation(data),
  locateByIp: () => connectionsAPI.locateByIp(),
};

const VENUE_RADIUS_OPTIONS = [
  { value: 500, label: '500 m' },
  { value: 1000, label: '1 km' },
  { value: 2000, label: '2 km' },
  { value: 5000, label: '5 km' },
];

export interface PlaceCountOnly {
  venue: string;
  venueType: string;
  location: { lat: number; lon: number };
  count: number;
  preferenceHits?: number;
}

const NEARBY_PAGE_SIZE = 10;

function isCrowdedPlaceLabel(label: string | null | undefined): boolean {
  if (!label) return false;
  return /club|nightclub|disco|lounge|train|station|subway|metro|tram|platform|transit|bus\s*(stop|station)|airport/i.test(label);
}

function personMatchesQuery(q: string, name?: string | null, username?: string | null): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return [name, username].some((v) => String(v || '').toLowerCase().includes(s));
}

const PLACE_TYPES = [
  { value: 'none', label: 'None — any place / shop' },
  { value: 'bar', label: 'Bar' },
  { value: 'supermarket', label: 'Supermarket' },
  { value: 'mall', label: 'Mall' },
  { value: 'park', label: 'Park' },
  { value: 'amusement_park', label: 'Amusement park' },
  { value: 'cinema', label: 'Cinema' },
  { value: 'club', label: 'Club / Nightclub' },
  { value: 'cafe', label: 'Café' },
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'gym', label: 'Gym / Fitness' },
  { value: 'museum', label: 'Museum / Gallery' },
  { value: 'library', label: 'Library' },
  { value: 'theatre', label: 'Theatre' },
  { value: 'shopping', label: 'Shopping (any)' },
];

const ConnectionsWidget = () => {
  const { user } = useContext(AuthContext);
  const { lang, copy } = useInterestLocale(user?.country);
  const [comfortLang, setComfortLang] = useState(lang);
  const [view, setView] = useState<'main' | 'nearby' | 'venues' | 'buzzes' | 'search_places' | 'battle'>(() => takeConnectionsStartView() || 'main');
  const [venues, setVenues] = useState<VenueCount[]>([]);
  const [nearbyUsers, setNearbyUsers] = useState<NearbyUser[]>([]);
  const [buzzes, setBuzzes] = useState<{ received: Buzz[]; sent: Buzz[] }>({ received: [], sent: [] });
  const [location, setLocation] = useState<{ lat: number; lon: number; accuracy?: number } | null>(null);
  const [connectionsVisible, setConnectionsVisible] = useState(true);
  const [placeLabel, setPlaceLabel] = useState<string | null>(null);
  const [venueRadius, setVenueRadius] = useState(1000);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [comfortingMessage, setComfortingMessage] = useState<string | null>(null);
  const [spotlights, setSpotlights] = useState<Record<string, SpotlightCard>>({});
  const locationWatchRef = useRef<number | null>(null);
  const locationIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const buzzInitializedRef = useRef(false);
  const knownBuzzIdsRef = useRef<Set<string>>(new Set());

  const [searchPlaceQuery, setSearchPlaceQuery] = useState('');
  const [searchPlaceType, setSearchPlaceType] = useState('none');
  const [searchPlaceResults, setSearchPlaceResults] = useState<PlaceCountOnly[]>([]);
  const [searchPlaceLocationName, setSearchPlaceLocationName] = useState<string | null>(null);
  const [searchPlaceMostConcentrated, setSearchPlaceMostConcentrated] = useState<PlaceCountOnly | null>(null);
  const [searchPlacesLoading, setSearchPlacesLoading] = useState(false);
  const [locationDeclined, setLocationDeclined] = useState(false);
  const [requestingLocation, setRequestingLocation] = useState(false);
  const [handledRev, setHandledRev] = useState(0);
  const [personSearch, setPersonSearch] = useState('');
  const [listPage, setListPage] = useState(0);
  const [buzzPage, setBuzzPage] = useState(0);
  const [vibeUsers, setVibeUsers] = useState<VibeUser[]>([]);
  const [vibeLabel, setVibeLabel] = useState('');
  const [demoPassed, setDemoPassed] = useState<string[]>([]);
  const [demoSent, setDemoSent] = useState<string[]>([]);
  const [demoIncoming, setDemoIncoming] = useState(() => demoIncomingBuzzes());

  useEffect(() => {
    const onQueue = (event: Event) => {
      const detail = (event as CustomEvent).detail as { users?: VibeUser[]; query?: string };
      setVibeUsers(detail.users || []);
      setVibeLabel(detail.query || '');
    };
    window.addEventListener('vibe:queue', onQueue);
    return () => window.removeEventListener('vibe:queue', onQueue);
  }, []);

  useEffect(() => {
    const onHandled = () => setHandledRev((n) => n + 1);
    window.addEventListener(NEARBY_HANDLED_EVENT, onHandled);
    return () => window.removeEventListener(NEARBY_HANDLED_EVENT, onHandled);
  }, []);

  useEffect(() => {
    const ids = [...new Set([
      ...nearbyUsers.map((person) => person.id),
      ...buzzes.received.map((buzz) => buzz.fromUserId),
    ].filter(Boolean))].slice(0, 24);
    if (!ids.length) return;
    let cancel = false;
    datingBattleAPI.spotlight(ids).then((res) => {
      if (cancel) return;
      const next: Record<string, SpotlightCard> = {};
      for (const card of res.cards || []) next[card.userId] = card;
      setSpotlights(next);
    }).catch(() => undefined);
    return () => { cancel = true; };
  }, [nearbyUsers, buzzes.received]);

  const fetchPlaceLabel = async (lat: number, lon: number) => {
    try {
      const { city, country, countryCode, displayName } = await connectionsAPI.reverseGeocode(lat, lon);
      if (city && country) setPlaceLabel(`${city}, ${country}`);
      else if (displayName) setPlaceLabel(displayName);
      else setPlaceLabel(null);
      const stored = readStoredCoords();
      if (stored && (country || countryCode)) {
        markLocationGranted({
          ...stored,
          lat,
          lon,
          city: city || stored.city,
          country: country || stored.country,
          countryCode: countryCode || stored.countryCode,
        });
        window.dispatchEvent(new Event(LOCATION_UPDATED_EVENT));
      }
      if ((city || country) && user?.id) {
        connectionsAPI.updateLocation({
          lat,
          lon,
          userId: user.id,
          connectionsVisible: true,
          city: city || undefined,
          country: country || undefined,
        }).catch(() => {});
      }
    } catch {
      setPlaceLabel(null);
    }
  };

  const pushLocation = useCallback(async (coords: { lat: number; lon: number; accuracy?: number }, visible?: boolean) => {
    if (!user?.id) return;
    const vis = visible ?? connectionsVisible;
    await connectionsAPI.updateLocation({
      lat: coords.lat,
      lon: coords.lon,
      accuracy: coords.accuracy,
      userId: user.id,
      connectionsVisible: vis,
    });
  }, [user?.id, connectionsVisible]);

  const applyCoords = useCallback((coords: { lat: number; lon: number; accuracy?: number }) => {
    setLocation(coords);
    setLocationDeclined(false);
    setError('');
    fetchPlaceLabel(coords.lat, coords.lon);
    pushLocation(coords, true).catch(() => {});
    setConnectionsVisible(true);
  }, [pushLocation]);

  const ensureLocation = useCallback(async (): Promise<{ lat: number; lon: number; accuracy?: number; source?: string }> => {
    const { coords, error } = await requestGpsFromUserTap();
    if (coords) {
      applyCoords(coords);
      return coords;
    }
    const fallback = await resolveWorkingCoords(
      {
        userId: user?.id,
        ignoreCache: true,
        allowIp: true,
      },
      locationApi
    );
    if (fallback) {
      applyCoords(fallback);
      if (fallback.source !== 'gps') {
        setComfortingMessage('Location on. People next to you can show up now — keep the other phone in the app too.');
        setTimeout(() => setComfortingMessage(null), 6000);
      }
      return fallback;
    }
    throw new Error(error || 'Allow location, then tap Yes again.');
  }, [applyCoords, user?.id]);

  const requestLocationAccess = useCallback(async () => {
    setRequestingLocation(true);
    setError('');
    setLocationDeclined(false);
    try {
      await ensureLocation();
    } catch (err: unknown) {
      setError(formatAxiosError(err, 'Could not get location'));
    } finally {
      setRequestingLocation(false);
    }
  }, [ensureLocation]);

  const applyCoordsRef = useRef(applyCoords);
  applyCoordsRef.current = applyCoords;

  useEffect(() => {
    askNotifyPermission();
    let stop = () => {};
    const beginWatch = () => {
      stop();
      stop = startGpsWatch((coords) => {
        applyCoordsRef.current(coords);
      });
    };
    if (isLocationGranted() || readStoredCoords()) {
      beginWatch();
    } else if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions.query({ name: 'geolocation' as PermissionName }).then((p) => {
        if (p.state === 'granted') beginWatch();
      }).catch(() => {});
    }
    return () => stop();
  }, []);

  const loadBuzzes = useCallback(async () => {
    if (!user?.id) return;
    try {
      const response = await connectionsAPI.getMyBuzzes(user.id);
      setBuzzes(response);
      const pending = response.received.filter((b) => b.status === 'pending');
      const pendingIds = new Set(pending.map((b) => b.id));
      if (buzzInitializedRef.current) {
        const newBuzzes = pending.filter((b) => !knownBuzzIdsRef.current.has(b.id));
        if (newBuzzes.length > 0) {
          const locale = await ensureInterestLocale(user?.country);
          setComfortLang(locale.lang);
          setComfortingMessage(locale.copy.comfortSomeoneNearby);
          setTimeout(() => setComfortingMessage(null), 6000);
          notifyDevice(locale.copy.hookUp, locale.copy.notifyInterestOne, 'interest');
        }
      } else {
        buzzInitializedRef.current = true;
      }
      knownBuzzIdsRef.current = pendingIds;
    } catch (err) {
      console.error('Failed to load buzzes:', err);
    }
  }, [user?.id, user?.country]);

  const refreshNearby = useCallback(async (coords?: { lat: number; lon: number; accuracy?: number }, opts?: { silent?: boolean }) => {
    if (!user?.id) return;
    const loc = coords || location;
    if (!loc) return;
    const radiusCoords = readStoredCoords() || loc;
    try {
      const response = await connectionsAPI.getNearby({
        lat: loc.lat,
        lon: loc.lon,
        radius: nearbyPeopleRadiusMeters(radiusCoords),
        accuracy: radiusCoords.accuracy,
        userId: user.id,
      });
      setNearbyUsers(response.users);
      if (!opts?.silent) setError('');
    } catch (err: unknown) {
      // Background polls must not yank the Search places screen with a red banner
      if (!opts?.silent) {
        setError(formatAxiosError(err, 'Could not refresh nearby'));
      }
    }
  }, [user?.id, location]);

  useEffect(() => {
    if (user?.id) {
      connectionsAPI.getPrefs().then((p) => {
        setConnectionsVisible(p.connectionsVisible);
      }).catch(() => {});
      loadBuzzes();
    }
    return () => {
      if (locationIntervalRef.current) {
        clearInterval(locationIntervalRef.current);
      }
      if (locationWatchRef.current != null && navigator?.geolocation) {
        navigator.geolocation.clearWatch(locationWatchRef.current);
      }
    };
  }, [user?.id, loadBuzzes]);

  useEffect(() => {
    if (!user?.id) return;
    resolveWorkingCoords(
      {
        userId: user.id,
        allowIp: true,
      },
      locationApi
    ).then((coords) => {
      if (coords && !location) {
        setLocation(coords);
        fetchPlaceLabel(coords.lat, coords.lon);
        pushLocation(coords, true).catch(() => {});
      }
    });
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id || location) return;
    if (isLocationGranted()) {
      const stored = readStoredCoords();
      if (stored) {
        setLocation(stored);
        fetchPlaceLabel(stored.lat, stored.lon);
        pushLocation(stored, true).catch(() => {});
      }
      return;
    }
    resolveWorkingCoords(
      {
        userId: user.id,
        allowIp: true,
      },
      locationApi
    ).then((coords) => {
      if (!coords) return;
      setLocation(coords);
      fetchPlaceLabel(coords.lat, coords.lon);
      pushLocation(coords, true).catch(() => {});
    });
  }, [user?.id, location, pushLocation]);

  useEffect(() => {
    if (location && user?.id) {
      pushLocation(location).catch(() => {});
      locationIntervalRef.current = setInterval(() => {
        pushLocation(location).catch(() => {});
      }, 30000);
    }
    return () => {
      if (locationIntervalRef.current) {
        clearInterval(locationIntervalRef.current);
      }
    };
  }, [location, user?.id, pushLocation]);

  useEffect(() => {
    if (!location || !user?.id) return;
    refreshNearby(location);
    loadBuzzes();
    const nearbyPoll = setInterval(() => {
      // Silent while searching places so errors don't flash the form back to "failed"
      refreshNearby(location, { silent: view === 'search_places' || view === 'venues' });
      loadBuzzes();
    }, 5000);
    return () => clearInterval(nearbyPoll);
  }, [location, user?.id, refreshNearby, loadBuzzes, view]);

  const refreshNearbyList = async () => {
    if (!user?.id) return;
    if (!location) {
      await requestLocationAccess();
      return;
    }
    setLoading(true);
    setError('');
    try {
      await refreshNearby(location);
      await loadBuzzes();
    } catch (err: unknown) {
      setError(formatAxiosError(err, 'Could not refresh nearby'));
    } finally {
      setLoading(false);
    }
  };

  const loadVenues = async () => {
    if (!location || !user?.id) return;
    setLoading(true);
    setError('');
    try {
      const response = await connectionsAPI.getVenues({
        lat: location.lat,
        lon: location.lon,
        radius: venueRadius,
        userId: user.id,
      });
      setVenues(response.venues);
      setView('search_places');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load venues');
    } finally {
      setLoading(false);
    }
  };

  const searchPlaces = async () => {
    const q = searchPlaceQuery.trim();
    if (!q || !user?.id) return;
    setSearchPlacesLoading(true);
    setError('');
    try {
      const response = await connectionsAPI.searchPlaces({ q, type: searchPlaceType });
      setSearchPlaceResults(response.places || []);
      setSearchPlaceLocationName(response.locationName || null);
      setSearchPlaceMostConcentrated(response.mostConcentrated ?? null);
      if (response.message) setError(response.message);
    } catch (err: unknown) {
      setError(formatAxiosError(err, 'Search failed'));
    } finally {
      setSearchPlacesLoading(false);
    }
  };

  const handleSendBuzz = async (toUserId: string) => {
    if (!user?.id) return;
    if (isDemoNearbyId(toUserId)) {
      setDemoSent((current) => (current.includes(toUserId) ? current : [...current, toUserId]));
      openDemoChat(toUserId, user.id);
      setComfortingMessage('Demo match opened in Communications for this session.');
      setTimeout(() => setComfortingMessage(null), 4000);
      openChatWithUser(toUserId);
      return;
    }
    const incoming = buzzes.received.some((b) => b.fromUserId === toUserId && b.status === 'pending');
    if (!location && !incoming) {
      setError('Turn on location (or wait a moment for GPS) to show interest to nearby people.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await connectionsAPI.sendBuzz({
        toUserId,
        location: location
          ? {
              lat: location.lat,
              lon: location.lon,
            }
          : undefined,
        userId: user.id,
      });
      markProximityBannerShown('nearby-match', toUserId);
      await loadBuzzes();
      await refreshNearby();
      const locale = await ensureInterestLocale(user?.country);
      if ((result as { needsResponse?: boolean }).needsResponse) {
        setComfortLang(locale.lang);
        setComfortingMessage(locale.copy.comfortAlready);
        setTimeout(() => setComfortingMessage(null), 4000);
        return;
      }
      const chatId = (result as { chatUserId?: string }).chatUserId;
      if (chatId) {
        notifyDevice(locale.copy.hookUp, locale.copy.notifyMatch, 'matches');
        openChatWithUser(chatId);
        setComfortLang(locale.lang);
        setComfortingMessage(locale.copy.comfortMatch);
      } else {
        notifyDevice(locale.copy.hookUp, locale.copy.notifyInterestSent, 'interest');
        setComfortLang(locale.lang);
        setComfortingMessage(locale.copy.comfortInterestSent);
      }
      setTimeout(() => setComfortingMessage(null), 4000);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to send buzz');
    } finally {
      setLoading(false);
    }
  };

  const handlePassNearby = (personId: string) => {
    if (isDemoNearbyId(personId)) {
      setDemoPassed((current) => (current.includes(personId) ? current : [...current, personId]));
      setComfortingMessage('Passed. The next demo person can fill this slot.');
      setTimeout(() => setComfortingMessage(null), 2500);
      return;
    }
    markProximityBannerShown('nearby-match', personId);
    void sceneHubAPI.recordMissed(personId).catch(() => undefined);
    setComfortingMessage('Passed. The next person nearby can fill this slot.');
    setTimeout(() => setComfortingMessage(null), 2500);
  };

  const handleRespondBuzz = async (buzzId: string, response: 'accepted' | 'rejected' | 'talk_later') => {
    if (isDemoBuzzId(buzzId)) {
      const demoBuzz = demoIncoming.find((buzz) => buzz.id === buzzId);
      setDemoIncoming((current) => current.map((buzz) => (buzz.id === buzzId ? { ...buzz, status: response } : buzz)));
      if (response === 'rejected') {
        setComfortingMessage('Demo interest declined for this session.');
        setTimeout(() => setComfortingMessage(null), 4000);
        return;
      }
      if (demoBuzz?.fromUserId && user?.id) {
        openDemoChat(demoBuzz.fromUserId, user.id);
        setComfortingMessage('Demo match opened in Communications for this session.');
        setTimeout(() => setComfortingMessage(null), 4000);
        openChatWithUser(demoBuzz.fromUserId);
      }
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await connectionsAPI.respondBuzz({ buzzId, response });
      const otherId = buzzes.received.find((b) => b.id === buzzId)?.fromUserId;
      if (otherId) {
        markProximityBannerShown('buzz-incoming', otherId);
        markProximityBannerShown('nearby-match', otherId);
      }
      const locale = await ensureInterestLocale(user?.country);
      if (response === 'rejected' && result.comfortingMessage) {
        try {
          const line = await localizeLine(result.comfortingMessage, locale.lang, 'en');
          setComfortLang(locale.lang);
          setComfortingMessage(line);
        } catch {
          setComfortLang('en');
          setComfortingMessage(result.comfortingMessage);
        }
        setTimeout(() => setComfortingMessage(null), 8000);
      }
      if (response === 'accepted' || response === 'talk_later') {
        const chatId = (result as any).chatUserId;
        notifyDevice(locale.copy.hookUp, locale.copy.notifyAcceptedTalk, 'matches');
        setComfortLang(locale.lang);
        setComfortingMessage(response === 'talk_later' ? locale.copy.comfortTalkLater : locale.copy.comfortAccepted);
        setTimeout(() => setComfortingMessage(null), 5000);
        if (chatId) {
          openChatWithUser(chatId);
        }
      } else {
        notifyDevice(locale.copy.hookUp, locale.copy.notifyDeclined, 'interest');
      }
      await loadBuzzes();
      await refreshNearby();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to respond');
    } finally {
      setLoading(false);
    }
  };

  const receivedBuzzes = [...demoIncoming.filter((buzz) => buzz.status === 'pending'), ...buzzes.received];
  const nearbyWithDemo = [
    ...demoNearbyUsers().filter((person) => !demoPassed.includes(person.id) && !demoSent.includes(person.id)),
    ...nearbyUsers.filter((person) => !isDemoNearbyId(person.id)),
  ];
  const visibleNearbyUsers = nearbyWithDemo.filter((u) => {
    void handledRev;
    // Pending incoming belongs in the accept list only — not “show interest” nearby
    if (receivedBuzzes.some((b) => b.fromUserId === u.id && b.status === 'pending')) return false;
    if (hasHandledNearbyPerson(u.id)) return false;
    if (buzzes.sent.some((b) => b.toUserId === u.id)) return false;
    return true;
  });
  const pendingBuzzNotNearby = receivedBuzzes.filter((b) => b.status === 'pending');
  const searchedIncoming = pendingBuzzNotNearby.filter((b) =>
    personMatchesQuery(personSearch, b.fromUserName, b.fromUsername)
  );
  const searchedNearby = visibleNearbyUsers.filter((u) =>
    personMatchesQuery(personSearch, u.name, u.username)
  );
  const remainingCount = searchedIncoming.length + searchedNearby.length;
  const crowdedVenue = isCrowdedPlaceLabel(placeLabel);
  const isCrowded = remainingCount > NEARBY_PAGE_SIZE || crowdedVenue;
  const maxListPage = Math.max(0, Math.ceil(remainingCount / NEARBY_PAGE_SIZE) - 1);
  const safeListPage = Math.min(listPage, maxListPage);
  const pageIncoming = searchedIncoming.slice(
    safeListPage * NEARBY_PAGE_SIZE,
    Math.min(searchedIncoming.length, safeListPage * NEARBY_PAGE_SIZE + NEARBY_PAGE_SIZE)
  );
  const nearbyStart = Math.max(0, safeListPage * NEARBY_PAGE_SIZE - searchedIncoming.length);
  const nearbySlots = NEARBY_PAGE_SIZE - pageIncoming.length;
  const pageNearby = searchedNearby.slice(nearbyStart, nearbyStart + nearbySlots);

  useEffect(() => {
    if (listPage > maxListPage) setListPage(maxListPage);
  }, [listPage, maxListPage]);

  const renderPersonActions = (personId: string, receivedBuzz?: Buzz) => {
    const buzz = receivedBuzz || receivedBuzzes.find((b) => b.fromUserId === personId && b.status === 'pending');
    const alreadyBuzzed = buzzes.sent.some((b) => b.toUserId === personId);

    if (buzz) {
      return (
        <div className="nearby-person-actions">
          <button type="button" onClick={() => handleRespondBuzz(buzz.id, 'accepted')} className="send-btn" disabled={loading} style={{ background: 'rgba(16, 185, 129, 0.2)', border: '2px solid #10b981', color: '#10b981', fontSize: '11px', padding: '6px 10px', fontFamily: 'Orbitron, monospace', fontWeight: 'bold' }}>{copy.accept}</button>
          <button type="button" onClick={() => handleRespondBuzz(buzz.id, 'rejected')} className="send-btn" disabled={loading} style={{ background: 'rgba(239, 68, 68, 0.2)', border: '2px solid #ef4444', color: '#ef4444', fontSize: '11px', padding: '6px 10px', fontFamily: 'Orbitron, monospace', fontWeight: 'bold' }}>{copy.no}</button>
        </div>
      );
    }
    if (alreadyBuzzed || demoSent.includes(personId)) {
      return <span style={{ fontSize: '12px', color: '#9ca3af', fontFamily: 'Orbitron, monospace' }}>{copy.interestSentLabel}</span>;
    }
    return (
      <div className="nearby-person-actions">
        <button type="button" onClick={() => handleSendBuzz(personId)} className="send-btn" disabled={loading} style={{ background: 'rgba(0, 0, 0, 0.4)', border: '2px solid #ff00ff', color: '#ff00ff', fontSize: '12px', padding: '8px 14px', fontFamily: 'Orbitron, monospace', fontWeight: 'bold', boxShadow: '0 0 10px rgba(255, 0, 255, 0.3)' }}>
          {copy.showInterest}
        </button>
        <button type="button" data-potential-pass={personId} onClick={() => handlePassNearby(personId)} className="send-btn" disabled={loading} style={{ background: 'rgba(239, 68, 68, 0.15)', border: '2px solid #ef4444', color: '#ef4444', fontSize: '11px', padding: '8px 12px', fontFamily: 'Orbitron, monospace', fontWeight: 'bold' }}>
          {copy.pass}
        </button>
      </div>
    );
  };

  const renderLocationPrompt = () => {
    if (location) return null;
    return (
      <div
        style={{
          marginBottom: 14,
          padding: '14px 12px',
          borderRadius: 10,
          border: '2px solid rgba(255, 107, 157, 0.5)',
          background: 'rgba(255, 107, 157, 0.12)',
        }}
      >
        <p style={{ margin: '0 0 6px', fontWeight: 700, color: '#fff', fontFamily: 'Orbitron, monospace', fontSize: 12 }}>
          Nearby (50 m)
        </p>
        <p style={{ margin: '0 0 8px', fontSize: 11, color: '#d1d5db', lineHeight: 1.4 }}>
          Tap Yes so we can find people next to you, including indoors.
        </p>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            disabled={requestingLocation || loading}
            onClick={() => {
              askNotifyPermission();
              requestLocationAccess();
            }}
            style={{
              flex: 1,
              margin: 0,
              padding: '7px 10px',
              fontSize: 12,
              fontFamily: 'Orbitron, monospace',
              fontWeight: 700,
              borderRadius: 8,
              border: '1px solid #00d4ff',
              background: 'rgba(0, 212, 255, 0.15)',
              color: '#00d4ff',
            }}
          >
            {requestingLocation ? '…' : 'Yes'}
          </button>
          <button
            type="button"
            disabled={requestingLocation || loading}
            onClick={() => {
              setLocationDeclined(true);
              clearLocationGranted();
            }}
            style={{
              flex: 1,
              margin: 0,
              padding: '7px 10px',
              fontSize: 12,
              fontFamily: 'Orbitron, monospace',
              borderRadius: 8,
              border: '1px solid rgba(255,255,255,0.25)',
              background: 'rgba(255,255,255,0.08)',
              color: '#d1d5db',
            }}
          >
            No
          </button>
        </div>
        {locationDeclined && (
          <p style={{ margin: '10px 0 0', fontSize: 11, color: '#9ca3af' }}>
            Location off. Tap Yes when you want people next to you.
          </p>
        )}
      </div>
    );
  };

  const renderNearbyList = () => {
    if (!location && visibleNearbyUsers.length === 0 && pendingBuzzNotNearby.length === 0) {
      return (
        <p style={{ color: '#9ca3af', fontSize: '12px', fontFamily: 'Orbitron, monospace', textAlign: 'center', padding: '12px 0' }}>
          Turn on location above to see who&apos;s nearby.
        </p>
      );
    }
    if (visibleNearbyUsers.length === 0 && pendingBuzzNotNearby.length === 0) {
      return (
        <p style={{ color: '#9ca3af', fontSize: '12px', fontFamily: 'Orbitron, monospace', textAlign: 'center', padding: '20px 0' }}>
          No one nearby yet. The other phone has to tap Yes too — this list refreshes every few seconds.
        </p>
      );
    }
    const pageCount = maxListPage + 1;
    return (
      <div>
        <p style={{ margin: '0 0 10px', fontSize: 11, color: '#9ca3af', fontFamily: 'Orbitron, monospace', lineHeight: 1.45 }}>
          Showing {Math.min(NEARBY_PAGE_SIZE, remainingCount)} of {remainingCount} here
          {crowdedVenue ? ' — packed spot (club, train, station).' : '.'}
          {' '}Respond (interest or pass) and the next person fills this list. Scroll this page, then react to anyone you want.
        </p>
        {remainingCount > 0 && (
          <input
            type="search"
            value={personSearch}
            onChange={(e) => {
              setPersonSearch(e.target.value);
              setListPage(0);
            }}
            placeholder="Search that person (name or username)"
            style={{
              width: '100%',
              boxSizing: 'border-box',
              marginBottom: 10,
              padding: '10px 12px',
              borderRadius: 8,
              border: '2px solid rgba(0, 212, 255, 0.45)',
              background: 'rgba(0,0,0,0.45)',
              color: '#fff',
              fontFamily: 'Orbitron, monospace',
              fontSize: 12,
            }}
          />
        )}
        {personSearch.trim() && remainingCount === 0 && (
          <p style={{ color: '#f59e0b', fontSize: 12, fontFamily: 'Orbitron, monospace', textAlign: 'center', padding: '8px 0' }}>
            No match for that search. Try another name or username.
          </p>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '420px', overflowY: 'auto' }}>
          {pageIncoming.map((buzz) => (
            <div
              key={buzz.id}
              className="nearby-person"
              style={{ border: '2px solid rgba(255, 0, 255, 0.45)' }}
            >
              <div className="nearby-person-main">
                <div style={{ width: '48px', height: '48px', borderRadius: '50%', overflow: 'hidden', border: '2px solid rgba(255, 0, 255, 0.5)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255, 0, 255, 0.1)' }}>
                  {buzz.fromUserProfilePicture ? (
                    <img src={buzz.fromUserProfilePicture} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <span style={{ fontSize: '20px', color: '#ff00ff' }}>?</span>
                  )}
                </div>
                <div className="nearby-person-copy">
                  <div className="nearby-person-name" style={{ fontSize: '14px', fontWeight: 'bold', color: '#fff', fontFamily: 'Orbitron, monospace' }}>
                    {buzz.fromUsername ? `@${buzz.fromUsername}` : buzz.fromUserName || 'Someone interested'}
                  </div>
                  <div className="nearby-person-status" style={{ fontSize: '11px', color: '#ff00ff', marginTop: 4 }}>{isDemoNearbyId(buzz.fromUserId) ? 'Demo showed interest · session only' : 'Show interest too for Communications — skip if not'}</div>
                  <SpotlightLines card={spotlights[buzz.fromUserId]} />
                </div>
              </div>
              {renderPersonActions(buzz.fromUserId, buzz)}
            </div>
          ))}
          {pageNearby.map((nearbyUser) => (
            <div
              key={nearbyUser.id}
              className="nearby-person"
              style={{
                border: '2px solid rgba(0, 212, 255, 0.3)',
                boxShadow: '0 0 15px rgba(0, 212, 255, 0.2)',
              }}
            >
              <div className="nearby-person-main">
                <div className="user-avatar" style={{ width: '56px', height: '56px', flexShrink: 0, borderRadius: '50%', overflow: 'hidden', border: '2px solid rgba(255, 0, 255, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', background: 'rgba(255, 0, 255, 0.1)' }}>
                  {nearbyUser.profilePicture ? (
                    <img src={nearbyUser.profilePicture} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <span style={{ fontSize: '24px', color: '#ff00ff' }}>?</span>
                  )}
                  {nearbyUser.isOnline && (
                    <div style={{
                      position: 'absolute',
                      bottom: 0,
                      right: 0,
                      width: '12px',
                      height: '12px',
                      background: '#10b981',
                      border: '2px solid #0a0a1a',
                      borderRadius: '50%',
                      boxShadow: '0 0 10px rgba(16, 185, 129, 0.6)',
                    }} />
                  )}
                </div>
                <div className="nearby-person-copy">
                  <div className="nearby-person-name" style={{ fontSize: '15px', fontWeight: 'bold', color: '#fff', fontFamily: 'Orbitron, monospace' }}>
                    {nearbyUser.username ? `@${nearbyUser.username}` : nearbyUser.name || 'Nearby match'}
                    {nearbyUser.isVerified && <span className="verified-badge">Verified</span>}
                    {nearbyUser.relationshipIntentLabel && <span className="intent-badge">{nearbyUser.relationshipIntentLabel}</span>}
                    {isDemoNearbyId(nearbyUser.id) && <span className="intent-badge">Demo</span>}
                  </div>
                  {nearbyUser.voicePrompt?.url && (
                    <div className="voice-prompt-player">
                      <audio controls src={nearbyUser.voicePrompt.url} preload="none" />
                    </div>
                  )}
                  <div className="nearby-person-status" style={{ fontSize: '11px', color: nearbyUser.isOnline ? '#10b981' : '#9ca3af', marginTop: 4 }}>
                    {isDemoNearbyId(nearbyUser.id) ? 'Demo nearby · session only' : nearbyUser.isOnline ? 'Active nearby · your type' : 'Recently nearby · your type'}
                  </div>
                  <SpotlightLines card={spotlights[nearbyUser.id]} />
                  {!isDemoNearbyId(nearbyUser.id) ? <CircleOverlapModal userId={String(nearbyUser.id)} /> : null}
                  <div className="comfort-pass-connect">
                    <button type="button" data-potential-pass={String(nearbyUser.id)} onClick={() => handlePassNearby(String(nearbyUser.id))}>Pass</button>
                    <button type="button" onClick={() => handleSendBuzz(String(nearbyUser.id))}>Connect</button>
                  </div>
                </div>
              </div>
              {renderPersonActions(nearbyUser.id)}
              {!isDemoNearbyId(nearbyUser.id) ? (
              <UgcSafetyActions
                userId={nearbyUser.id}
                onBlocked={(id) => setNearbyUsers((current) => current.filter((person) => person.id !== id))}
              />
              ) : null}
            </div>
          ))}
        </div>
        {(isCrowded || remainingCount > NEARBY_PAGE_SIZE) && pageCount > 1 && (
          <div style={{ display: 'flex', gap: 8, marginTop: 12, alignItems: 'center' }}>
            <button
              type="button"
              disabled={safeListPage <= 0}
              onClick={() => setListPage((p) => Math.max(0, p - 1))}
              style={{
                flex: 1,
                padding: '10px 12px',
                borderRadius: 8,
                border: '2px solid rgba(0, 212, 255, 0.45)',
                background: 'rgba(0, 0, 0, 0.4)',
                color: '#00d4ff',
                fontFamily: 'Orbitron, monospace',
                fontWeight: 700,
                fontSize: 12,
                opacity: safeListPage <= 0 ? 0.4 : 1,
              }}
            >
              Previous
            </button>
            <button
              type="button"
              disabled={safeListPage >= maxListPage}
              onClick={() => setListPage((p) => Math.min(maxListPage, p + 1))}
              style={{
                flex: 1,
                padding: '10px 12px',
                borderRadius: 8,
                border: '2px solid #ff00ff',
                background: 'rgba(255, 0, 255, 0.18)',
                color: '#ff6bff',
                fontFamily: 'Orbitron, monospace',
                fontWeight: 700,
                fontSize: 12,
                boxShadow: '0 0 14px rgba(255, 0, 255, 0.25)',
                opacity: safeListPage >= maxListPage ? 0.4 : 1,
              }}
            >
              Next page
            </button>
          </div>
        )}
        {(isCrowded || remainingCount > NEARBY_PAGE_SIZE) && pageCount > 1 && (
          <p style={{ margin: '8px 0 0', textAlign: 'center', fontSize: 11, color: '#9ca3af', fontFamily: 'Orbitron, monospace' }}>
            Page {safeListPage + 1} of {pageCount}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="widget">
      <h2 className="widget-title">
        <span>🔗</span> Connections
      </h2>

      {error && <div className="error-message">{error}</div>}
      <GrowthAllyPanel />
      <DiscoveryExtras
        onQueue={(users, label) => {
          setVibeUsers(users);
          setVibeLabel(label);
        }}
      />
      <MissedVibesDrawer />
      {vibeUsers.length > 0 && (
        <div style={{ marginBottom: 14 }}>
          <p style={{ margin: '0 0 8px', color: '#ff8fab', fontSize: 12, fontFamily: 'Orbitron, monospace' }}>
            Vibe queue{vibeLabel ? ` · ${vibeLabel}` : ''}
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {vibeUsers.map((person) => (
              <div key={person.id} className="nearby-person" style={{ border: '2px solid rgba(255, 143, 171, 0.45)' }}>
                <div className="nearby-person-main">
                  <div className="user-avatar" style={{ width: 48, height: 48, borderRadius: '50%', overflow: 'hidden' }}>
                    {person.profilePicture ? <img src={person.profilePicture} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span>{person.name?.[0] || '?'}</span>}
                  </div>
                  <div className="nearby-person-copy">
                    <div className="nearby-person-name">{person.name}</div>
                    <div style={{ fontSize: 11, color: '#9ca3af' }}>{person.city || person.country || ''}</div>
                    <VibeBadges user={person} />
                    <CircleOverlapModal userId={String(person.id)} />
                    <div className="comfort-pass-connect">
                      <button type="button" data-potential-pass={String(person.id)} onClick={() => handlePassNearby(String(person.id))}>Pass</button>
                      <button type="button" onClick={() => handleSendBuzz(String(person.id))}>Connect</button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {comfortingMessage && (
        <div className="comforting-message" style={{
          padding: '12px',
          background: 'rgba(255, 0, 255, 0.2)',
          border: '2px solid #ff00ff',
          borderRadius: '8px',
          marginBottom: '12px',
          color: '#ff00ff',
          fontSize: '14px',
          fontFamily: 'Orbitron, monospace',
          boxShadow: '0 0 15px rgba(255, 0, 255, 0.3)',
        }}>
          <div dir={isRtlLanguage(comfortLang) ? 'rtl' : 'ltr'}>{comfortingMessage}</div>
          <SeeTranslation texts={[comfortingMessage]} sourceLang={comfortLang} labels={copy} />
        </div>
      )}

      {view === 'main' && (
        <div className="improvement-content">
          {placeLabel && (
            <p style={{ marginBottom: '12px', color: '#00d4ff', fontFamily: 'Orbitron, monospace', fontSize: '13px', textShadow: '0 0 8px rgba(0, 212, 255, 0.5)' }}>
              📍 {placeLabel}
            </p>
          )}
          <p style={{ marginBottom: '14px', color: '#9ca3af', fontFamily: 'Orbitron, monospace', fontSize: '12px' }}>
            Nearby people update automatically. Show interest once — they only Accept or Decline (no need to send interest back).
          </p>
          <button
            type="button"
            onClick={() => setView('battle')}
            className="select-user-btn"
            style={{
              width: '100%',
              marginBottom: 14,
              background: 'rgba(255, 0, 255, 0.12)',
              border: '2px solid #ff00ff',
              color: '#ff7af8',
              fontFamily: 'Orbitron, monospace',
              fontWeight: 'bold',
            }}
          >
            Connection — open the live battle
          </button>
          {renderLocationPrompt()}
          {receivedBuzzes.some((b) => b.status === 'pending') && (
            <div
              style={{
                marginBottom: 14,
                padding: '10px 12px',
                borderRadius: 10,
                border: '2px solid #ff00ff',
                background: 'rgba(255, 0, 255, 0.15)',
                color: '#ff00ff',
                fontSize: 12,
                fontFamily: 'Orbitron, monospace',
                fontWeight: 700,
              }}
            >
              🔔 {receivedBuzzes.filter((b) => b.status === 'pending').length} nearby interest
              {receivedBuzzes.filter((b) => b.status === 'pending').length === 1 ? '' : 's'} — respond below
            </div>
          )}
          <div style={{ marginBottom: 14 }}>
            <strong style={{ color: '#00d4ff', fontSize: 13, fontFamily: 'Orbitron, monospace', display: 'block', marginBottom: 8 }}>
              Nearby now{remainingCount > 0
                ? ` · ${Math.min(NEARBY_PAGE_SIZE, remainingCount)} on this list${remainingCount > NEARBY_PAGE_SIZE ? ` · ${remainingCount} total` : ''}${pendingBuzzNotNearby.length > 0 ? ` · ${pendingBuzzNotNearby.length} showed interest` : ''}`
                : ''}
            </strong>
            {renderNearbyList()}
          </div>

          <button
            type="button"
            onClick={refreshNearbyList}
            className="select-user-btn"
            disabled={loading}
            style={{
              width: '100%',
              marginBottom: 14,
              background: 'rgba(0, 212, 255, 0.08)',
              border: '1px solid rgba(0, 212, 255, 0.45)',
              color: '#00d4ff',
              fontFamily: 'Orbitron, monospace',
              fontWeight: 'bold',
              fontSize: 12,
            }}
          >
            {loading ? 'Refreshing…' : '↻ Refresh nearby list'}
          </button>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <button onClick={() => setView('search_places')} className="select-user-btn" style={{
              background: 'rgba(0, 0, 0, 0.4)',
              border: '2px solid #00d4ff',
              color: '#00d4ff',
              fontFamily: 'Orbitron, monospace',
              fontWeight: 'bold',
              boxShadow: '0 0 15px rgba(0, 212, 255, 0.3)',
            }}>
              🔍 Search places
            </button>
            <button onClick={() => { setView('buzzes'); loadBuzzes(); }} className="select-user-btn" style={{
              background: 'rgba(0, 0, 0, 0.4)',
              border: '2px solid #ff00ff',
              color: '#ff00ff',
              fontFamily: 'Orbitron, monospace',
              fontWeight: 'bold',
              boxShadow: '0 0 15px rgba(255, 0, 255, 0.3)',
            }}>
              🔔 My Buzzes ({buzzes.received.length + buzzes.sent.length})
            </button>
          </div>
        </div>
      )}

      {view === 'battle' && (
        <div className="improvement-content">
          <button type="button" onClick={() => setView('main')} className="back-btn" style={{
            marginBottom: 12,
            background: 'rgba(0, 0, 0, 0.4)', border: '2px solid #ff00ff', color: '#ff7af8',
            fontFamily: 'Orbitron, monospace', padding: '8px 16px', borderRadius: '6px',
          }}>← Back</button>
          <DatingBattle />
        </div>
      )}

      {view === 'search_places' && (
        <div className="improvement-content">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <button onClick={() => { setView('main'); setSearchPlaceResults([]); setSearchPlaceMostConcentrated(null); setVenues([]); setError(''); }} className="back-btn" style={{
              background: 'rgba(0, 0, 0, 0.4)', border: '2px solid #00d4ff', color: '#00d4ff',
              fontFamily: 'Orbitron, monospace', padding: '8px 16px', borderRadius: '6px',
            }}>← Back</button>
            <h3 style={{ margin: 0, fontSize: '16px', color: '#00d4ff', fontFamily: 'Orbitron, monospace' }}>Search places</h3>
          </div>
          <p style={{ marginBottom: '12px', color: '#9ca3af', fontSize: '12px', fontFamily: 'Orbitron, monospace' }}>
            Search the place you want. This page shows where your preferences are — nothing else from Connections.
          </p>
          <label style={{ fontSize: '10px', color: '#9ca3af', fontFamily: 'Orbitron, monospace', display: 'block', marginBottom: '4px' }}>Venues radius</label>
          <select
            value={venueRadius}
            onChange={(e) => setVenueRadius(Number(e.target.value))}
            style={{
              width: '100%',
              padding: '8px',
              marginBottom: '12px',
              background: 'rgba(0,0,0,0.5)',
              border: '2px solid rgba(0, 212, 255, 0.5)',
              borderRadius: '6px',
              color: '#00d4ff',
              fontFamily: 'Orbitron, monospace',
              fontSize: '12px',
            }}
          >
            {VENUE_RADIUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <button onClick={loadVenues} className="select-user-btn" disabled={loading || !location} style={{
            width: '100%',
            marginBottom: 12,
            background: 'rgba(0, 0, 0, 0.4)',
            border: '2px solid #00d4ff',
            color: '#00d4ff',
            fontFamily: 'Orbitron, monospace',
            fontWeight: 'bold',
          }}>
            {loading ? 'Loading...' : `Real venues (${venueRadius >= 1000 ? venueRadius / 1000 + ' km' : venueRadius + ' m'})`}
          </button>
          {venues.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: 16 }}>
              {venues.map((venue, idx) => (
                <div
                  key={`${venue.venue}-${idx}`}
                  style={{
                    padding: '14px',
                    border: '2px solid rgba(0, 212, 255, 0.3)',
                    borderRadius: '12px',
                    background: 'rgba(0, 0, 0, 0.4)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <span style={{ fontSize: '14px', color: '#fff', fontFamily: 'Orbitron, monospace' }}>{venue.venue}</span>
                    <span style={{ fontSize: '18px', fontWeight: 'bold', color: '#ff00ff' }}>{venue.count}</span>
                  </div>
                  <p style={{ margin: '6px 0 0', fontSize: '12px', color: '#9ca3af', fontFamily: 'Orbitron, monospace' }}>
                    {venue.venueType} · {venue.count} {venue.count === 1 ? 'person' : 'people'} from the app
                  </p>
                </div>
              ))}
            </div>
          )}
          <input
            type="text"
            placeholder="Search a place…"
            value={searchPlaceQuery}
            onChange={(e) => setSearchPlaceQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && searchPlaces()}
            style={{
              width: '100%', padding: '12px', marginBottom: '10px',
              background: 'rgba(0,0,0,0.5)', border: '2px solid rgba(0, 212, 255, 0.5)', borderRadius: '8px',
              color: '#fff', fontFamily: 'Orbitron, monospace', fontSize: '14px',
            }}
          />
          <select
            value={searchPlaceType}
            onChange={(e) => setSearchPlaceType(e.target.value)}
            style={{
              width: '100%', padding: '10px', marginBottom: '12px',
              background: 'rgba(0,0,0,0.5)', border: '2px solid rgba(0, 212, 255, 0.5)', borderRadius: '8px',
              color: '#00d4ff', fontFamily: 'Orbitron, monospace', fontSize: '13px',
            }}
          >
            {PLACE_TYPES.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <button onClick={searchPlaces} disabled={searchPlacesLoading || !searchPlaceQuery.trim()} className="select-user-btn" style={{
            width: '100%', marginBottom: '16px',
            background: 'rgba(0, 212, 255, 0.2)', border: '2px solid #00d4ff', color: '#00d4ff',
            fontFamily: 'Orbitron, monospace', fontWeight: 'bold',
          }}>
            {searchPlacesLoading ? 'Searching...' : 'Search'}
          </button>
          {searchPlaceLocationName && (
            <p style={{ marginBottom: '12px', color: '#00d4ff', fontSize: '12px', fontFamily: 'Orbitron, monospace' }}>
              Location: {searchPlaceLocationName}
            </p>
          )}
          {searchPlaceMostConcentrated && (
            <div style={{
              marginBottom: '14px', padding: '14px', borderRadius: '12px',
              background: 'linear-gradient(135deg, rgba(255, 0, 255, 0.2), rgba(0, 212, 255, 0.15))',
              border: '2px solid rgba(255, 0, 255, 0.6)',
              boxShadow: '0 0 20px rgba(255, 0, 255, 0.25)',
            }}>
              <div style={{ fontSize: '11px', color: '#ff00ff', fontFamily: 'Orbitron, monospace', marginBottom: '6px', textTransform: 'uppercase' }}>
                Hottest spot — most of your preferences here
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: '15px', fontWeight: 'bold', color: '#fff', fontFamily: 'Orbitron, monospace' }}>{searchPlaceMostConcentrated.venue}</span>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '22px', fontWeight: 'bold', color: '#ff00ff' }}>
                    {searchPlaceMostConcentrated.preferenceHits ?? searchPlaceMostConcentrated.count}
                  </div>
                  <div style={{ fontSize: 10, color: '#f9a8d4' }}>preference matches</div>
                  <div style={{ fontSize: 10, color: '#9ca3af' }}>{searchPlaceMostConcentrated.count} people nearby</div>
                </div>
              </div>
            </div>
          )}
          {searchPlaceResults.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <p style={{ margin: '0 0 4px', fontSize: 12, color: '#00d4ff', fontFamily: 'Orbitron, monospace' }}>
                Your preferences, highest first
              </p>
              {[...searchPlaceResults]
                .sort((a, b) => (b.preferenceHits ?? b.count) - (a.preferenceHits ?? a.count) || b.count - a.count)
                .map((place, idx) => (
                  <div
                    key={`${place.venue}-${idx}`}
                    style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      padding: '14px', border: '2px solid rgba(0, 212, 255, 0.3)', borderRadius: '10px',
                      background: 'rgba(0, 0, 0, 0.4)',
                    }}
                  >
                    <span style={{ fontSize: '14px', color: '#fff', fontFamily: 'Orbitron, monospace' }}>
                      #{idx + 1} {place.venue}
                      {place.venueType ? (
                        <span style={{ display: 'block', fontSize: '11px', color: '#9ca3af', marginTop: 2 }}>{place.venueType}</span>
                      ) : null}
                    </span>
                    <div style={{ textAlign: 'right', minWidth: 72 }}>
                      <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#ff00ff' }}>
                        {place.preferenceHits ?? place.count}
                      </div>
                      <div style={{ fontSize: 10, color: '#f9a8d4' }}>prefs</div>
                      <div style={{ fontSize: 10, color: '#9ca3af' }}>{place.count} nearby</div>
                    </div>
                  </div>
                ))}
            </div>
          )}
          {searchPlaceResults.length === 0 && searchPlaceLocationName && !searchPlacesLoading && (
            <p style={{ color: '#9ca3af', fontSize: '12px', fontFamily: 'Orbitron, monospace' }}>
              {searchPlaceType === 'none'
                ? 'No matching places found here yet, or no app users nearby. Try another name — results use the live map.'
                : `No ${searchPlaceType.replace('_', ' ')}s found in this area, or no app users there yet.`}
            </p>
          )}
        </div>
      )}

      {view === 'venues' && (
        <div className="improvement-content">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <button onClick={() => setView('main')} className="back-btn" style={{
              background: 'rgba(0, 0, 0, 0.4)',
              border: '2px solid #00d4ff',
              color: '#00d4ff',
              fontFamily: 'Orbitron, monospace',
              padding: '8px 16px',
              borderRadius: '6px',
            }}>← Back</button>
            <h3 style={{ margin: 0, fontSize: '18px', color: '#00d4ff', fontFamily: 'Orbitron, monospace', textShadow: '0 0 10px rgba(0, 212, 255, 0.5)' }}>Real venues nearby</h3>
          </div>
          {venues.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#9ca3af', padding: '20px', fontFamily: 'Orbitron, monospace' }}>
              No venues in this radius. Try a larger radius or another location (worldwide).
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '400px', overflowY: 'auto' }}>
              {venues.map((venue, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '16px',
                    border: '2px solid rgba(0, 212, 255, 0.3)',
                    borderRadius: '12px',
                    background: 'rgba(0, 0, 0, 0.4)',
                    boxShadow: '0 0 15px rgba(0, 212, 255, 0.2)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <h4 style={{ margin: 0, fontSize: '16px', color: '#fff', fontFamily: 'Orbitron, monospace' }}>{venue.venue}</h4>
                    <span style={{ fontSize: '18px', fontWeight: 'bold', color: '#ff00ff', textShadow: '0 0 10px rgba(255, 0, 255, 0.6)' }}>
                      {venue.count}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '12px', color: '#9ca3af', fontFamily: 'Orbitron, monospace' }}>
                    {venue.venueType} • {venue.count} {venue.count === 1 ? 'person' : 'people'} from the app nearby
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {view === 'nearby' && (
        <div className="improvement-content">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <button type="button" onClick={() => setView('main')} className="back-btn" style={{
              background: 'rgba(0, 0, 0, 0.4)',
              border: '2px solid #00d4ff',
              color: '#00d4ff',
              fontFamily: 'Orbitron, monospace',
              padding: '8px 16px',
              borderRadius: '6px',
            }}>← Back</button>
            <h3 style={{ margin: 0, fontSize: '18px', color: '#00d4ff', fontFamily: 'Orbitron, monospace' }}>People nearby</h3>
          </div>
          <p style={{ margin: '0 0 14px', fontSize: '12px', color: '#9ca3af', fontFamily: 'Orbitron, monospace' }}>
            Ten people at a time. Scroll, show interest or pass, and the next person fills in. In a packed club or train, use Next page or search.
          </p>
          {renderNearbyList()}
        </div>
      )}

      {view === 'buzzes' && (
        <div className="improvement-content">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <button onClick={() => setView('main')} className="back-btn">← Back</button>
            <h3 style={{ margin: 0, fontSize: '18px' }}>My Buzzes</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {buzzes.received.length > 0 && (
              <div>
                <h4 style={{ fontSize: '14px', marginBottom: '8px', color: '#00d4ff', fontFamily: 'Orbitron, monospace' }}>Received ({buzzes.received.length})</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {(() => {
                    const pending = buzzes.received.filter((b) => b.status === 'pending');
                    const settled = buzzes.received.filter((b) => b.status !== 'pending');
                    const maxP = Math.max(0, Math.ceil(pending.length / NEARBY_PAGE_SIZE) - 1);
                    const page = Math.min(buzzPage, maxP);
                    const shownPending = pending.slice(page * NEARBY_PAGE_SIZE, page * NEARBY_PAGE_SIZE + NEARBY_PAGE_SIZE);
                    const rows = [...shownPending, ...settled];
                    return (
                      <>
                        {pending.length > NEARBY_PAGE_SIZE && (
                          <p style={{ margin: 0, fontSize: 11, color: '#9ca3af', fontFamily: 'Orbitron, monospace' }}>
                            Pending interest: 10 at a time. Respond and the next person fills in, or Next page.
                          </p>
                        )}
                        {rows.map((buzz) => (
                    <div key={buzz.id} className="nearby-person" style={{ border: '2px solid rgba(0, 212, 255, 0.3)' }}>
                      <div className="nearby-person-main">
                        <div style={{ width: '48px', height: '48px', borderRadius: '50%', overflow: 'hidden', border: '2px solid rgba(255, 0, 255, 0.5)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255, 0, 255, 0.1)' }}>
                          {buzz.fromUserProfilePicture ? (
                            <img src={buzz.fromUserProfilePicture} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : (
                            <span style={{ fontSize: '20px', color: '#ff00ff' }}>?</span>
                          )}
                        </div>
                        <div className="nearby-person-copy nearby-person-name" style={{ fontSize: 12, color: '#fff', fontFamily: 'Orbitron, monospace' }}>
                          {buzz.fromUsername ? `@${buzz.fromUsername}` : buzz.status === 'pending' ? 'Pending interest' : buzz.status}
                        </div>
                      </div>
                      {buzz.status === 'pending' ? (
                      <div className="nearby-person-actions">
                        <button onClick={() => handleRespondBuzz(buzz.id, 'accepted')} className="send-btn" disabled={loading} style={{ background: 'rgba(16, 185, 129, 0.2)', border: '2px solid #10b981', color: '#10b981', fontSize: '11px', padding: '6px 10px', fontFamily: 'Orbitron, monospace', fontWeight: 'bold' }}>{copy.yes}</button>
                        <button onClick={() => handleRespondBuzz(buzz.id, 'rejected')} className="send-btn" disabled={loading} style={{ background: 'rgba(239, 68, 68, 0.2)', border: '2px solid #ef4444', color: '#ef4444', fontSize: '11px', padding: '6px 10px', fontFamily: 'Orbitron, monospace', fontWeight: 'bold' }}>{copy.no}</button>
                        <button onClick={() => handleRespondBuzz(buzz.id, 'talk_later')} className="send-btn" disabled={loading} style={{ background: 'rgba(245, 158, 11, 0.2)', border: '2px solid #f59e0b', color: '#f59e0b', fontSize: '11px', padding: '6px 10px', fontFamily: 'Orbitron, monospace', fontWeight: 'bold' }}>{copy.talkLater}</button>
                      </div>
                      ) : null}
                    </div>
                        ))}
                        {pending.length > NEARBY_PAGE_SIZE && (
                          <button
                            type="button"
                            disabled={page >= maxP}
                            onClick={() => setBuzzPage((p) => Math.min(maxP, p + 1))}
                            style={{
                              padding: '10px',
                              borderRadius: 8,
                              border: '2px solid #ff00ff',
                              background: 'rgba(255, 0, 255, 0.18)',
                              color: '#ff6bff',
                              fontFamily: 'Orbitron, monospace',
                              fontWeight: 700,
                              fontSize: 12,
                            }}
                          >
                            Next page
                          </button>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>
            )}
            {buzzes.sent.length > 0 && (
              <div>
                <h4 style={{ fontSize: '14px', marginBottom: '8px', color: '#ff00ff', fontFamily: 'Orbitron, monospace' }}>Sent ({buzzes.sent.length})</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {buzzes.sent.map((buzz) => (
                    <div key={buzz.id} style={{ padding: '12px', border: '2px solid rgba(255, 0, 255, 0.3)', borderRadius: '8px', background: 'rgba(0, 0, 0, 0.4)', boxShadow: '0 0 15px rgba(255, 0, 255, 0.2)' }}>
                      <p style={{ margin: 0, fontSize: '12px', color: '#fff', fontFamily: 'Orbitron, monospace' }}>
                        {copy.statusLabel}: <span style={{
                          color: buzz.status === 'accepted' || buzz.status === 'talk_later' ? '#10b981' : buzz.status === 'rejected' ? '#ef4444' : '#ff00ff',
                          textShadow: buzz.status === 'accepted' || buzz.status === 'talk_later' ? '0 0 10px rgba(16, 185, 129, 0.6)' : buzz.status === 'rejected' ? '0 0 10px rgba(239, 68, 68, 0.6)' : '0 0 10px rgba(255, 0, 255, 0.6)',
                        }}>
                          {buzz.status === 'talk_later' ? copy.talkLater : buzz.status === 'accepted' ? copy.statusAccepted : buzz.status === 'rejected' ? copy.statusRejected : buzz.status === 'pending' ? copy.statusPending : buzz.status}
                        </span>
                      </p>
                      {buzz.status === 'rejected' && buzz.comfortingMessageForSender && (
                        <LocationSentence text={buzz.comfortingMessageForSender} profileCountry={user?.country} />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {buzzes.received.length === 0 && buzzes.sent.length === 0 && (
              <p style={{ textAlign: 'center', color: '#9ca3af', padding: '20px', fontFamily: 'Orbitron, monospace' }}>
                No buzzes yet. Start buzzing nearby users!
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ConnectionsWidget;
