export type ActivityAudience = 'friend' | 'couple' | 'both';
export type ActivityCategory = 'friend' | 'couple' | 'game' | 'prompt';
export type ActivityStatus = 'pending' | 'approved' | 'rejected' | 'archived';
export type GameKind =
  | 'two_truths'
  | 'would_you_rather'
  | 'vibe_check'
  | 'wingman'
  | 'twenty_questions'
  | 'compatibility'
  | 'date_night'
  | 'gratitude'
  | 'doodle'
  | 'prompt';

export interface SharedActivitySeed {
  id: string;
  title: string;
  description: string;
  audience: ActivityAudience;
  category: ActivityCategory;
  gameKind: GameKind;
  monthBatch: string;
  status: ActivityStatus;
  source: 'catalog' | 'community';
  payload: Record<string, unknown>;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let t = seed;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, list: T[]): T {
  return list[Math.floor(rng() * list.length) % list.length];
}

const WYR_FRIEND: Array<[string, string]> = [
  ['Be the hype friend at a party', 'Be the calm friend who plans the exit'],
  ['Wingman with honest notes', 'Wingman with chaotic confidence'],
  ['Coffee catch-up', 'Late-night voice notes'],
  ['Rate a prompt together', 'Rewrite the prompt together'],
  ['Share a meme that is you', 'Share a photo of your current view'],
  ['Plan a group hangout', 'Plan a two-person walk'],
  ['Give a pep talk', 'Give a reality check'],
  ['Double-text a crush for them', 'Help them write the first message'],
  ['Stay in and cook', 'Go somewhere new nearby'],
  ['Talk about red flags', 'Talk about green flags'],
];

const WYR_COUPLE: Array<[string, string]> = [
  ['Sunrise walk date', 'Midnight dessert date'],
  ['Cook together at home', 'Picnic in the park'],
  ['Love letter', 'Voice note compliment'],
  ['Plan next month', 'Stay fully in tonight'],
  ['Museum afternoon', 'Dance in the kitchen'],
  ['Deep questions', 'Playful dares'],
  ['Watch a film', 'Make a playlist together'],
  ['Try a new recipe', 'Order the usual comfort food'],
  ['Stargaze', 'People-watch downtown'],
  ['Write future vows of kindness', 'Share a childhood story'],
];

const QUESTIONS_COUPLE = [
  'What made you feel cared for this week?',
  'When do you feel most like yourself with me?',
  'What is a small ritual you want us to keep?',
  'What does a perfect slow morning look like for you?',
  'Where do you want us to travel first, and why?',
  'What is something you are proud of that I might not know?',
  'How do you like to be comforted after a hard day?',
  'What song feels like us right now?',
  'What boundary helps you feel safe?',
  'What is a dream you have not said out loud yet?',
  'When did you first feel curious about me?',
  'What does loyalty look like in daily life?',
  'How can I make ordinary Tuesdays feel special?',
  'What family tradition would you keep or rewrite?',
  'What does home mean to you?',
];

const COMPAT_QUESTIONS = [
  { q: 'Ideal Friday night?', options: ['Quiet night in', 'Out with friends', 'A planned date', 'Spontaneous adventure'] },
  { q: 'Conflict style?', options: ['Talk immediately', 'Cool off first', 'Write it down', 'Use humor then talk'] },
  { q: 'Love language lean?', options: ['Words', 'Time', 'Touch', 'Acts of care'] },
  { q: 'Money vibe?', options: ['Save first', 'Split experiences', 'Treat each other', 'Track together'] },
  { q: 'Social battery?', options: ['Home recharge', 'Small circle', 'Big plans', 'Depends on the week'] },
  { q: 'Texting pace?', options: ['All day check-ins', 'A few meaningful notes', 'Voice notes', 'Save it for in person'] },
  { q: 'Travel style?', options: ['Plan every stop', 'Loose itinerary', 'Stay local', 'One big trip a year'] },
  { q: 'Morning person?', options: ['Sunrise', 'Late start', 'Depends', 'Night owl forever'] },
];

const DATE_IDEAS = [
  'Cook one recipe neither of you has tried, cameras optional.',
  'Build a two-song playlist and explain why each song is you.',
  'Take a 20-minute neighborhood walk and swap one childhood story.',
  'Plan a future day trip with a budget, a snack, and a photo spot.',
  'Watch the same sunset from wherever you are and send one photo.',
  'Write three questions you actually want answered, then ask them live.',
  'Make dessert, even if it is just fruit and chocolate.',
  'Recreate your first conversation as if you just matched.',
];

const WINGMAN_PROMPTS = [
  'Two truths and a coffee order: I get way too excited about…',
  'The way to win me over is…',
  'A green flag I always notice is…',
  'My most controversial food opinion is…',
  'I geek out about…',
  'Together we could…',
  'The last thing that made me laugh until I cried…',
  'I am looking for someone who…',
];

const VIBE_PROMPTS = [
  'Share the color of your day in one photo or emoji.',
  'Show a corner of your space that feels like you.',
  'Capture something that made you smile in the last hour.',
  'Send a sky, a snack, or a street — whatever is honest.',
  'Show your current soundtrack: headphones, speaker, or silence.',
];

const GRATITUDE_PROMPTS = [
  'Name one specific thing they did that made today lighter.',
  'Compliment a quality, then give the moment you noticed it.',
  'Thank them for a way they show up when nobody is watching.',
  'Tell them what you are looking forward to with them.',
  'Share a small win and invite them into it.',
];

const DOODLE_PROMPTS = [
  'Draw your mood as a weather icon.',
  'Doodle the snack you would share on a first hang.',
  'Sketch a tiny map of a dream date.',
  'Draw each other as constellations.',
  'Make a two-shape logo for your streak.',
];

const FRIEND_PROMPTS = [
  'Send a 10-second pep talk for their week.',
  'Share one profile prompt you would actually answer.',
  'Name a friend-date idea under $15.',
  'Swap the last song that got you through a day.',
  'Give one honest style or conversation tip, kindly.',
];

const MONTH_ADJECTIVES = ['Golden', 'Velvet', 'Neon', 'Quiet', 'Bold', 'Soft', 'Lucky', 'Bright', 'Warm', 'Midnight', 'Honey', 'Electric'];
const MONTH_NOUNS = ['Hour', 'Signal', 'Ritual', 'Spark', 'Check-in', 'Dare', 'Note', 'Loop', 'Glow', 'Pulse'];

export function currentMonthBatch(d = new Date()): string {
  return d.toISOString().slice(0, 7);
}

export function nextMonthBatch(d = new Date()): string {
  const next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  return next.toISOString().slice(0, 7);
}

function featuredCatalog(month: string): SharedActivitySeed[] {
  const rows: SharedActivitySeed[] = [
    {
      id: `${month}-two-truths`,
      title: 'Two Truths and a Lie',
      description: 'Share three statements. Your partner or friend guesses the lie.',
      audience: 'both',
      category: 'game',
      gameKind: 'two_truths',
      monthBatch: month,
      status: 'approved',
      source: 'catalog',
      payload: {},
    },
    {
      id: `${month}-wyr-friend`,
      title: 'Would You Rather: Friend Edition',
      description: 'Pick a side, then see if your friend matches your chaos.',
      audience: 'friend',
      category: 'game',
      gameKind: 'would_you_rather',
      monthBatch: month,
      status: 'approved',
      source: 'catalog',
      payload: { optionA: WYR_FRIEND[0][0], optionB: WYR_FRIEND[0][1] },
    },
    {
      id: `${month}-wyr-couple`,
      title: 'Would You Rather: Date Night',
      description: 'Choose the date energy you want, then compare answers.',
      audience: 'couple',
      category: 'game',
      gameKind: 'would_you_rather',
      monthBatch: month,
      status: 'approved',
      source: 'catalog',
      payload: { optionA: WYR_COUPLE[0][0], optionB: WYR_COUPLE[0][1] },
    },
    {
      id: `${month}-vibe-check`,
      title: 'Vibe Check Photo Share',
      description: 'Drop a photo or emoji that matches your day. No filters required.',
      audience: 'friend',
      category: 'friend',
      gameKind: 'vibe_check',
      monthBatch: month,
      status: 'approved',
      source: 'catalog',
      payload: { prompt: VIBE_PROMPTS[0] },
    },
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
      payload: { prompt: WINGMAN_PROMPTS[0] },
    },
    {
      id: `${month}-twenty-q`,
      title: '20 Questions: Deep Dive',
      description: 'Answer five closer questions. See where you overlap.',
      audience: 'couple',
      category: 'couple',
      gameKind: 'twenty_questions',
      monthBatch: month,
      status: 'approved',
      source: 'catalog',
      payload: { questions: QUESTIONS_COUPLE.slice(0, 5) },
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
      payload: { questions: COMPAT_QUESTIONS.slice(0, 5) },
    },
    {
      id: `${month}-date-night`,
      title: 'Plan a Virtual Date Night',
      description: 'Pick a shared plan you can actually do tonight.',
      audience: 'couple',
      category: 'couple',
      gameKind: 'date_night',
      monthBatch: month,
      status: 'approved',
      source: 'catalog',
      payload: { ideas: DATE_IDEAS.slice(0, 5) },
    },
    {
      id: `${month}-gratitude`,
      title: 'Daily Gratitude Swap',
      description: 'Trade one specific compliment or thank-you.',
      audience: 'couple',
      category: 'couple',
      gameKind: 'gratitude',
      monthBatch: month,
      status: 'approved',
      source: 'catalog',
      payload: { prompt: GRATITUDE_PROMPTS[0] },
    },
    {
      id: `${month}-doodle`,
      title: 'Sync Doodle',
      description: 'Draw the prompt, then reveal both doodles at once.',
      audience: 'both',
      category: 'game',
      gameKind: 'doodle',
      monthBatch: month,
      status: 'approved',
      source: 'catalog',
      payload: { prompt: DOODLE_PROMPTS[0] },
    },
  ];
  return rows;
}

export function buildMonthCatalog(month: string, targetCount = 120): SharedActivitySeed[] {
  const rng = mulberry32(hashSeed(`streaks:${month}`));
  const out = featuredCatalog(month);
  const used = new Set(out.map((row) => row.id));

  const push = (row: SharedActivitySeed) => {
    if (used.has(row.id) || out.length >= targetCount) return;
    used.add(row.id);
    out.push(row);
  };

  for (let i = 0; i < 24; i += 1) {
    const pair = WYR_FRIEND[i % WYR_FRIEND.length];
    const alt = WYR_FRIEND[(i + 3) % WYR_FRIEND.length];
    push({
      id: `${month}-wyr-f-${i}`,
      title: `${pick(rng, MONTH_ADJECTIVES)} Would You Rather`,
      description: 'A friend poll. Pick fast, then compare.',
      audience: 'friend',
      category: 'game',
      gameKind: 'would_you_rather',
      monthBatch: month,
      status: 'approved',
      source: 'catalog',
      payload: { optionA: i % 2 === 0 ? pair[0] : alt[0], optionB: i % 2 === 0 ? pair[1] : alt[1] },
    });
  }

  for (let i = 0; i < 18; i += 1) {
    const pair = WYR_COUPLE[i % WYR_COUPLE.length];
    push({
      id: `${month}-wyr-c-${i}`,
      title: `${pick(rng, MONTH_NOUNS)} Couple Poll`,
      description: 'A romantic would-you-rather for today’s streak.',
      audience: 'couple',
      category: 'game',
      gameKind: 'would_you_rather',
      monthBatch: month,
      status: 'approved',
      source: 'catalog',
      payload: { optionA: pair[0], optionB: pair[1] },
    });
  }

  for (let i = 0; i < 12; i += 1) {
    push({
      id: `${month}-vibe-${i}`,
      title: `Vibe Check: ${pick(rng, MONTH_ADJECTIVES)}`,
      description: VIBE_PROMPTS[i % VIBE_PROMPTS.length],
      audience: 'friend',
      category: 'friend',
      gameKind: 'vibe_check',
      monthBatch: month,
      status: 'approved',
      source: 'catalog',
      payload: { prompt: VIBE_PROMPTS[i % VIBE_PROMPTS.length] },
    });
  }

  for (let i = 0; i < 12; i += 1) {
    push({
      id: `${month}-wing-${i}`,
      title: `Wingman Prompt ${i + 1}`,
      description: 'Rate the prompt 1–5 and suggest a sharper rewrite.',
      audience: 'friend',
      category: 'friend',
      gameKind: 'wingman',
      monthBatch: month,
      status: 'approved',
      source: 'catalog',
      payload: { prompt: WINGMAN_PROMPTS[i % WINGMAN_PROMPTS.length] },
    });
  }

  for (let i = 0; i < 12; i += 1) {
    const start = i % (QUESTIONS_COUPLE.length - 4);
    push({
      id: `${month}-deep-${i}`,
      title: `Deep Dive ${i + 1}`,
      description: 'Five closer questions for a couple streak.',
      audience: 'couple',
      category: 'couple',
      gameKind: 'twenty_questions',
      monthBatch: month,
      status: 'approved',
      source: 'catalog',
      payload: { questions: QUESTIONS_COUPLE.slice(start, start + 5) },
    });
  }

  for (let i = 0; i < 10; i += 1) {
    const rotated = COMPAT_QUESTIONS.slice(i % 3).concat(COMPAT_QUESTIONS).slice(0, 5);
    push({
      id: `${month}-compat-${i}`,
      title: `Compatibility Round ${i + 1}`,
      description: 'Answer five picks. Matching answers raise the score.',
      audience: 'couple',
      category: 'game',
      gameKind: 'compatibility',
      monthBatch: month,
      status: 'approved',
      source: 'catalog',
      payload: { questions: rotated },
    });
  }

  for (let i = 0; i < 10; i += 1) {
    push({
      id: `${month}-date-${i}`,
      title: `Virtual Date Plan ${i + 1}`,
      description: 'Choose a plan you can both do from wherever you are.',
      audience: 'couple',
      category: 'couple',
      gameKind: 'date_night',
      monthBatch: month,
      status: 'approved',
      source: 'catalog',
      payload: { ideas: DATE_IDEAS.slice(i % 3).concat(DATE_IDEAS).slice(0, 5) },
    });
  }

  for (let i = 0; i < 8; i += 1) {
    push({
      id: `${month}-thanks-${i}`,
      title: `Gratitude Swap ${i + 1}`,
      description: GRATITUDE_PROMPTS[i % GRATITUDE_PROMPTS.length],
      audience: 'couple',
      category: 'prompt',
      gameKind: 'gratitude',
      monthBatch: month,
      status: 'approved',
      source: 'catalog',
      payload: { prompt: GRATITUDE_PROMPTS[i % GRATITUDE_PROMPTS.length] },
    });
  }

  for (let i = 0; i < 8; i += 1) {
    push({
      id: `${month}-doodle-${i}`,
      title: `Doodle: ${pick(rng, MONTH_NOUNS)}`,
      description: DOODLE_PROMPTS[i % DOODLE_PROMPTS.length],
      audience: 'both',
      category: 'game',
      gameKind: 'doodle',
      monthBatch: month,
      status: 'approved',
      source: 'catalog',
      payload: { prompt: DOODLE_PROMPTS[i % DOODLE_PROMPTS.length] },
    });
  }

  for (let i = 0; i < 8; i += 1) {
    push({
      id: `${month}-truths-${i}`,
      title: `Two Truths Remix ${i + 1}`,
      description: 'Same game, new day. Keep the streak honest.',
      audience: 'both',
      category: 'game',
      gameKind: 'two_truths',
      monthBatch: month,
      status: 'approved',
      source: 'catalog',
      payload: { theme: pick(rng, ['travel', 'food', 'dating fails', 'hidden talents', 'childhood']) },
    });
  }

  let n = 0;
  while (out.length < targetCount) {
    const friend = n % 2 === 0;
    push({
      id: `${month}-prompt-${n}`,
      title: `${pick(rng, MONTH_ADJECTIVES)} ${friend ? 'Friend' : 'Couple'} Prompt`,
      description: friend ? FRIEND_PROMPTS[n % FRIEND_PROMPTS.length] : GRATITUDE_PROMPTS[n % GRATITUDE_PROMPTS.length],
      audience: friend ? 'friend' : 'couple',
      category: 'prompt',
      gameKind: 'prompt',
      monthBatch: month,
      status: 'approved',
      source: 'catalog',
      payload: { prompt: friend ? FRIEND_PROMPTS[n % FRIEND_PROMPTS.length] : GRATITUDE_PROMPTS[n % GRATITUDE_PROMPTS.length] },
    });
    n += 1;
    if (n > 200) break;
  }

  return out;
}

export const PLAYABLE_GAME_KINDS: GameKind[] = [
  'two_truths',
  'would_you_rather',
  'vibe_check',
  'wingman',
  'twenty_questions',
  'compatibility',
  'date_night',
  'gratitude',
  'doodle',
  'prompt',
];
