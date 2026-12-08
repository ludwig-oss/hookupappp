/** Fresh demo world. Every reset and every reload starts from this. */

export const DEMO_TOKEN = 'demo-session';

export type LifeStage = 'building' | 'stable' | 'established';

export type Weekday = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';

export type DemoPerson = {
  id: string;
  name: string;
  username: string;
  email: string;
  city: string;
  country: string;
  age: number;
  gender: 'female' | 'male';
  bio: string;
  profession: string;
  isOnline: boolean;
  profilePicture: string | null;
  lifeStage: LifeStage;
  freeDays: Weekday[];
};

/** Portrait only. Demo Mode never sends this person to a real account. */
export function demoFace(img: number): string {
  return `https://i.pravatar.cc/400?img=${img}`;
}

export type DemoPost = {
  id: string;
  userId: string;
  type: 'warning' | 'positive';
  contentType: 'text' | 'image' | 'video';
  content: string;
  title?: string;
  tags?: string[];
  likes: number;
  shares: number;
  views: number;
  likedByMe: boolean;
  comments: Array<{ id: string; userId: string; userName: string; content: string; createdAt: string }>;
  createdAt: string;
  user: { id: string; name: string; username: string; profilePicture: string | null };
};

export type DemoMessage = {
  id: string;
  fromUserId: string;
  toUserId: string;
  content: string;
  createdAt: string;
  read: boolean;
};

export type DemoBuzz = {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: 'pending' | 'accepted' | 'rejected' | 'talk_later';
  createdAt: string;
  fromUserName?: string;
  fromUsername?: string;
  location?: { lat: number; lon: number; venue?: string; venueType?: string };
};

export type DemoEvent = {
  id: string;
  creatorUserId: string;
  type: string;
  title: string;
  description?: string;
  city: string;
  country: string;
  startDate: string;
  startTime: string;
  endTime: string;
  createdAt: string;
  ended: boolean;
  creator: { id: string; name: string; username: string; profilePicture: string | null };
};

export type DemoNotification = {
  id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
};

export type DemoAccount = DemoPerson & {
  profileSetupComplete: boolean;
  photoVerifiedAt: string | null;
  aiGuideId: string;
  dateLookingFor: string[];
  bio: string;
};

export type DemoState = {
  me: DemoAccount;
  accounts: DemoAccount[];
  people: DemoPerson[];
  posts: DemoPost[];
  savedIds: string[];
  messages: DemoMessage[];
  chatIntents: Record<string, 'serious' | 'casual' | 'friends'>;
  buzzes: DemoBuzz[];
  events: DemoEvent[];
  notifications: DemoNotification[];
  favoriteUserIds: string[];
  settings: Record<string, unknown>;
  relationship: null | {
    id: string;
    status: 'pending' | 'active' | 'ended';
    partnerUserId: string;
    partnerName: string;
    partnerProfilePicture: string | null;
    userConfirmedDating: boolean;
    partnerConfirmedDating: boolean;
  };
  battleTries: number;
  battlePick: number;
  activeBattle: Record<string, unknown> | null;
  checkout: { sessionId: string; confirmed: boolean; confirmation: string } | null;
  datePrefs: {
    maxAgeGap: number;
    lifeStages: LifeStage[];
    freeDay: Weekday;
    lookingFor: string[];
  };
  dateMatches: DemoDateMatch[];
  dateWalletEur: number;
  scoutDeals: DemoScoutDeal[];
  blockedUserIds: string[];
  mutedUserIds: string[];
  unmatchedUserIds: string[];
  safetyReports: Array<{
    id: string;
    reportedUserId: string;
    category: string;
    contentKind: string | null;
    contentId: string | null;
    createdAt: string;
    status: 'pending';
  }>;
  ui: { empty: boolean; failNext: boolean };
};

export type DemoScoutDeal = {
  id: string;
  mode: 'talk' | 'building';
  status: 'talking' | 'awaiting_contract' | 'speed_date' | 'active' | 'ended';
  partnerId: string;
  iSigned: boolean;
  theySigned: boolean;
  joined: boolean;
  confirmed: boolean;
  notice: string;
};

export type DemoDateMatch = {
  id: string;
  userId1: string;
  userId2: string;
  lookingFor: string[];
  status: string;
  interest1: number;
  interest2: number;
  user1Accepted: boolean;
  user2Accepted: boolean;
  user1FreeSlots: string[];
  user2FreeSlots: string[];
  agreedSlot: string | null;
  ideaId: string | null;
  ideaTitle: string | null;
  ideaDetail: string | null;
  ideaCategory: 'hobby' | 'good_deed' | 'date' | null;
  scheduledAt: string | null;
  chatUnlocked: boolean;
  identityRevealed: boolean;
  cancelledBy: string | null;
  cancelReason: string | null;
  cancelProofUrl: string | null;
  cancelProofStatus: 'none' | 'pending' | 'accepted' | 'rejected';
  finePaidTo: string | null;
  fineEur: number;
  ageGap: number;
  sharedDay: Weekday;
  lifeStage: LifeStage;
  meetingCity: string | null;
  sameCity: boolean;
  week: number;
  introPhase: 'none' | 'live' | 'done';
  partnerJoined: boolean;
  userReady: boolean;
  partnerReady: boolean;
  foundTheOne: boolean;
  createdAt: string;
  updatedAt: string;
};

const now = () => new Date().toISOString();

function person(
  id: string,
  name: string,
  username: string,
  gender: 'female' | 'male',
  age: number,
  city: string,
  profession: string,
  bio: string,
  online: boolean,
  lifeStage: LifeStage,
  freeDays: Weekday[],
  face: number
): DemoPerson {
  return {
    id,
    name,
    username,
    email: `${username}@demo.local`,
    city,
    country: 'Portugal',
    age,
    gender,
    bio,
    profession,
    isOnline: online,
    profilePicture: demoFace(face),
    lifeStage,
    freeDays,
  };
}

export function createDemoState(): DemoState {
  const me: DemoAccount = {
    ...person('demo-me', 'Alex Rivera', 'alex', 'male', 29, 'Lisbon', 'Product designer', 'Weeknight dinners, Saturday markets, and a walk if the weather holds.', true, 'stable', ['saturday'], 12),
    profileSetupComplete: true,
    photoVerifiedAt: now(),
    aiGuideId: 'amara',
    dateLookingFor: ['relationship', 'dating'],
  };
  const maya = person('demo-maya', 'Maya Chen', 'maya', 'female', 28, 'Lisbon', 'Architect', 'I sketch buildings and bake more bread than I can eat.', true, 'stable', ['saturday', 'sunday'], 47);
  const luca = person('demo-luca', 'Luca Ferreira', 'luca', 'male', 31, 'Lisbon', 'Chef', 'If the table is full, the night was a success.', true, 'stable', ['friday', 'saturday'], 15);
  const sofia = person('demo-sofia', 'Sofia Alves', 'sofia', 'female', 27, 'Porto', 'Photographer', 'Golden hour or nothing. I will walk for the shot.', false, 'building', ['sunday'], 9);
  const noah = person('demo-noah', 'Noah Berg', 'noah', 'male', 30, 'Lisbon', 'Teacher', 'Board games, bad puns, and a reliable coffee order.', true, 'building', ['tuesday', 'saturday'], 33);
  const priya = person('demo-priya', 'Priya Shah', 'priya', 'female', 32, 'Lisbon', 'Nurse', 'Night shifts, morning swims, and friends who text back.', false, 'stable', ['wednesday'], 25);
  const ines = person('demo-ines', 'Inês Costa', 'ines', 'female', 24, 'Lisbon', 'Barista', 'Still building the first real apartment. Thursdays are mine.', true, 'building', ['thursday', 'friday'], 20);
  const helena = person('demo-helena', 'Helena Duarte', 'helena', 'female', 38, 'Lisbon', 'Gallery owner', 'The studio is paid for. Saturdays are for a long lunch.', true, 'established', ['saturday'], 44);
  const rita = person('demo-rita', 'Rita Nunes', 'rita', 'female', 31, 'Lisbon', 'Physiotherapist', 'Clinic until six, then the river if the light is good.', true, 'stable', ['wednesday', 'saturday'], 32);
  const miguel = person('demo-miguel', 'Miguel Santos', 'miguel', 'male', 42, 'Lisbon', 'Architect', 'The practice is steady. I keep Saturdays clear.', false, 'established', ['saturday'], 52);
  const people = [maya, luca, sofia, noah, priya, ines, helena, rita, miguel];

  const asUser = (p: DemoPerson) => ({ id: p.id, name: p.name, username: p.username, profilePicture: p.profilePicture });

  const posts: DemoPost[] = [
    {
      id: 'post-photo',
      userId: maya.id,
      type: 'positive',
      contentType: 'image',
      title: 'Peonies on Rua da Rosa',
      content: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=900&q=70',
      tags: ['photo', 'lisbon'],
      likes: 18,
      shares: 2,
      views: 120,
      likedByMe: false,
      comments: [{ id: 'c-photo', userId: luca.id, userName: luca.name, content: 'Save me a stem.', createdAt: now() }],
      createdAt: now(),
      user: asUser(maya),
    },
    {
      id: 'post-video',
      userId: sofia.id,
      type: 'positive',
      contentType: 'video',
      title: 'Golden hour by the river',
      content: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
      tags: ['video'],
      likes: 9,
      shares: 1,
      views: 60,
      likedByMe: false,
      comments: [{ id: 'c-video', userId: maya.id, userName: maya.name, content: 'The light at the end is the shot.', createdAt: now() }],
      createdAt: now(),
      user: asUser(sofia),
    },
    {
      id: 'post-1',
      userId: maya.id,
      type: 'positive',
      contentType: 'text',
      title: 'Sunday market',
      content: 'The flower stall on Rua da Rosa still has peonies. I bought too many. Who is walking that way?',
      tags: ['lisbon', 'plans'],
      likes: 12,
      shares: 1,
      views: 80,
      likedByMe: false,
      comments: [{ id: 'c1', userId: luca.id, userName: luca.name, content: 'Save me a stem.', createdAt: now() }],
      createdAt: now(),
      user: asUser(maya),
    },
    {
      id: 'post-2',
      userId: luca.id,
      type: 'positive',
      contentType: 'text',
      title: 'Late table',
      content: 'Kitchen closes at 11, but the corner table is free after 9. Come hungry.',
      tags: ['food'],
      likes: 7,
      shares: 0,
      views: 40,
      likedByMe: true,
      comments: [],
      createdAt: now(),
      user: asUser(luca),
    },
    {
      id: 'post-3',
      userId: me.id,
      type: 'positive',
      contentType: 'text',
      title: 'First note',
      content: 'New in the demo city. Looking for a gallery and a place that does a proper pastel de nata.',
      tags: ['hello'],
      likes: 3,
      shares: 0,
      views: 18,
      likedByMe: false,
      comments: [],
      createdAt: now(),
      user: asUser(me),
    },
  ];

  return {
    me,
    accounts: [me],
    people,
    posts,
    savedIds: ['post-2'],
    messages: [
      {
        id: 'msg-1',
        fromUserId: maya.id,
        toUserId: me.id,
        content: 'The market is better before ten. I can save you a seat at the café next door.',
        createdAt: new Date(Date.now() - 50 * 60000).toISOString(),
        read: true,
      },
      {
        id: 'msg-2',
        fromUserId: me.id,
        toUserId: maya.id,
        content: 'Ten works. I will be the one looking lost with a coffee.',
        createdAt: new Date(Date.now() - 40 * 60000).toISOString(),
        read: true,
      },
      {
        id: 'msg-3',
        fromUserId: maya.id,
        toUserId: me.id,
        content: 'Look for the blue awning. I already ordered you a pastel de nata.',
        createdAt: new Date(Date.now() - 12 * 60000).toISOString(),
        read: false,
      },
      {
        id: 'msg-4',
        fromUserId: luca.id,
        toUserId: me.id,
        content: 'Table for two at eight if you are still hungry. Nothing fancy.',
        createdAt: new Date(Date.now() - 3 * 3600000).toISOString(),
        read: false,
      },
      {
        id: 'msg-5',
        fromUserId: noah.id,
        toUserId: me.id,
        content: 'Board game night is Thursday. You can come even if you only know the rules halfway.',
        createdAt: new Date(Date.now() - 26 * 3600000).toISOString(),
        read: true,
      },
    ],
    chatIntents: {
      [maya.id]: 'serious',
      [luca.id]: 'casual',
      [noah.id]: 'friends',
    },
    buzzes: [
      {
        id: 'buzz-1',
        fromUserId: luca.id,
        toUserId: me.id,
        status: 'pending',
        createdAt: now(),
        fromUserName: luca.name,
        fromUsername: luca.username,
        location: { lat: 38.72, lon: -9.14, venue: 'A Taberna', venueType: 'restaurant' },
      },
    ],
    events: [
      {
        id: 'event-1',
        creatorUserId: noah.id,
        type: 'drinks',
        title: 'Rooftop after work',
        description: 'One round, then we decide if the view is worth a second.',
        city: 'Lisbon',
        country: 'Portugal',
        startDate: '2026-12-12',
        startTime: '19:00',
        endTime: '22:00',
        createdAt: now(),
        ended: false,
        creator: { id: noah.id, name: noah.name, username: noah.username, profilePicture: noah.profilePicture },
      },
      {
        id: 'event-2',
        creatorUserId: sofia.id,
        type: 'picnic',
        title: 'River picnic',
        description: 'Blanket, fruit, and no speakers. Bring something you baked or bought.',
        city: 'Lisbon',
        country: 'Portugal',
        startDate: '2026-12-14',
        startTime: '13:00',
        endTime: '16:00',
        createdAt: now(),
        ended: false,
        creator: { id: sofia.id, name: sofia.name, username: sofia.username, profilePicture: sofia.profilePicture },
      },
    ],
    notifications: [
      { id: 'note-1', title: 'Maya sent a message', body: 'The market is better before ten.', read: false, createdAt: now() },
      { id: 'note-2', title: 'Luca buzzed you', body: 'He is at A Taberna and wants to say hello.', read: false, createdAt: now() },
      { id: 'note-3', title: 'Class tonight', body: 'Today’s lesson is about sending one clear invite.', read: true, createdAt: now() },
    ],
    favoriteUserIds: [maya.id],
    settings: {
      userId: me.id,
      notifications: {
        push: true,
        email: false,
        messages: true,
        matches: true,
        likes: true,
        interestAlerts: true,
        interestVibrate: false,
        sound: true,
        quietHours: { enabled: false, start: '22:00', end: '08:00' },
      },
      privacy: {
        showProfilePicture: true,
        showLocation: true,
        locationAccuracy: 'city',
        showOnlineStatus: true,
        readReceipts: true,
        profileVisibility: 'public',
        realTimeLocation: false,
      },
      filters: { minAge: 25, maxAge: 38, genders: [], maxDistance: 25, verifiedOnly: false, activeOnly: true },
      accessibility: { theme: 'dark', fontSize: 'medium', screenReader: false, highContrast: false },
      localization: { language: 'en', dateFormat: 'DD/MM/YYYY', timeFormat: '24h' },
      video: { autoPlay: false, muteByDefault: true, quality: 'medium' },
      matching: { dailyMatchLimit: 20, swipeReset: 'daily' },
      findFriends: { enabled: true, activities: ['markets', 'walks'] },
    },
    relationship: null,
    battleTries: 3,
    battlePick: 0,
    activeBattle: null,
    checkout: null,
    datePrefs: {
      maxAgeGap: 4,
      lifeStages: ['stable'],
      freeDay: 'saturday',
      lookingFor: ['serious_relationship'],
    },
    dateMatches: [],
    dateWalletEur: 0,
    scoutDeals: [],
    blockedUserIds: [],
    mutedUserIds: [],
    unmatchedUserIds: [],
    safetyReports: [],
    ui: { empty: false, failNext: false },
  };
}
