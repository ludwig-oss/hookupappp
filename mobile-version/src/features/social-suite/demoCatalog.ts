import type { ActivityIdea, RadarPublicProfile } from './types';

export interface DemoProfile {
  id: string;
  name: string;
  gender: 'male' | 'female';
  heightCm: number;
  hairColor: string;
  bodyType: string;
  lookingForGender: 'male' | 'female' | 'anyone';
  bio: string;
}

export const DEMO_PROFILES: DemoProfile[] = [
  {
    id: 'demo-maya',
    name: 'Maya Chen',
    gender: 'female',
    heightCm: 165,
    hairColor: 'black',
    bodyType: 'athletic',
    lookingForGender: 'male',
    bio: 'Runner, thrift finds, and quiet coffee walks.',
  },
  {
    id: 'demo-sofia',
    name: 'Sofia Alvarez',
    gender: 'female',
    heightCm: 172,
    hairColor: 'brown',
    bodyType: 'curvy',
    lookingForGender: 'anyone',
    bio: 'Museum hours, farmers markets, and live music.',
  },
  {
    id: 'demo-jonas',
    name: 'Jonas Weber',
    gender: 'male',
    heightCm: 183,
    hairColor: 'blonde',
    bodyType: 'muscular',
    lookingForGender: 'female',
    bio: 'Climbing gym, cheap eats, and weekend parks.',
  },
  {
    id: 'demo-amir',
    name: 'Amir Hassan',
    gender: 'male',
    heightCm: 178,
    hairColor: 'black',
    bodyType: 'average',
    lookingForGender: 'female',
    bio: 'Photo walks, board games, and family picnics.',
  },
];

export const DEMO_ACTIVITIES: ActivityIdea[] = [
  { id: 'park-walk', title: 'Golden-hour park loop', category: 'first-dates', budget: 'free', costLabel: 'Free', summary: 'Meet at a public park entrance and walk one easy loop.', savingsTip: 'Skip the cafe bill and keep the first hangout public.', placeType: 'park' },
  { id: 'library-browse', title: 'Library browse and swap recs', category: 'first-dates', budget: 'free', costLabel: 'Free', summary: 'Each pick one book, then share why.', savingsTip: 'Libraries are free and easy to leave.', placeType: 'library' },
  { id: 'farmers-market', title: 'Farmers market tasting stroll', category: 'first-dates', budget: 'under-15', costLabel: 'Under €15/$15', summary: 'Share one pastry and walk the stalls.', savingsTip: 'Split one snack instead of brunch.', placeType: 'market' },
  { id: 'thrift-challenge', title: 'Thrift-store color challenge', category: 'couples', budget: 'under-15', costLabel: 'Under €15/$15', summary: 'Find a $5 accessory in a chosen color.', savingsTip: 'Hard $5 cap keeps it playful.', placeType: 'thrift' },
  { id: 'home-picnic', title: 'DIY picnic from pantry staples', category: 'couples', budget: 'budget', costLabel: 'Budget-Friendly', summary: 'Pack fruit and leftovers for a park sunset.', savingsTip: 'Use what you already have.', placeType: 'park' },
  { id: 'photo-walk', title: 'Neighborhood photo walk', category: 'friends', budget: 'free', costLabel: 'Free', summary: 'Pick a color theme and take phone photos.', savingsTip: 'No tickets needed.', placeType: 'street' },
  { id: 'board-game-night', title: 'Board-game cafe swap night', category: 'friends', budget: 'under-15', costLabel: 'Under €15/$15', summary: 'Bring a game from home and split one snack.', savingsTip: 'Skip table fees if a park table works.', placeType: 'cafe' },
  { id: 'family-park-day', title: 'Family park field day', category: 'family', budget: 'free', costLabel: 'Free', summary: 'Pack a ball, chalk, and water.', savingsTip: 'Public parks beat ticketed play centers.', placeType: 'park' },
  { id: 'library-story', title: 'Library story hour plus picnic', category: 'family', budget: 'budget', costLabel: 'Budget-Friendly', summary: 'Catch a free story hour, then eat packed snacks.', savingsTip: 'Pack food instead of cafe kids meals.', placeType: 'library' },
];

export const EMPTY_DEMO_RADAR: RadarPublicProfile = {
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
};

export function demoCoachReply(message: string, radarNearby: boolean): string {
  const text = message.toLowerCase();
  if (radarNearby || text.includes('icebreaker') || text.includes('nearby')) {
    return 'Keep it public and light: smile, mention you may have matched nearby, and ask one easy question like what brought them here. Give them a clear out.';
  }
  if (text.includes('text') || text.includes('decode') || text.includes('reply')) {
    return 'Look at effort, not just emoji. If they asked a question, reply once with warmth and one clear next step, then give them space.';
  }
  if (text.includes('makeover') || text.includes('shopping') || text.includes('outfit') || text.includes('glow')) {
    return 'Keep the glow-up kind and optional. Pick one budget outfit refresh, one grooming tweak, and one public shopping stop you can do together.';
  }
  if (text.includes('family') || text.includes('kid')) {
    return 'Use a calm moment and “I” statements: what you hope for, what timing feels realistic, and what support you would need.';
  }
  return 'Demo coach: tell me if this is a text to decode, a nearby icebreaker, a glow-up date, or a relationship question, and I will give you one next line.';
}
