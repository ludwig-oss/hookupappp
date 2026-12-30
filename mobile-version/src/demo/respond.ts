import type { InternalAxiosRequestConfig } from 'axios';
import { battlePerson, handleDateMatch } from './dateArena';
import { guideReply } from './guideReply';
import { DEMO_TOKEN, type DemoScoutDeal } from './seed';
import { accountAsSession, demoId, findDemoAccount, getDemoState, updateDemo } from './store';

export type DemoResult = { status: number; data: unknown };

const GUIDES = [
  {
    id: 'amara',
    name: 'Amara Cole',
    specialty: 'Dating, style, intimacy, couples & money',
    tagline: 'Every desk. I stay with you on all of them.',
    personality: 'Warm and direct.',
    thinking: 'One next move, on whatever desk this lives.',
    portrait: '',
    voice: { hint: 'female', pitch: 1.05, rate: 0.94 },
    ratings: { directness: 8, warmth: 9, datingIq: 9, texting: 9, style: 9, boundaries: 9, healing: 9, attraction: 8 },
    expertise: ['dating', 'texting', 'style', 'money'],
    categoryIds: ['dating-apps', 'texting', 'style-fashion', 'financial-literacy', 'bedroom'],
    lens: 'feminine',
    servesAll: true,
    charStyle: { actionCue: '', catchphrases: ['One next move'], mindset: 'The whole life, one desk at a time.' },
  },
  {
    id: 'kenji',
    name: 'Kenji Sato',
    specialty: 'Dating, style, intimacy, couples & money',
    tagline: 'Same desks. Straight answers.',
    personality: 'Calm and blunt.',
    thinking: 'Cut the noise, then one move.',
    portrait: '',
    voice: { hint: 'male', pitch: 0.92, rate: 0.95 },
    ratings: { directness: 9, warmth: 7, datingIq: 9, texting: 9, style: 8, boundaries: 9, healing: 7, attraction: 8 },
    expertise: ['dating', 'texting', 'style', 'money'],
    categoryIds: ['dating-apps', 'texting', 'style-fashion', 'financial-literacy', 'bedroom'],
    lens: 'masculine',
    servesAll: true,
    charStyle: { actionCue: '', catchphrases: ['Cut the noise'], mindset: 'Straight answers on every desk.' },
  },
];

function bodyOf(config: InternalAxiosRequestConfig): Record<string, unknown> {
  const raw = config.data;
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw) as unknown;
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (typeof raw === 'object') return raw as Record<string, unknown>;
  return {};
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function pathOf(url: string): string {
  const clean = url.split('?')[0];
  const at = clean.indexOf('/api/');
  return (at >= 0 ? clean.slice(at) : clean).replace(/\/+$/, '') || '/';
}

function paramsOf(config: InternalAxiosRequestConfig): Record<string, string> {
  const params = config.params;
  if (!params || typeof params !== 'object') return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(params as Record<string, unknown>)) {
    if (value != null) out[key] = String(value);
  }
  return out;
}

function profileOf(id: string) {
  const state = getDemoState();
  const account = state.accounts.find((item) => item.id === id);
  const person = account || state.people.find((item) => item.id === id);
  if (!person) return null;
  return {
    ...person,
    profileSetupComplete: account?.profileSetupComplete ?? true,
    photoVerifiedAt: account?.photoVerifiedAt ?? new Date().toISOString(),
    highlights: [],
    stories: [],
    disappearingPhotos: [],
    closeFriendIds: [],
    isPaused: false,
    inRelationship: false,
    photoLock: {
      photoVerifiedAt: account?.photoVerifiedAt ?? new Date().toISOString(),
      createdAt: new Date().toISOString(),
      deadlineAt: new Date().toISOString(),
      locked: false,
      daysUntilDeadline: 7,
      hasProfilePicture: false,
      message: 'Demo photo check is already clear.',
    },
  };
}

function postView(post: ReturnType<typeof getDemoState>['posts'][number]) {
  const { likedByMe: _liked, ...rest } = post;
  return rest;
}

function schoolToday() {
  return {
    setupComplete: true,
    homeTime: { hour: 20, minute: 0 },
    today: '2026-12-08',
    alreadyCompletedToday: false,
    showNotification: !getDemoState().ui.empty,
    showOnLogin: false,
    currentTopic: {
      id: 'clear-invite',
      day: 3,
      title: 'One clear invite',
      lessonTitle: 'Send one time, then stop',
      description: 'A plan with a time beats another paragraph.',
      icon: '✉️',
      guideCategoryId: 'texting',
      dailyWorkout: 'Send one invite with a day and a time.',
      quiz: [
        {
          id: 'q1',
          question: 'What belongs in the invite?',
          options: ['A day and a time', 'Three paragraphs', 'A quiz about their profile'],
          correctIndex: 0,
        },
      ],
    },
    topicIndex: 2,
    dayNumber: 3,
    totalClasses: 12,
    alternateSuggestion: null,
    progressPercent: 20,
    completedCount: 2,
    compliance: null,
    finance: null,
  };
}

function nextBattlePartner() {
  const state = getDemoState();
  const pool = state.people.filter((person) => person.gender !== state.me.gender && person.profilePicture);
  const list = pool.length ? pool : state.people.filter((person) => person.profilePicture);
  if (!list.length) return null;
  return list[state.battlePick % list.length];
}

const SPEED_PROMPTS = [
  'What is one plan you would actually keep this week?',
  'Which day are you actually free, and what would you do with it?',
  'What does a good year look like from where you are now?',
];

function openSpeedDate(intro?: string) {
  const live = getDemoState();
  const partner = nextBattlePartner() || live.people[0];
  const battle = {
    id: demoId('battle'),
    status: 'live',
    phase: 'wingman',
    startedAt: new Date().toISOString(),
    wingmanEndsAt: intro ? new Date(Date.now() - 1000).toISOString() : new Date(Date.now() + 60_000).toISOString(),
    ejectEndsAt: new Date(Date.now() + 120_000).toISOString(),
    serverNow: new Date().toISOString(),
    prompt: { id: demoId('prompt'), text: intro || SPEED_PROMPTS[live.battlePick % SPEED_PROMPTS.length] },
    me: battlePerson(live.me, 0),
    partner: battlePerson(partner, 1 + (live.battlePick % 4)),
    myConfirmed: false,
    partnerConfirmed: true,
    ejectedByMe: false,
    youWereRejected: false,
    ejectReason: null,
    matchedUserId: null,
  };
  updateDemo((draft) => {
    draft.battlePick += 1;
    draft.activeBattle = battle;
  });
  return battle;
}

function battleState() {
  const state = getDemoState();
  const previewPerson = nextBattlePartner();
  const battle = state.activeBattle
    ? { ...state.activeBattle, serverNow: new Date().toISOString() }
    : null;
  return {
    profile: {
      searchText: 'Someone who likes a walk and a real plan',
      maxDistanceKm: 25,
      bestQuality: 'Shows up',
      futurePlans: 'A calm year in the same city',
      workingOnSelf: true,
    },
    triesLeft: state.ui.empty ? 0 : state.battleTries,
    freeRemaining: state.battleTries,
    paidRemaining: state.checkout?.confirmed ? 3 : 0,
    priceEur: 0,
    packRounds: 3,
    coachLocked: false,
    coach: null,
    tips: ['One specific plan beats a long opener.'],
    coachOpener: 'Sunday market, ten o’clock?',
    battle,
    outcome: null,
    preview: previewPerson ? battlePerson(previewPerson, 1.2) : null,
    allocationNote: state.checkout?.confirmed ? state.checkout.confirmation : null,
    blocked: null,
    emptyReason: state.ui.empty ? 'Demo empty state: nobody is in the arena.' : null,
    searching: false,
  };
}

function conversations() {
  const state = getDemoState();
  if (state.ui.empty) return [];
  const hidden = new Set([...state.blockedUserIds, ...state.unmatchedUserIds]);
  const byPartner = new Map<string, (typeof state.messages)[number]>();
  for (const message of state.messages) {
    const other = message.fromUserId === state.me.id ? message.toUserId : message.fromUserId;
    if (other === state.me.id || hidden.has(other)) continue;
    const prev = byPartner.get(other);
    if (!prev || message.createdAt >= prev.createdAt) byPartner.set(other, message);
  }
  return [...byPartner.entries()].map(([userId, lastMessage]) => {
    const person = state.people.find((item) => item.id === userId);
    const unread = state.messages.filter((item) => item.fromUserId === userId && item.toUserId === state.me.id && !item.read).length;
    return {
      userId,
      name: person?.name || 'Someone',
      profilePicture: person?.profilePicture || null,
      lastMessage,
      unreadCount: unread,
      intent: state.chatIntents[userId] || null,
    };
  });
}

/** Answer one app request from the in-memory demo world. No network. */
export function respondToDemo(config: InternalAxiosRequestConfig): DemoResult {
  const state = getDemoState();
  const method = String(config.method || 'get').toLowerCase();
  const path = pathOf(String(config.url || ''));
  const params = paramsOf(config);
  const body = bodyOf(config);

  if (state.ui.failNext && method !== 'get') {
    updateDemo((draft) => {
      draft.ui.failNext = false;
    });
    return { status: 503, data: { error: 'Demo error. Nothing left this phone.' } };
  }

  const dateMatch = handleDateMatch(method, path, body);
  if (dateMatch) return dateMatch;

  if (path.startsWith('/api/auth/signup')) {
    const name = text(body.name).trim() || 'New member';
    const username = text(body.username).trim().toLowerCase() || `guest${Date.now().toString(36)}`;
    if (findDemoAccount(username)) return { status: 409, data: { error: 'That username is already in the demo.' } };
    const account = {
      id: demoId('acct'),
      name,
      username,
      email: text(body.email).trim() || `${username}@demo.local`,
      city: 'Lisbon',
      country: 'Portugal',
      age: 26,
      gender: 'female' as const,
      bio: '',
      profession: '',
      isOnline: true,
      profilePicture: 'https://i.pravatar.cc/400?img=49',
      lifeStage: 'building' as const,
      freeDays: ['saturday'] as Array<'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday'>,
      profileSetupComplete: false,
      photoVerifiedAt: null,
      aiGuideId: 'amara',
      dateLookingFor: [] as string[],
    };
    updateDemo((draft) => {
      draft.accounts.push(account);
      draft.me = account;
    });
    return { status: 200, data: { message: 'Demo account created.', token: DEMO_TOKEN, user: accountAsSession(account) } };
  }

  if (path.startsWith('/api/auth/login') || path.startsWith('/api/auth/login-pin')) {
    const identifier = text(body.username) || text(body.email) || text(body.identifier) || text(body.phoneNumber);
    const account = findDemoAccount(identifier) || getDemoState().me;
    updateDemo((draft) => {
      draft.me = account;
    });
    return { status: 200, data: { message: 'Demo sign-in.', token: DEMO_TOKEN, user: accountAsSession(account) } };
  }

  if (path.includes('/username-available')) {
    const taken = Boolean(findDemoAccount(params.u || ''));
    return { status: 200, data: { available: !taken, reason: taken ? 'Taken in the demo.' : undefined } };
  }

  if (path === '/api/profile/me' && method === 'get') return { status: 200, data: profileOf(state.me.id) };
  if (path === '/api/profile/me' && (method === 'put' || method === 'patch')) {
    updateDemo((draft) => {
      Object.assign(draft.me, body);
      const index = draft.accounts.findIndex((item) => item.id === draft.me.id);
      if (index >= 0) draft.accounts[index] = draft.me;
    });
    return { status: 200, data: { user: profileOf(getDemoState().me.id), message: 'Profile saved in the demo.' } };
  }
  if (path === '/api/profile/setup' && method === 'post') {
    updateDemo((draft) => {
      draft.me.profileSetupComplete = true;
      draft.me.photoVerifiedAt = new Date().toISOString();
      if (typeof body.profilePicture === 'string') draft.me.profilePicture = body.profilePicture;
    });
    return { status: 200, data: { user: accountAsSession(getDemoState().me) } };
  }
  if (path === '/api/profile/photo-lock') {
    return { status: 200, data: profileOf(state.me.id)?.photoLock };
  }
  if (path.startsWith('/api/profile/')) {
    const id = path.split('/').pop() || '';
    const profile = profileOf(id);
    if (!profile) return { status: 404, data: { error: 'That demo profile is not here.' } };
    return { status: 200, data: profile };
  }

  if ((path === '/api/posts/feed' || path === '/api/posts') && method === 'get') {
    let posts = state.ui.empty ? [] : state.posts.map(postView);
    const mode = params.mode || 'for_you';
    if (mode === 'saved') posts = posts.filter((post) => state.savedIds.includes(post.id));
    if (mode === 'trending') posts = [...posts].sort((a, b) => b.likes - a.likes);
    if (mode === 'videos') posts = posts.filter((post) => post.contentType === 'video');
    if (mode === 'photos') posts = posts.filter((post) => post.contentType === 'image');
    return { status: 200, data: { posts, feedMeta: { mode, personalized: true, trendingTags: ['lisbon', 'plans'] } } };
  }
  if (path === '/api/posts/saved/ids') return { status: 200, data: { savedIds: state.ui.empty ? [] : state.savedIds } };
  if (path === '/api/posts/blowing-up-count') return { status: 200, data: { count: state.ui.empty ? 0 : 2 } };
  if (path === '/api/posts/recommendations') {
    return { status: 200, data: { recommendations: state.ui.empty ? [] : state.posts.map(postView), trendingTags: ['lisbon'] } };
  }
  if (path === '/api/posts' && method === 'post') {
    const post = {
      id: demoId('post'),
      userId: state.me.id,
      type: (text(body.type) === 'warning' ? 'warning' : 'positive') as 'warning' | 'positive',
      contentType: (text(body.contentType) === 'image' || text(body.contentType) === 'video' ? text(body.contentType) : 'text') as 'text' | 'image' | 'video',
      content: text(body.content) || 'A new demo note.',
      title: text(body.title),
      tags: Array.isArray(body.tags) ? body.tags.map(String) : [],
      likes: 0,
      shares: 0,
      views: 0,
      likedByMe: false,
      comments: [],
      createdAt: new Date().toISOString(),
      user: { id: state.me.id, name: state.me.name, username: state.me.username, profilePicture: state.me.profilePicture },
    };
    updateDemo((draft) => {
      draft.posts.unshift(post);
      draft.notifications.unshift({
        id: demoId('note'),
        title: 'Post published',
        body: 'Your note is on the demo feed.',
        read: false,
        createdAt: new Date().toISOString(),
      });
    });
    return { status: 200, data: { post: postView(post) } };
  }
  const postAction = path.match(/^\/api\/posts\/([^/]+)\/(like|comment|share|save|view)$/);
  if (postAction) {
    const [, postId, action] = postAction;
    if (action === 'view' || action === 'share') {
      updateDemo((draft) => {
        const post = draft.posts.find((item) => item.id === postId);
        if (post && action === 'share') post.shares += 1;
        if (post && action === 'view') post.views += 1;
      });
      return { status: 200, data: { ok: true } };
    }
    if (action === 'like') {
      updateDemo((draft) => {
        const post = draft.posts.find((item) => item.id === postId);
        if (!post) return;
        post.likedByMe = !post.likedByMe;
        post.likes += post.likedByMe ? 1 : -1;
      });
      return { status: 200, data: { ok: true } };
    }
    if (action === 'comment') {
      updateDemo((draft) => {
        const post = draft.posts.find((item) => item.id === postId);
        if (!post) return;
        post.comments.push({
          id: demoId('comment'),
          userId: draft.me.id,
          userName: draft.me.name,
          content: text(body.content) || 'Nice.',
          createdAt: new Date().toISOString(),
        });
      });
      return { status: 200, data: { ok: true } };
    }
    if (action === 'save' && method === 'post') {
      updateDemo((draft) => {
        if (!draft.savedIds.includes(postId)) draft.savedIds.push(postId);
      });
      return { status: 200, data: { saved: true, savedIds: getDemoState().savedIds } };
    }
  }
  if (path.match(/^\/api\/posts\/([^/]+)\/save$/) && method === 'delete') {
    const postId = path.split('/')[3];
    updateDemo((draft) => {
      draft.savedIds = draft.savedIds.filter((id) => id !== postId);
    });
    return { status: 200, data: { saved: false, savedIds: getDemoState().savedIds } };
  }
  if (path.match(/^\/api\/posts\/([^/]+)$/) && method === 'delete') {
    const postId = path.split('/')[3];
    updateDemo((draft) => {
      draft.posts = draft.posts.filter((post) => post.id !== postId);
      draft.savedIds = draft.savedIds.filter((id) => id !== postId);
    });
    return { status: 200, data: { ok: true } };
  }

  if (path === '/api/connections/buzzes') {
    const received = state.ui.empty ? [] : state.buzzes.filter((buzz) => buzz.toUserId === state.me.id);
    const sent = state.ui.empty ? [] : state.buzzes.filter((buzz) => buzz.fromUserId === state.me.id);
    return { status: 200, data: { received, sent } };
  }
  if (path === '/api/connections/nearby') {
    const users = state.ui.empty
      ? []
      : state.people.map((person) => ({
          id: person.id,
          name: person.name,
          username: person.username,
          profilePicture: null,
          isOnline: person.isOnline,
        }));
    return { status: 200, data: { users } };
  }
  if (path === '/api/connections/venues' || path === '/api/connections/search-places') {
    const q = (params.q || '').toLowerCase();
    const type = params.type && params.type !== 'none' ? params.type : '';
    let places = [
      { venue: 'A Taberna', venueType: 'restaurant', location: { lat: 38.72, lon: -9.14 }, count: 3, preferenceHits: 2 },
      { venue: 'Miradouro café', venueType: 'cafe', location: { lat: 38.71, lon: -9.15 }, count: 2, preferenceHits: 1 },
      { venue: 'Riverside bar', venueType: 'bar', location: { lat: 38.7, lon: -9.16 }, count: 4, preferenceHits: 1 },
    ];
    if (state.ui.empty) places = [];
    if (q) places = places.filter((place) => place.venue.toLowerCase().includes(q));
    if (type) places = places.filter((place) => place.venueType === type);
    return {
      status: 200,
      data: {
        venues: places.map((place) => ({ ...place, users: [] })),
        places,
        mostConcentrated: places[0] || null,
        locationName: 'Lisbon',
        liveMap: false,
        message: places.length ? undefined : 'No demo places match that filter.',
      },
    };
  }
  if (path === '/api/connections/ip-place' || path === '/api/connections/location' || path === '/api/connections/reverse-geocode') {
    return { status: 200, data: { lat: 38.7223, lon: -9.1393, city: 'Lisbon', country: 'Portugal', displayName: 'Lisbon, Portugal' } };
  }
  if (path === '/api/connections/geocode') {
    return { status: 200, data: { lat: 38.7223, lon: -9.1393, displayName: params.q || 'Lisbon' } };
  }
  if (path === '/api/connections/prefs') return { status: 200, data: { connectionsVisible: true } };
  if (path === '/api/connections/buzz' && method === 'post') {
    const toUserId = text(body.toUserId);
    const person = state.people.find((item) => item.id === toUserId);
    const buzz = {
      id: demoId('buzz'),
      fromUserId: state.me.id,
      toUserId,
      status: 'pending' as const,
      createdAt: new Date().toISOString(),
      fromUserName: state.me.name,
      fromUsername: state.me.username,
    };
    updateDemo((draft) => {
      draft.buzzes.push(buzz);
    });
    return { status: 200, data: { message: `Buzz sent to ${person?.name || 'them'} in the demo.`, buzz, openChat: false } };
  }
  if (path === '/api/connections/buzz/respond') {
    const buzzId = text(body.buzzId);
    const response = text(body.response) as 'accepted' | 'rejected' | 'talk_later';
    let chatUserId = '';
    updateDemo((draft) => {
      const buzz = draft.buzzes.find((item) => item.id === buzzId);
      if (!buzz) return;
      buzz.status = response || 'accepted';
      chatUserId = buzz.fromUserId;
    });
    return {
      status: 200,
      data: {
        buzz: getDemoState().buzzes.find((item) => item.id === buzzId),
        openChat: response === 'accepted',
        chatUserId,
        comfortingMessage: response === 'rejected' ? 'Plenty of tables left in the demo city.' : undefined,
      },
    };
  }

  if (path === '/api/chat/conversations') return { status: 200, data: { conversations: conversations() } };
  const thread = path.match(/^\/api\/chat\/conversation\/([^/]+)$/);
  if (thread && method === 'get') {
    const otherUserId = thread[1];
    const messages = state.ui.empty
      ? []
      : state.messages.filter(
          (message) =>
            (message.fromUserId === state.me.id && message.toUserId === otherUserId) ||
            (message.fromUserId === otherUserId && message.toUserId === state.me.id)
        );
    updateDemo((draft) => {
      for (const message of draft.messages) {
        if (message.fromUserId === otherUserId && message.toUserId === draft.me.id) message.read = true;
      }
    });
    const human = messages.filter((message) => message.fromUserId && message.content).length;
    return {
      status: 200,
      data: {
        messages,
        emojiChallenge: human < 6
          ? {
              active: true,
              remaining: Math.max(1, 6 - human),
              endsAt: new Date(Date.now() + 1800000).toISOString(),
              reason: 'new_match',
              banner: `Emoji-Only Challenge: you can only communicate with emojis this round. ${Math.max(1, 6 - human)} messages left, then normal text unlocks.`,
            }
          : { active: false, remaining: 0, endsAt: null, reason: null, banner: null },
      },
    };
  }
  if ((path === '/api/chat/block' || path === '/api/chat/mute' || path === '/api/chat/unmatch') && method === 'post') {
    const otherId = text(body.blockedUserId) || text(body.mutedUserId) || text(body.unmatchedUserId);
    if (!otherId) return { status: 400, data: { error: 'Choose a person first.' } };
    updateDemo((draft) => {
      if (path.endsWith('/block') && !draft.blockedUserIds.includes(otherId)) draft.blockedUserIds.push(otherId);
      if (path.endsWith('/mute') && !draft.mutedUserIds.includes(otherId)) draft.mutedUserIds.push(otherId);
      if (path.endsWith('/unmatch')) {
        if (!draft.unmatchedUserIds.includes(otherId)) draft.unmatchedUserIds.push(otherId);
        draft.messages = draft.messages.filter(
          (message) =>
            !(
              (message.fromUserId === draft.me.id && message.toUserId === otherId) ||
              (message.fromUserId === otherId && message.toUserId === draft.me.id)
            )
        );
      }
    });
    return { status: 200, data: { ok: true, demo: true, message: 'Saved in demo mode on this phone. No live account was changed.' } };
  }

  if (path === '/api/reports' && method === 'post') {
    const reportedUserId = text(body.reportedUserId);
    const category = text(body.category) || 'other';
    if (!reportedUserId) return { status: 400, data: { error: 'Choose who to report.' } };
    const report = {
      id: demoId('report'),
      reportedUserId,
      category,
      contentKind: text(body.contentKind) || null,
      contentId: text(body.contentId) || null,
      createdAt: new Date().toISOString(),
      status: 'pending' as const,
    };
    updateDemo((draft) => {
      draft.safetyReports.unshift(report);
      if (['harassment', 'violence', 'underage'].includes(category) && !draft.blockedUserIds.includes(reportedUserId)) {
        draft.blockedUserIds.push(reportedUserId);
      }
    });
    return {
      status: 200,
      data: {
        demo: true,
        message: 'Demo Mode only. This report stayed on this phone and was not sent to a moderation team.',
        report: { ...report, reporterId: state.me.id, description: '' },
      },
    };
  }

  if (path === '/api/chat/send' && method === 'post') {
    const toUserId = text(body.toUserId);
    if (state.blockedUserIds.includes(toUserId) || state.unmatchedUserIds.includes(toUserId)) {
      return { status: 403, data: { error: 'Messaging is off. You blocked or unmatched this person in the demo.' } };
    }
    const content = text(body.content).trim();
    const emojiOnly = !content || (!/[A-Za-z0-9]/.test(content) && /\p{Extended_Pictographic}/u.test(content));
    if (!emojiOnly && !content.startsWith('data:')) {
      const threadCount = state.messages.filter((message) => message.toUserId === toUserId || message.fromUserId === toUserId).length;
      if (threadCount < 6) {
        return { status: 400, data: { error: 'Emoji-Only Challenge is on. Send emojis only until this round ends.', code: 'EMOJI_ONLY' } };
      }
    }
    const mine = {
      id: demoId('msg'),
      fromUserId: state.me.id,
      toUserId,
      content,
      createdAt: new Date().toISOString(),
      read: true,
    };
    const person = state.people.find((item) => item.id === toUserId);
    const replies = [
      'Got it. I’m free after seven if you want to make it a plan.',
      'That works. Send the place and I’ll be there.',
      'I saw that. Want to keep it to one drink and a walk?',
    ];
    const reply = {
      id: demoId('msg'),
      fromUserId: toUserId,
      toUserId: state.me.id,
      content: replies[state.messages.length % replies.length],
      createdAt: new Date().toISOString(),
      read: false,
    };
    updateDemo((draft) => {
      draft.messages.push(mine, reply);
      draft.notifications.unshift({
        id: demoId('note'),
        title: `${person?.name || 'Someone'} replied`,
        body: reply.content,
        read: false,
        createdAt: reply.createdAt,
      });
    });
    return { status: 200, data: { message: mine } };
  }

  if (path === '/api/chat/users/search' && method === 'get') {
    const q = (params.q || '').trim().toLowerCase();
    const hidden = new Set([...state.blockedUserIds, ...state.unmatchedUserIds, state.me.id]);
    const users = state.people
      .filter((person) => !hidden.has(person.id))
      .filter((person) => !q || `${person.name} ${person.username}`.toLowerCase().includes(q))
      .map((person) => ({ id: person.id, name: person.name, username: person.username, profilePicture: person.profilePicture }));
    return { status: 200, data: { users } };
  }

  if (path === '/api/chat/users' && method === 'get') {
    const hidden = new Set([...state.blockedUserIds, ...state.unmatchedUserIds, state.me.id]);
    const users = state.people
      .filter((person) => !hidden.has(person.id))
      .map((person) => ({ id: person.id, name: person.name, username: person.username, profilePicture: person.profilePicture }));
    return { status: 200, data: { users } };
  }

  const intentPath = path.match(/^\/api\/chat\/intents\/([^/]+)$/);
  if (intentPath && method === 'put') {
    const otherUserId = intentPath[1];
    const intent = body.intent;
    if (intent !== null && intent !== 'serious' && intent !== 'casual' && intent !== 'friends') {
      return { status: 400, data: { error: 'Pick serious, casual, or friends.' } };
    }
    updateDemo((draft) => {
      if (intent === 'serious' || intent === 'casual' || intent === 'friends') draft.chatIntents[otherUserId] = intent;
      else delete draft.chatIntents[otherUserId];
    });
    return { status: 200, data: { intents: getDemoState().chatIntents, intent: intent || null } };
  }

  if (path === '/api/events' && method === 'get') {
    const q = (params.q || params.city || '').toLowerCase();
    let events = state.ui.empty ? [] : state.events;
    if (q) events = events.filter((event) => `${event.title} ${event.city} ${event.description || ''}`.toLowerCase().includes(q));
    return { status: 200, data: { events, safetyNote: 'Demo events stay on this phone.', locationUsed: 'Lisbon' } };
  }
  if (path === '/api/events/my') {
    return { status: 200, data: { events: state.events.filter((event) => event.creatorUserId === state.me.id) } };
  }
  if (path === '/api/events' && method === 'post') {
    const event = {
      id: demoId('event'),
      creatorUserId: state.me.id,
      type: text(body.type) || 'drinks',
      title: text(body.title) || 'Untitled demo plan',
      description: text(body.description),
      city: text(body.city) || state.me.city,
      country: text(body.country) || state.me.country,
      startDate: text(body.startDate) || '2026-12-20',
      startTime: text(body.startTime) || '19:00',
      endTime: text(body.endTime) || '21:00',
      createdAt: new Date().toISOString(),
      ended: false,
      creator: { id: state.me.id, name: state.me.name, username: state.me.username, profilePicture: null },
    };
    updateDemo((draft) => {
      draft.events.unshift(event);
    });
    return { status: 200, data: { event } };
  }
  if (path.match(/^\/api\/events\/([^/]+)$/) && method === 'delete') {
    const id = path.split('/')[3];
    updateDemo((draft) => {
      draft.events = draft.events.filter((event) => event.id !== id);
    });
    return { status: 200, data: { ok: true } };
  }
  if (path.match(/^\/api\/events\/([^/]+)$/) && method === 'get') {
    const id = path.split('/')[3];
    const event = state.events.find((item) => item.id === id);
    if (!event) return { status: 404, data: { error: 'That demo event is gone.' } };
    return { status: 200, data: { event } };
  }

  if (path === '/api/settings' && method === 'get') return { status: 200, data: { settings: state.settings } };
  if (path.startsWith('/api/settings') && (method === 'put' || method === 'patch')) {
    updateDemo((draft) => {
      draft.settings = { ...draft.settings, ...body, userId: draft.me.id };
      for (const key of ['notifications', 'privacy', 'filters', 'accessibility'] as const) {
        if (body[key] && typeof body[key] === 'object') {
          draft.settings[key] = { ...(draft.settings[key] as object), ...(body[key] as object) };
        }
      }
    });
    return { status: 200, data: { settings: getDemoState().settings } };
  }

  if (path === '/api/notifications' && method === 'get') {
    return { status: 200, data: { notifications: state.ui.empty ? [] : state.notifications } };
  }
  if (path.match(/^\/api\/notifications\/([^/]+)$/) && method === 'delete') {
    const id = path.split('/')[3];
    updateDemo((draft) => {
      draft.notifications = draft.notifications.filter((item) => item.id !== id);
    });
    return { status: 200, data: { ok: true } };
  }

  if (path.startsWith('/api/ai-guides')) {
    if (path.endsWith('/me')) {
      const guide = GUIDES.find((item) => item.id === state.me.aiGuideId) || GUIDES[0];
      return { status: 200, data: { guide } };
    }
    if (path.endsWith('/assign')) {
      const guideId = text(body.guideId) || 'amara';
      updateDemo((draft) => {
        draft.me.aiGuideId = guideId;
      });
      return { status: 200, data: { guide: GUIDES.find((item) => item.id === guideId) || GUIDES[0], status: { grade: 'A' } } };
    }
    if (path.endsWith('/chat') || path.endsWith('/interpret') || path.endsWith('/coach-texting')) {
      const guide = GUIDES.find((item) => item.id === text(body.guideId)) || GUIDES.find((item) => item.id === state.me.aiGuideId) || GUIDES[0];
      const heard = text(body.message) || text(body.query) || text(body.question);
      const history = Array.isArray(body.history) ? (body.history as Array<{ from?: string; text?: string }>) : [];
      const reply = guideReply(guide.name, heard, history);
      return {
        status: 200,
        data: {
          reply,
          mode: 'chat',
          guides: GUIDES,
          guess: null,
          alternates: [],
          openChat: true,
          advice: {
            guideId: guide.id,
            guideName: guide.name,
            specialty: guide.specialty,
            situation: heard.slice(0, 180),
            opinion: reply,
            whyItWorks: 'It answers the sentence you typed.',
            replies: [],
            nextMove: 'Add one detail if you want it narrower.',
            watchFor: 'Do not send a second message until they answer.',
          },
        },
      };
    }
    return { status: 200, data: { guides: GUIDES } };
  }

  if (path === '/api/school/today' || path.startsWith('/api/school')) {
    if (method === 'get') return { status: 200, data: schoolToday() };
    return { status: 200, data: { ...schoolToday(), alreadyCompletedToday: true, message: 'Marked done in the demo.' } };
  }

  if (path.startsWith('/api/dating-battle')) {
    if (path.endsWith('/checkout')) {
      const sessionId = demoId('pay');
      updateDemo((draft) => {
        draft.checkout = {
          sessionId,
          confirmed: false,
          confirmation: 'Demo checkout is ready. No card, email, or bank was used.',
        };
      });
      return { status: 200, data: { url: '', sessionId, priceEur: 0, demo: true, confirmation: getDemoState().checkout?.confirmation } };
    }
    if (path.endsWith('/confirm-payment')) {
      updateDemo((draft) => {
        draft.battleTries = 3;
        if (draft.checkout) {
          draft.checkout.confirmed = true;
          draft.checkout.confirmation = 'Demo payment confirmed. Three arena rounds were added on this phone only.';
        }
      });
      return { status: 200, data: { paid: true, triesLeft: 3, alreadyCredited: false } };
    }
    if (path.endsWith('/start')) {
      if (state.battleTries <= 0 && !state.checkout?.confirmed) {
        return { status: 402, data: { error: 'Demo rounds are used up. Confirm the demo checkout to continue.' } };
      }
      updateDemo((draft) => {
        draft.battleTries = Math.max(0, draft.battleTries - 1);
      });
      const battle = openSpeedDate();
      return { status: 200, data: { ...battleState(), battle } };
    }
    if (path.endsWith('/confirm')) {
      updateDemo((draft) => {
        if (!draft.activeBattle) return;
        draft.activeBattle = { ...draft.activeBattle, myConfirmed: true };
      });
      return { status: 200, data: battleState() };
    }
    if (path.endsWith('/prompt')) {
      const prompts = [
        'What would you do on your free day if they said yes?',
        'Where are you in life this year — building, steady, or settled?',
        'Name one plan you would not cancel.',
      ];
      updateDemo((draft) => {
        if (!draft.activeBattle) return;
        const current = draft.activeBattle.prompt as { id?: string; text?: string } | undefined;
        const next = prompts[(draft.battlePick + (current?.text?.length || 0)) % prompts.length];
        draft.activeBattle = { ...draft.activeBattle, prompt: { id: demoId('prompt'), text: next } };
      });
      return { status: 200, data: battleState() };
    }
    if (path.endsWith('/eject')) {
      const previous = (state.activeBattle?.partner as { name?: string } | undefined)?.name || 'They';
      const reason = text(body.reason) || 'Different life stage';
      const battle = openSpeedDate(`${previous} is out (${reason}). This is your next speed date.`);
      return { status: 200, data: { ...battleState(), battle, outcome: null } };
    }
    if (path.endsWith('/resolve')) {
      updateDemo((draft) => {
        if (!draft.activeBattle) return;
        const partner = draft.activeBattle.partner as { id?: string } | undefined;
        draft.activeBattle = {
          ...draft.activeBattle,
          status: 'matched',
          phase: 'matched',
          myConfirmed: true,
          matchedUserId: partner?.id || null,
        };
      });
      const outcome = getDemoState().activeBattle;
      updateDemo((draft) => {
        draft.activeBattle = null;
      });
      return { status: 200, data: { ...battleState(), outcome, battle: null } };
    }
    return { status: 200, data: battleState() };
  }

  if (path.startsWith('/api/scout')) {
    const cards = state.ui.empty
      ? []
      : state.people.map((person) => ({
          userId: person.id,
          name: person.name,
          username: person.username,
          professionId: person.profession.toLowerCase().replace(/\s+/g, '-'),
          professionLabel: person.profession,
          city: person.city,
          years: 6,
          quality: 8,
          experienceScore: 70,
        }));
    const dealView = (deal: DemoScoutDeal) => {
      const person = getDemoState().people.find((item) => item.id === deal.partnerId);
      return {
        id: deal.id,
        mode: deal.mode,
        status: deal.status,
        partner: {
          id: person?.id || deal.partnerId,
          name: person?.name || 'Someone',
          username: person?.username || 'someone',
          professionLabel: person?.profession || 'Profession',
        },
        contractText:
          deal.mode === 'building'
            ? 'Demo 50/50 pre-agreement. Shared costs stay on this phone. Either person can end it. No bank is involved.'
            : null,
        iSigned: deal.iSigned,
        theySigned: deal.theySigned,
        speedDate:
          deal.status === 'speed_date' || deal.status === 'active'
            ? { iJoined: deal.joined, theyJoined: true, iConfirmed: deal.confirmed, theyConfirmed: false, live: deal.joined }
            : null,
        slots: [],
        events: [],
        tips:
          deal.mode === 'talk'
            ? ['Just Talk opens a chat. There is no contract and no shared money.']
            : ['Building is a 50/50 plan. Sign the pre-agreement, then join a speed date.'],
        goals: [],
        expenses: [],
        house: null,
        trackedCents: 0,
        eachShareCents: 0,
        mediation: [],
        settlement: deal.status === 'ended' ? { endedAt: new Date().toISOString(), reason: 'Ended in the demo', trackedCents: 0, eachShareCents: 0 } : null,
        notice: deal.notice,
      };
    };
    const scoutBody = (notice?: string) => {
      const live = getDemoState();
      const q = (params.q || text(body.professionId) || '').toLowerCase();
      const board = q ? cards.filter((card) => `${card.professionLabel} ${card.name} ${card.city}`.toLowerCase().includes(q)) : cards;
      const seen = new Set<string>();
      const professions = board.flatMap((card) => {
        if (seen.has(card.professionId)) return [];
        seen.add(card.professionId);
        return [{ id: card.professionId, label: card.professionLabel, group: 'Demo' }];
      });
      return {
        status: 200,
        data: {
          onboarded: true,
          professionId: 'product-designer',
          professionLabel: 'Product designer',
          years: 6,
          judgment: 4,
          experienceScore: 72,
          listSize: board.length,
          qualityFloor: 6,
          board,
          incoming: [],
          partnerships: live.scoutDeals.map(dealView),
          professions,
          notice: notice || live.scoutDeals[0]?.notice || '',
        },
      };
    };
    if (path.endsWith('/interest') && method === 'post') {
      const partnerId = text(body.targetUserId);
      const mode = text(body.mode) === 'building' ? 'building' : 'talk';
      const person = state.people.find((item) => item.id === partnerId);
      const notice =
        mode === 'talk'
          ? `Just Talk with ${person?.name || 'them'} is open. A chat is ready. No contract and no shared money.`
          : `Building with ${person?.name || 'them'} is a 50/50 plan. Sign the pre-agreement below, then you can join a speed date.`;
      updateDemo((draft) => {
        const existing = draft.scoutDeals.find((deal) => deal.partnerId === partnerId && deal.status !== 'ended');
        if (existing) {
          existing.notice = notice;
          return;
        }
        draft.scoutDeals.unshift({
          id: demoId('scout'),
          mode,
          status: mode === 'talk' ? 'talking' : 'awaiting_contract',
          partnerId,
          iSigned: false,
          theySigned: mode === 'talk',
          joined: false,
          confirmed: false,
          notice,
        });
      });
      return scoutBody(notice);
    }
    const touch = (change: (deal: DemoScoutDeal) => void, notice: string) => {
      updateDemo((draft) => {
        const deal = draft.scoutDeals.find((item) => path.includes(item.id));
        if (!deal) return;
        change(deal);
        deal.notice = notice;
      });
      return scoutBody(notice);
    };
    if (path.includes('/sign')) return touch((deal) => { deal.iSigned = true; deal.theySigned = true; deal.status = 'speed_date'; }, 'Pre-agreement signed in the demo. Join the speed date when you are ready.');
    if (path.includes('/speed-date/join')) return touch((deal) => { deal.joined = true; deal.status = 'speed_date'; }, 'You joined the demo speed date. Nothing was charged.');
    if (path.includes('/speed-date/confirm')) return touch((deal) => { deal.confirmed = true; deal.status = 'active'; }, 'You confirmed the match. Open the chat to keep talking.');
    if (path.includes('/terminate')) return touch((deal) => { deal.status = 'ended'; }, 'The 50/50 plan ended in the demo. No money moved.');
    if (path.includes('/reject')) return scoutBody('Declined. They stay on the board.');
    return scoutBody();
  }

  if (path === '/api/relationship' && method === 'get') return { status: 200, data: { relationship: state.relationship } };
  if (path === '/api/relationship/confirm-dating') {
    const partner = state.people.find((item) => item.id === text(body.partnerUserId)) || state.people[0];
    const relationship = {
      id: demoId('rel'),
      status: 'active' as const,
      partnerUserId: partner.id,
      partnerName: partner.name,
      partnerProfilePicture: null,
      userConfirmedDating: true,
      partnerConfirmedDating: true,
    };
    updateDemo((draft) => {
      draft.relationship = relationship;
    });
    return { status: 200, data: { relationship } };
  }

  if (path.startsWith('/api/guide-help')) {
    if (path.endsWith('/pay/stripe') || path.includes('stripe')) {
      return {
        status: 200,
        data: { demo: true, paid: true, url: '', sessionId: demoId('help'), message: 'Demo help is unlocked. No charge was made.' },
      };
    }
    return {
      status: 200,
      data: {
        allowed: true,
        isPremium: false,
        freeUsed: 0,
        freeRemaining: 5,
        paidCredits: 0,
        priceEur: 0,
        code: 'OK',
        testingFree: true,
        stripeConfigured: false,
      },
    };
  }

  if (path.includes('stripe') || path.includes('checkout')) {
    const sessionId = demoId('pay');
    return {
      status: 200,
      data: {
        demo: true,
        paid: true,
        url: '',
        sessionId,
        confirmation: 'Demo confirmation only. No payment, email, or notification was sent.',
      },
    };
  }

  if (path.startsWith('/api/safety')) {
    return {
      status: 200,
      data: {
        armed: false,
        contacts: [{ id: 'safe-1', name: 'Demo contact', phone: '000' }],
        alerts: [],
        message: 'Safety actions stay inside the demo.',
      },
    };
  }

  if (path.startsWith('/api/video-discovery')) {
    const person = state.people[0];
    const sample = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
    const post = {
      id: 'demo-video',
      userId: person?.id || 'demo',
      kind: 'goals',
      mediaUrl: sample,
      caption: 'Talking through my goals for this year.',
      narration: 'I want a calmer routine and honest conversation.',
      createdAt: new Date().toISOString(),
      author: { id: person?.id || 'demo', name: person?.name || 'Demo', profilePicture: person?.profilePicture || null, city: person?.city || null },
      comments: [{ id: 'c1', postId: 'demo-video', userId: person?.id || 'demo', userName: person?.name || 'Demo', content: 'This feels honest.', replyToId: null, replyToUserName: null, createdAt: new Date().toISOString() }],
      commentCount: 1,
      watched: false,
      decision: null,
    };
    if (path === '/api/video-discovery/feed' && method === 'get') {
      return { status: 200, data: { featuredMode: 'goals', mode: 'goals', goalsFeatured: true, rejectStreak: 0, override: null, posts: person ? [post] : [], mine: [] } };
    }
    if (path === '/api/video-discovery/posts' && method === 'post') return { status: 200, data: post };
    if (path.startsWith('/api/video-discovery/posts/') && method === 'get') return { status: 200, data: post };
    if (path.endsWith('/watch') && method === 'post') return { status: 200, data: { ...post, watched: true } };
    if (path.endsWith('/comments') && method === 'post') {
      return { status: 200, data: { ...post, comments: [...post.comments, { id: demoId('vc'), postId: post.id, userId: state.me.id, userName: state.me.name, content: text(body.content), replyToId: body.replyToId || null, replyToUserName: null, createdAt: new Date().toISOString() }], commentCount: 2 } };
    }
    if (path.endsWith('/decide') && method === 'post') {
      return { status: 200, data: { post, chatUserId: body.action === 'chat' ? post.userId : null, prompt: body.action === 'chat' ? 'Want to start chatting?' : null, override: null } };
    }
    const reelState = {
      day: new Date().toISOString().slice(0, 10),
      prompt: { id: 'home', text: 'At home' },
      prompts: [
        { id: 'work', text: 'At work' },
        { id: 'commute', text: 'Something odd on your commute' },
        { id: 'home', text: 'At home' },
        { id: 'shoes', text: 'Your shoes / angle right now' },
        { id: 'hair', text: 'Your hair today' },
      ],
      activeLimit: 3,
      reels: person ? [{ id: 'demo-reel', userId: person.id, promptId: 'home', promptText: 'At home', mediaUrl: person.profilePicture || sample, mediaType: 'photo', caption: 'At home', day: new Date().toISOString().slice(0, 10), createdAt: new Date().toISOString(), author: { id: person.id, name: person.name, profilePicture: person.profilePicture, city: person.city } }] : [],
      mine: [],
      activeMatches: person ? [{ userId: state.me.id, otherUserId: person.id, status: 'active', score: 40, name: person.name, profilePicture: person.profilePicture, blurred: false }] : [],
      potentialMatches: state.people[1] ? [{ userId: state.me.id, otherUserId: state.people[1].id, status: 'vault', score: 22, name: 'Potential match', profilePicture: null, blurred: true }] : [],
      vaultCount: state.people[1] ? 1 : 0,
    };
    if (path === '/api/video-discovery/reels' && method === 'get') return { status: 200, data: reelState };
    if (path === '/api/video-discovery/reels' && method === 'post') return { status: 200, data: reelState };
    if (path.includes('/reels/matches/') && method === 'post') return { status: 200, data: reelState };
    return { status: 200, data: reelState };
  }

  if (path.startsWith('/api/social-suite')) {
    if (path === '/api/social-suite/radar' && method === 'get') {
      return {
        status: 200,
        data: {
          optedIn: false,
          ghostMode: false,
          gender: '',
          lookingForGender: 'anyone',
          heightCm: null,
          hairColor: '',
          bodyType: '',
          lookingHeightMin: null,
          lookingHeightMax: null,
          lookingHairColors: [],
          lookingBodyTypes: [],
          locationFresh: false,
        },
      };
    }
    if (path.startsWith('/api/social-suite/radar')) {
      return {
        status: 200,
        data: path.includes('/scan')
          ? { optedIn: true, ghostMode: false, nearby: null }
          : {
              optedIn: true,
              ghostMode: false,
              gender: 'female',
              lookingForGender: 'anyone',
              heightCm: 168,
              hairColor: 'brown',
              bodyType: 'athletic',
              lookingHeightMin: null,
              lookingHeightMax: null,
              lookingHairColors: [],
              lookingBodyTypes: [],
              locationFresh: true,
            },
      };
    }
    if (path.startsWith('/api/social-suite/activities')) {
      return {
        status: 200,
        data: {
          ideas: [
            {
              id: 'park-walk',
              title: 'Golden-hour park loop',
              category: 'first-dates',
              budget: 'free',
              costLabel: 'Free',
              summary: 'Meet at a public park entrance and walk one easy loop.',
              savingsTip: 'Skip the cafe bill and keep the first hangout public.',
              placeType: 'park',
            },
          ],
        },
      };
    }
    if (path === '/api/social-suite/guide/chat') {
      return { status: 200, data: { reply: 'Keep it warm, specific, and easy to answer.', source: 'local', radarNearby: false } };
    }
    if (path.startsWith('/api/social-suite/glowup')) {
      return { status: 200, data: path === '/api/social-suite/glowup' && method === 'get' ? { challenges: [] } : { id: 'demo-glow', role: 'from', otherUserId: 'demo', status: 'pending', mySuggestions: [], theirSuggestions: [], myVote: null, verdictReady: false, matched: null, makeoverGuide: null, createdAt: new Date().toISOString() } };
    }
    if (path.startsWith('/api/social-suite/activity-plans')) {
      return { status: 200, data: method === 'get' ? { plans: [] } : { id: 'demo-plan', ideaId: 'park-walk', title: 'Golden-hour park loop' } };
    }
    return { status: 200, data: {} };
  }

  if (path.startsWith('/api/match-health')) {
    const health = {
      percent: 100,
      zone: 'full',
      lastActivityAt: new Date().toISOString(),
      lastMatchAt: new Date().toISOString(),
      lastChatAt: new Date().toISOString(),
      lastDateAt: null,
      idleHours: 1,
      graceHours: 24,
      refillHint: 'Matches, chats, and dates refill this bar to 100%.',
      alarmDue: false,
      alarmActive: false,
      alarmOff: false,
      snoozeUntil: null,
      soundEnabled: true,
      vibrateEnabled: true,
      shortcuts: [
        { id: 'voicespeed', label: 'Blind Voice Speed Date' },
        { id: 'dailyreels', label: 'Daily Activity Reels' },
      ],
    };
    return { status: 200, data: health };
  }

  if (path.startsWith('/api/voice-speed')) {
    const person = state.people[0];
    const queue = state.ui.empty || !person
      ? []
      : [
          { userId: person.id, displayName: 'Mystery voice', label: 'niche', labelText: 'Niche Match', score: 42, shared: ['coffee'], city: person.city || null, hasVoicePrompt: false },
          { userId: state.people[1]?.id || person.id, displayName: 'Mystery voice', label: 'trending', labelText: 'Trending / Hot', score: 36, shared: [], city: null, hasVoicePrompt: true },
          { userId: state.people[2]?.id || person.id, displayName: 'Mystery voice', label: 'new', labelText: 'New', score: 20, shared: [], city: null, hasVoicePrompt: false },
        ];
    const session = {
      id: 'demo-voice',
      status: 'live',
      label: 'niche',
      labelText: 'Niche Match',
      startedAt: new Date().toISOString(),
      endsAt: new Date(Date.now() + 180000).toISOString(),
      msRemaining: 180000,
      myClip: null,
      theirClip: null,
      myLike: null,
      theirLike: null,
      revealed: false,
      theirVoiceUrl: null,
      partner: { id: person?.id || 'demo', name: 'Mystery voice', profilePicture: null },
    };
    if (path === '/api/voice-speed/emoji-challenges' && method === 'get') {
      return {
        status: 200,
        data: {
          challenges: person
            ? [{
                active: true,
                remaining: 6,
                endsAt: new Date(Date.now() + 1800000).toISOString(),
                reason: 'new_match',
                banner: 'Emoji-Only Challenge: you can only communicate with emojis this round. 6 messages left, then normal text unlocks.',
                otherUserId: person.id,
                name: person.name,
                profilePicture: person.profilePicture || null,
              }]
            : [],
        },
      };
    }
    if (path === '/api/voice-speed/radio' && method === 'get') {
      return { status: 200, data: { queue, session: null, historyCount: 0 } };
    }
    if (path === '/api/voice-speed/start' && method === 'post') {
      return { status: 200, data: { queue, session, historyCount: 0 } };
    }
    if (path.endsWith('/clip') && method === 'post') {
      return { status: 200, data: { queue, session: { ...session, myClip: text(body.clip) || 'data:audio/webm;base64,AA==', theirClip: 'data:audio/webm;base64,AA==', status: 'deciding' }, historyCount: 0 } };
    }
    if (path.endsWith('/decide') && method === 'post') {
      const like = Boolean(body.like);
      return {
        status: 200,
        data: {
          queue,
          session: like
            ? { ...session, status: 'matched', myLike: true, theirLike: true, revealed: false, myClip: 'data:audio/webm;base64,AA==', theirClip: 'data:audio/webm;base64,AA==' }
            : null,
          historyCount: 1,
        },
      };
    }
    if (path === '/api/voice-speed/skip' && method === 'post') {
      return { status: 200, data: { queue: queue.slice(1), session, historyCount: 1 } };
    }
    if (path.endsWith('/reveal') && method === 'post') {
      return {
        status: 200,
        data: {
          queue,
          session: { ...session, status: 'matched', revealed: true, partner: { id: person?.id || 'demo', name: person?.name || 'Match', profilePicture: person?.profilePicture || null } },
          historyCount: 1,
        },
      };
    }
    return { status: 200, data: { queue, session: null, historyCount: 0 } };
  }

  if (path.startsWith('/api/streaks')) {
    const partner = state.people[0];
    const month = new Date().toISOString().slice(0, 7);
    const featured = [
      {
        id: `${month}-wingman`,
        title: 'Wingman: Rate a Profile Prompt',
        description: 'Score a dating prompt together and leave one rewrite.',
        audience: 'friend',
        category: 'friend',
        gameKind: 'wingman',
        monthBatch: month,
        status: 'approved',
        source: 'catalog',
        creatorUserId: null,
        creatorName: 'Hookup',
        payload: { prompt: 'The way to my heart is a specific plan, not a vague hangout.' },
        timesPlayed: 4,
      },
      {
        id: `${month}-compat`,
        title: 'Compatibility Quiz',
        description: 'Five lifestyle picks. Your score is how often you match.',
        audience: 'couple',
        category: 'game',
        gameKind: 'compatibility',
        monthBatch: month,
        status: 'approved',
        source: 'catalog',
        creatorUserId: null,
        creatorName: 'Hookup',
        payload: {
          questions: [
            { q: 'Ideal Friday', options: ['Night in', 'Night out'] },
            { q: 'Texting pace', options: ['Fast', 'Slow'] },
            { q: 'Travel style', options: ['Plan it', 'Wander'] },
            { q: 'Conflict', options: ['Talk now', 'Cool off'] },
            { q: 'Money dates', options: ['Split', 'Treat'] },
          ],
        },
        timesPlayed: 3,
      },
    ];
    const dashboard = {
      monthBatch: month,
      monthActivityCount: 120,
      partners: partner
        ? [{ id: partner.id, name: partner.name, username: partner.username, profilePicture: partner.profilePicture, kinds: ['friend'], reason: 'Inner Circle' }]
        : [],
      streaks: partner
        ? [{
            streak: {
              id: 'demo-streak',
              kind: 'friend',
              status: 'active',
              streakCount: 2,
              longestStreak: 2,
              freezeTokens: 1,
              freezeUntil: null,
              windowExpiresAt: new Date(Date.now() + 20 * 60 * 60 * 1000).toISOString(),
              recoverUntil: null,
              previousStreak: 0,
            },
            partner: { id: partner.id, name: partner.name, username: partner.username, profilePicture: partner.profilePicture },
            incoming: false,
            outgoing: false,
            frozen: false,
            recovering: false,
            urgency: 'calm',
            msRemaining: 20 * 60 * 60 * 1000,
            session: { myDone: false, partnerDone: false, myPayload: null, partnerPayload: null, completedAt: null },
            activity: featured[0],
          }]
        : [],
      community: [],
      mySuggestions: [],
      featured,
    };
    if (path === '/api/streaks' && method === 'get') return { status: 200, data: dashboard };
    if (path === '/api/streaks/suggest' && method === 'post') {
      return { status: 200, data: { activity: { ...featured[0], id: demoId('suggest'), title: text(bodyOf(config).title) || 'Suggested task', status: 'pending', source: 'community' } } };
    }
    if (path.endsWith('/play') && method === 'get') {
      return {
        status: 200,
        data: {
          streak: dashboard.streaks[0]?.streak,
          activity: featured[0],
          session: { myDone: false, partnerDone: false, myPayload: null, partnerPayload: null, completedAt: null },
          reveal: false,
          recovering: false,
        },
      };
    }
    if (path.endsWith('/play') && method === 'post') {
      return {
        status: 200,
        data: {
          streak: dashboard.streaks[0]?.streak,
          activity: featured[0],
          session: { myDone: true, partnerDone: false, myPayload: bodyOf(config), partnerPayload: null, completedAt: null },
          reveal: false,
          recovering: false,
        },
      };
    }
    return { status: 200, data: { streak: dashboard.streaks[0]?.streak, ok: true } };
  }

  if (path.startsWith('/api/confession')) {
    return {
      status: 200,
      data: {
        aiGuides: GUIDES,
        guides: [],
        sessions: [],
        info: { available: true },
        session: null,
        message: 'Confession replies stay on this phone.',
      },
    };
  }

  if (method === 'get') {
    return {
      status: 200,
      data: {
        ok: true,
        demo: true,
        items: [],
        users: state.ui.empty ? [] : state.people,
        posts: [],
        events: [],
        guides: GUIDES,
        notifications: state.ui.empty ? [] : state.notifications,
        relationship: state.relationship,
        settings: state.settings,
      },
    };
  }

  return { status: 200, data: { ok: true, demo: true, message: 'Saved in demo mode on this phone.' } };
}
