/**
 * Appearance engine taxonomies: 4 skin types, 5 blemish classes,
 * structural/skin faults, and 50 safe non-toxic wellness habits.
 *
 * Habits are lifestyle and grooming — not medical diagnosis or treatment.
 * Visual "after" images are simulations of consistent practice, not guaranteed biology.
 */

import { AVANT_GARDE_HAIRSTYLES } from './avantGardeHairstyles.js';

export const SKIN_TYPES = ['oily', 'dry', 'combination', 'sensitive'] as const;
export type SkinType = (typeof SKIN_TYPES)[number];

export const BLEMISH_CLASSES = [
  'inflammatory-acne',
  'comedonal',
  'post-inflammatory-marks',
  'rosacea-redness',
  'periorbital-darkness',
] as const;
export type BlemishClass = (typeof BLEMISH_CLASSES)[number];

export const HABIT_PILLARS = ['debloat', 'mewing', 'skin', 'eye-brow'] as const;
export type HabitPillar = (typeof HABIT_PILLARS)[number];

export const FAULT_IDS = [
  'submental-fullness',
  'low-gonial-definition',
  'forward-head',
  'tzone-oil',
  'cheek-dryness',
  'barrier-reactivity',
  'inflammatory-acne',
  'comedonal',
  'post-inflammatory-marks',
  'rosacea-redness',
  'periorbital-darkness',
  'sparse-brow',
  'heavy-lid-frame',
  'dull-complexion',
] as const;
export type FaultId = (typeof FAULT_IDS)[number];

export interface WellnessHabit {
  id: string;
  step: number;
  pillar: HabitPillar;
  title: string;
  action: string;
  why: string;
  weekly: string;
  /** Faults this habit is scored against in the evaluation matrix. */
  targets: FaultId[];
}

export interface FaultDef {
  id: FaultId;
  label: string;
  family: 'structure' | 'skin' | 'frame';
  description: string;
}

export const FAULT_LIBRARY: FaultDef[] = [
  {
    id: 'submental-fullness',
    label: 'Soft under-chin',
    family: 'structure',
    description: 'Submental volume that reads as fluid or fat in three-quarter and profile.',
  },
  {
    id: 'low-gonial-definition',
    label: 'Soft jaw corner',
    family: 'structure',
    description: 'Gonial angle and mandibular edge look rounded rather than stacked.',
  },
  {
    id: 'forward-head',
    label: 'Head in front of the ribs',
    family: 'structure',
    description: 'Neck pokes; jaw looks weaker in profile even if bone is fine.',
  },
  {
    id: 'tzone-oil',
    label: 'T-zone shine',
    family: 'skin',
    description: 'Forehead and nose clip highlights; pores look larger on camera.',
  },
  {
    id: 'cheek-dryness',
    label: 'Dry cheeks',
    family: 'skin',
    description: 'Flake or tight look on the sides of the face.',
  },
  {
    id: 'barrier-reactivity',
    label: 'Reactive barrier',
    family: 'skin',
    description: 'Easy flush, sting, or uneven tone after products or heat.',
  },
  {
    id: 'inflammatory-acne',
    label: 'Inflamed blemishes',
    family: 'skin',
    description: 'Red, raised spots that catch light.',
  },
  {
    id: 'comedonal',
    label: 'Clogged texture',
    family: 'skin',
    description: 'Blackheads and closed bumps, especially on nose and chin.',
  },
  {
    id: 'post-inflammatory-marks',
    label: 'Leftover marks',
    family: 'skin',
    description: 'Flat brown or red stamps after spots heal.',
  },
  {
    id: 'rosacea-redness',
    label: 'Background redness',
    family: 'skin',
    description: 'Diffuse pink or heat on cheeks and nose.',
  },
  {
    id: 'periorbital-darkness',
    label: 'Under-eye shadow',
    family: 'skin',
    description: 'Hollow or pigment that reads as tired.',
  },
  {
    id: 'sparse-brow',
    label: 'Thin brow frame',
    family: 'frame',
    description: 'Brows do not hold the eye; face looks unfinished in photos.',
  },
  {
    id: 'heavy-lid-frame',
    label: 'Heavy lid / lash line',
    family: 'frame',
    description: 'Eyes disappear; no contrast at the lash line.',
  },
  {
    id: 'dull-complexion',
    label: 'Flat light on skin',
    family: 'skin',
    description: 'Low contrast, grey cast, no catchlight on cheeks.',
  },
];

/** 50-step library. Order is the default plan; analysis re-ranks by detected faults. */
export const WELLNESS_HABITS: WellnessHabit[] = [
  {
    id: 'h01',
    step: 1,
    pillar: 'debloat',
    title: 'Two litres of water, not all at once',
    action: 'Sip through the day. Front-load before 6pm if you swell at night.',
    why: 'Steady fluid beats a late dump that sits under the chin by morning.',
    weekly: 'daily',
    targets: ['submental-fullness', 'periorbital-darkness', 'dull-complexion'],
  },
  {
    id: 'h02',
    step: 2,
    pillar: 'debloat',
    title: 'Salt on the plate, not in the bag',
    action: 'Cook with salt; skip the extra packet and late salty snacks.',
    why: 'Overnight sodium shows first in the lids and jawline.',
    weekly: 'daily',
    targets: ['submental-fullness', 'periorbital-darkness'],
  },
  {
    id: 'h03',
    step: 3,
    pillar: 'debloat',
    title: 'Last meal 3 hours before bed',
    action: 'Finish dinner, then only herbal tea or water.',
    why: 'A full stomach plus flat sleep pools fluid in the face.',
    weekly: 'daily',
    targets: ['submental-fullness'],
  },
  {
    id: 'h04',
    step: 4,
    pillar: 'debloat',
    title: 'Alcohol curfew',
    action: 'None within 36 hours of photos or a first date if you puff easily.',
    why: 'Alcohol is a face pump. The photo does not lie the next noon.',
    weekly: 'as-needed',
    targets: ['submental-fullness', 'rosacea-redness', 'periorbital-darkness'],
  },
  {
    id: 'h05',
    step: 5,
    pillar: 'debloat',
    title: 'Walk 20 minutes after the biggest meal',
    action: 'Easy pace. No heroics.',
    why: 'Moves lymph and insulin without a gym identity.',
    weekly: 'daily',
    targets: ['submental-fullness', 'dull-complexion'],
  },
  {
    id: 'h06',
    step: 6,
    pillar: 'debloat',
    title: 'Sleep on a slight incline',
    action: 'One extra pillow or a wedge. Not a couch-neck.',
    why: 'Gravity helps overnight facial fluid leave.',
    weekly: 'daily',
    targets: ['submental-fullness', 'periorbital-darkness'],
  },
  {
    id: 'h07',
    step: 7,
    pillar: 'debloat',
    title: 'Morning gua sha, 4 minutes',
    action: 'Oil, light pressure, jaw to ear, then down the neck. Never scrape dry.',
    why: 'Temporary drain so the camera sees the bone you already have.',
    weekly: 'daily',
    targets: ['submental-fullness', 'low-gonial-definition', 'dull-complexion'],
  },
  {
    id: 'h08',
    step: 8,
    pillar: 'debloat',
    title: 'Cold splash, not ice burns',
    action: '30 seconds of cool water on the face after gua sha.',
    why: 'Calms flush without stressing the barrier.',
    weekly: 'daily',
    targets: ['rosacea-redness', 'submental-fullness'],
  },
  {
    id: 'h09',
    step: 9,
    pillar: 'debloat',
    title: 'Potassium at lunch',
    action: 'Banana, beans, potato, or spinach with the meal.',
    why: 'Balances the salt you actually need.',
    weekly: 'daily',
    targets: ['submental-fullness'],
  },
  {
    id: 'h10',
    step: 10,
    pillar: 'debloat',
    title: 'Chew, do not graze',
    action: 'Sit for meals. Stop the desk-snack drip.',
    why: 'Constant chewing inflames the masseter and keeps insulin up.',
    weekly: 'daily',
    targets: ['submental-fullness', 'inflammatory-acne'],
  },
  {
    id: 'h11',
    step: 11,
    pillar: 'debloat',
    title: 'Strength twice a week',
    action: 'Full-body, 40 minutes. Legs count for the face.',
    why: 'Lower body fat over months changes the submental read. Target a sustainable lean look, not a crash.',
    weekly: '2x',
    targets: ['submental-fullness', 'low-gonial-definition'],
  },
  {
    id: 'h12',
    step: 12,
    pillar: 'debloat',
    title: 'Protein at breakfast',
    action: 'Eggs, yogurt, or leftover meat before coffee on an empty stomach if you crash.',
    why: 'Steadier hunger, fewer late bloat meals.',
    weekly: 'daily',
    targets: ['submental-fullness', 'dull-complexion'],
  },
  {
    id: 'h13',
    step: 13,
    pillar: 'mewing',
    title: 'Tongue on the palate, lips closed',
    action: 'Rest the whole tongue up. Teeth lightly together. Breathe through the nose.',
    why: 'This is posture, not a 24/7 clench. Consistency over months can stack the midface in photos.',
    weekly: 'daily',
    targets: ['low-gonial-definition', 'forward-head'],
  },
  {
    id: 'h14',
    step: 14,
    pillar: 'mewing',
    title: 'Nasal breathing as default',
    action: 'Tape is optional and never while congested or asleep if you snore heavily — see a clinician for that.',
    why: 'Mouth breathing drops the tongue and lengthens the face in pictures.',
    weekly: 'daily',
    targets: ['forward-head', 'low-gonial-definition'],
  },
  {
    id: 'h15',
    step: 15,
    pillar: 'mewing',
    title: 'Swallow with the tongue, not the neck',
    action: 'Practice 10 slow swallows after brushing.',
    why: 'Trains the rest posture you forget at the laptop.',
    weekly: 'daily',
    targets: ['low-gonial-definition'],
  },
  {
    id: 'h16',
    step: 16,
    pillar: 'mewing',
    title: 'Chin slightly tucked, crown tall',
    action: 'Align ear over shoulder. Phone at eye height.',
    why: 'Forward head hides the jaw you already have.',
    weekly: 'daily',
    targets: ['forward-head', 'low-gonial-definition'],
  },
  {
    id: 'h17',
    step: 17,
    pillar: 'mewing',
    title: 'Wall angel, 8 breaths',
    action: 'Back and head to the wall. Ribs down. Arms slide.',
    why: 'Opens the chest so the neck can sit back.',
    weekly: 'daily',
    targets: ['forward-head'],
  },
  {
    id: 'h18',
    step: 18,
    pillar: 'mewing',
    title: 'No chin-on-palm at the desk',
    action: 'Both feet on the floor. Screen up.',
    why: 'Leaning on the jaw trains a crooked rest.',
    weekly: 'daily',
    targets: ['forward-head', 'low-gonial-definition'],
  },
  {
    id: 'h19',
    step: 19,
    pillar: 'mewing',
    title: 'Chew real food, not only mush',
    action: 'Include something that needs teeth at two meals.',
    why: 'Light use keeps the masseter from disappearing in profile.',
    weekly: 'daily',
    targets: ['low-gonial-definition'],
  },
  {
    id: 'h20',
    step: 20,
    pillar: 'mewing',
    title: 'Gum, 10 minutes, not hours',
    action: 'Sugar-free. Stop if the joint clicks or aches.',
    why: 'Short work, not TMJ punishment.',
    weekly: '4x',
    targets: ['low-gonial-definition'],
  },
  {
    id: 'h21',
    step: 21,
    pillar: 'mewing',
    title: 'Phone at eye line when you walk',
    action: 'If you must read, stop walking.',
    why: 'Text-neck is a profile problem first.',
    weekly: 'daily',
    targets: ['forward-head'],
  },
  {
    id: 'h22',
    step: 22,
    pillar: 'mewing',
    title: 'Night retainer or guard if you grind',
    action: 'Ask a dentist. Do not buy random hard plastic.',
    why: 'Grinding bulk in the wrong place and inflames the joint.',
    weekly: 'nightly if prescribed',
    targets: ['low-gonial-definition', 'barrier-reactivity'],
  },
  {
    id: 'h23',
    step: 23,
    pillar: 'mewing',
    title: 'Humming or easy vocal work, 2 minutes',
    action: 'Closed lips, feel the palate buzz.',
    why: 'Reminds the tongue where home is.',
    weekly: 'daily',
    targets: ['low-gonial-definition'],
  },
  {
    id: 'h24',
    step: 24,
    pillar: 'mewing',
    title: 'Photo check monthly, same light',
    action: 'Same three angles. No new filters.',
    why: 'You cannot feel a 6-month change. You can see it.',
    weekly: 'monthly',
    targets: ['low-gonial-definition', 'submental-fullness', 'forward-head'],
  },
  {
    id: 'h25',
    step: 25,
    pillar: 'skin',
    title: 'Gentle cleanse, night and AM if oily',
    action: 'Fingertips. No scrubby cloth. Rinse cool.',
    why: 'Stripping makes oil and redness worse.',
    weekly: 'daily',
    targets: ['tzone-oil', 'barrier-reactivity', 'inflammatory-acne', 'comedonal'],
  },
  {
    id: 'h26',
    step: 26,
    pillar: 'skin',
    title: 'One active, not five',
    action: 'Adapalene or azelaic or a mild acid — pick one. Patch test.',
    why: 'Cocktailing is how barriers die.',
    weekly: 'nightly',
    targets: ['inflammatory-acne', 'comedonal', 'post-inflammatory-marks'],
  },
  {
    id: 'h27',
    step: 27,
    pillar: 'skin',
    title: 'Moisturize even if you shine',
    action: 'Gel-cream on T-zone, richer on cheeks if they pull.',
    why: 'Dehydrated oil still looks greasy on camera.',
    weekly: 'daily',
    targets: ['tzone-oil', 'cheek-dryness'],
  },
  {
    id: 'h28',
    step: 28,
    pillar: 'skin',
    title: 'SPF every morning',
    action: 'Two fingers for face and neck. Reapply if outdoors.',
    why: 'Marks and redness darken in daylight. This is non-negotiable.',
    weekly: 'daily',
    targets: ['post-inflammatory-marks', 'rosacea-redness', 'dull-complexion'],
  },
  {
    id: 'h29',
    step: 29,
    pillar: 'skin',
    title: 'Pillowcase twice a week',
    action: 'Clean cotton or linen. Hair up if you product it.',
    why: 'Oil and leftover actives sit on the cheek you sleep on.',
    weekly: '2x',
    targets: ['inflammatory-acne', 'comedonal'],
  },
  {
    id: 'h30',
    step: 30,
    pillar: 'skin',
    title: 'Hands off',
    action: 'No picking. Ice a raised spot, then leave it.',
    why: 'Picking is how you buy six months of marks.',
    weekly: 'daily',
    targets: ['inflammatory-acne', 'post-inflammatory-marks'],
  },
  {
    id: 'h31',
    step: 31,
    pillar: 'skin',
    title: 'Dairy and sugar, notice not dogma',
    action: 'Two weeks off if you flare, then add back one at a time.',
    why: 'Some faces tell you. Most do not need a religion.',
    weekly: 'trial',
    targets: ['inflammatory-acne', 'rosacea-redness'],
  },
  {
    id: 'h32',
    step: 32,
    pillar: 'skin',
    title: 'Niacinamide if pores shine',
    action: '5% is enough. Stop if it stings for more than a week.',
    why: 'Calms the look of oil without a matte plaster.',
    weekly: 'daily',
    targets: ['tzone-oil', 'comedonal', 'rosacea-redness'],
  },
  {
    id: 'h33',
    step: 33,
    pillar: 'skin',
    title: 'Azelaic for redness and marks',
    action: 'Pea size. Night or AM under SPF.',
    why: 'Covers redness, leftover spots, and mild texture without drama.',
    weekly: 'daily',
    targets: ['rosacea-redness', 'post-inflammatory-marks', 'inflammatory-acne'],
  },
  {
    id: 'h34',
    step: 34,
    pillar: 'skin',
    title: 'No hot water on the face',
    action: 'Lukewarm. End cool.',
    why: 'Heat is a redness machine.',
    weekly: 'daily',
    targets: ['rosacea-redness', 'barrier-reactivity'],
  },
  {
    id: 'h35',
    step: 35,
    pillar: 'skin',
    title: 'Fragrance-free around the eyes and cheeks',
    action: 'If it smells like a candle, it is not for a reactive face.',
    why: 'Sensitive types fail on perfume, not on “not trying.”',
    weekly: 'daily',
    targets: ['barrier-reactivity', 'rosacea-redness'],
  },
  {
    id: 'h36',
    step: 36,
    pillar: 'skin',
    title: 'Weekly clay on T-zone only',
    action: 'Ten minutes. Skip cheeks if they flake.',
    why: 'Treats combination skin as two faces.',
    weekly: '1x',
    targets: ['tzone-oil', 'comedonal', 'cheek-dryness'],
  },
  {
    id: 'h37',
    step: 37,
    pillar: 'skin',
    title: 'Occlusive smear on dry patches at night',
    action: 'Petrolatum or a bland balm on cheeks only.',
    why: 'Repairs the barrier so actives can work later.',
    weekly: 'nightly if dry',
    targets: ['cheek-dryness', 'barrier-reactivity'],
  },
  {
    id: 'h38',
    step: 38,
    pillar: 'skin',
    title: 'Change towels often',
    action: 'Face towel, not the gym one.',
    why: 'Dirty loops reseed texture.',
    weekly: '2x',
    targets: ['inflammatory-acne', 'comedonal'],
  },
  {
    id: 'h39',
    step: 39,
    pillar: 'skin',
    title: 'Makeup brush wash weekly',
    action: 'Soap, rinse, dry flat.',
    why: 'Yesterday’s foundation is today’s congestion.',
    weekly: '1x',
    targets: ['comedonal', 'inflammatory-acne'],
  },
  {
    id: 'h40',
    step: 40,
    pillar: 'skin',
    title: 'See a clinician for cystic or scarring acne',
    action: 'This app does not prescribe. Persistent cysts need a person.',
    why: 'Waiting with more drugstore actives can scar.',
    weekly: 'as-needed',
    targets: ['inflammatory-acne', 'post-inflammatory-marks'],
  },
  {
    id: 'h41',
    step: 41,
    pillar: 'eye-brow',
    title: 'Seven and a half hours in the dark',
    action: 'Same window most nights. Phone out of the bed.',
    why: 'Dark circles are often sleep and timing, not a cream.',
    weekly: 'daily',
    targets: ['periorbital-darkness', 'dull-complexion', 'heavy-lid-frame'],
  },
  {
    id: 'h42',
    step: 42,
    pillar: 'eye-brow',
    title: 'Caffeine cut after 2pm',
    action: 'If you sleep light, move it earlier.',
    why: 'Poor sleep paints the under-eye first.',
    weekly: 'daily',
    targets: ['periorbital-darkness'],
  },
  {
    id: 'h43',
    step: 43,
    pillar: 'eye-brow',
    title: 'Cold spoon or puff patch, 5 minutes',
    action: 'Before photos or dates. Not a personality.',
    why: 'Temporary drain so the eye is not the first thing people clock.',
    weekly: 'as-needed',
    targets: ['periorbital-darkness', 'heavy-lid-frame'],
  },
  {
    id: 'h44',
    step: 44,
    pillar: 'eye-brow',
    title: 'Fill the brow in the gap only',
    action: 'Hair-like strokes. Match the root, not a solid filled block.',
    why: 'The frame does more than any highlighter.',
    weekly: 'daily if sparse',
    targets: ['sparse-brow', 'heavy-lid-frame'],
  },
  {
    id: 'h45',
    step: 45,
    pillar: 'eye-brow',
    title: 'Get them shaped every 4–6 weeks',
    action: 'Clean the stray under the arch. Do not shave the head of the brow.',
    why: 'A good shape is architecture. Overpluck is a year of growing back.',
    weekly: 'monthly',
    targets: ['sparse-brow'],
  },
  {
    id: 'h46',
    step: 46,
    pillar: 'eye-brow',
    title: 'Clear brow gel up and out',
    action: 'Brush with the bone, not against it into a tadpole.',
    why: 'Lift opens the eye without makeup skill.',
    weekly: 'daily',
    targets: ['sparse-brow', 'heavy-lid-frame'],
  },
  {
    id: 'h47',
    step: 47,
    pillar: 'eye-brow',
    title: 'Tinted lash, one coat',
    action: 'Brown-black, not tar. Wiggle the root.',
    why: 'Contrast at the lash line is the cheapest eye surgery you will not get.',
    weekly: 'as-needed',
    targets: ['heavy-lid-frame'],
  },
  {
    id: 'h48',
    step: 48,
    pillar: 'eye-brow',
    title: 'Peptide or bland eye cream, pea size',
    action: 'Ring finger. No tugging.',
    why: 'Hydration reads as light. Fragrance around the eye is a bet you will lose.',
    weekly: 'nightly',
    targets: ['periorbital-darkness', 'barrier-reactivity'],
  },
  {
    id: 'h49',
    step: 49,
    pillar: 'eye-brow',
    title: 'Sunglasses in hard sun',
    action: 'Wear them outdoors. Cheap is fine if they block UV.',
    why: 'UV on the lids ages the frame faster than the cheek.',
    weekly: 'as-needed',
    targets: ['periorbital-darkness', 'heavy-lid-frame'],
  },
  {
    id: 'h50',
    step: 50,
    pillar: 'eye-brow',
    title: 'Screens down 40 minutes before bed',
    action: 'Paper, shower, or lights-out talk.',
    why: 'Sleep quality is the after-photo. Creams are the footnote.',
    weekly: 'daily',
    targets: ['periorbital-darkness', 'dull-complexion', 'inflammatory-acne'],
  },
];

export interface HairLook {
  id: string;
  title: string;
  vibe: string;
  family: 'short' | 'medium' | 'long' | 'protective' | 'slick';
  density: 'tight' | 'soft' | 'voluminous';
  genderFit: 'any' | 'masc' | 'fem';
  prompt: string;
  notes: string;
  /** Demo portrait of this cut on the studio face. */
  preview?: string;
}

function sculptFamily(name: string): HairLook['family'] {
  const t = name.toLowerCase();
  if (/braid|loc|knot|basket|woven|rose/.test(t)) return 'protective';
  if (/fade|bowl|razor|pompadour|quiff/.test(t)) return 'short';
  if (/wet|gel|chrome|lacquer|ink|calligraphy/.test(t)) return 'slick';
  if (/ponytail|wave|curl|ringlet|medusa|tendril/.test(t)) return 'long';
  return 'medium';
}

export const HAIR_CATALOG: HairLook[] = AVANT_GARDE_HAIRSTYLES.map((style) => ({
  id: style.id,
  title: style.name,
  vibe: 'editorial sculpture',
  family: sculptFamily(style.name),
  density: 'voluminous',
  genderFit: style.gender === 'Men' ? 'masc' : style.gender === 'Women' ? 'fem' : 'any',
  prompt: style.searchQuery,
  notes: style.techniqueTags.join(', '),
}));

export function habitById(id: string): WellnessHabit | undefined {
  return WELLNESS_HABITS.find((h) => h.id === id);
}

export function hairById(id: string): HairLook | undefined {
  return HAIR_CATALOG.find((h) => h.id === id);
}

export function habitsForFaults(faults: FaultId[]): WellnessHabit[] {
  const set = new Set(faults);
  const scored = WELLNESS_HABITS.map((h) => ({
    h,
    n: h.targets.filter((t) => set.has(t)).length,
  }));
  scored.sort((a, b) => b.n - a.n || a.h.step - b.h.step);
  const picked = scored.filter((s) => s.n > 0).map((s) => s.h);
  const rest = WELLNESS_HABITS.filter((h) => !picked.some((p) => p.id === h.id));
  return [...picked, ...rest].slice(0, 50);
}
