export type DanceGenre =
  | 'disco'
  | 'hiphop'
  | 'house'
  | 'pop'
  | 'rnb'
  | 'latin'
  | 'afrobeats'
  | 'dancehall'
  | 'rock'
  | 'kpop'
  | 'amapiano'
  | 'country';

export interface DanceMove {
  id: string;
  name: string;
  decade: '1970s' | '1980s' | '1990s' | '2000s' | '2010s' | '2020s';
  year: number;
  genres: DanceGenre[];
  cue: string;
  steps: string[];
}

export const DANCE_GENRES: Array<{ id: DanceGenre; label: string }> = [
  { id: 'disco', label: 'Disco & Funk' },
  { id: 'hiphop', label: 'Hip-hop' },
  { id: 'house', label: 'House / Techno' },
  { id: 'pop', label: 'Pop' },
  { id: 'rnb', label: 'R&B' },
  { id: 'latin', label: 'Latin' },
  { id: 'afrobeats', label: 'Afrobeats' },
  { id: 'dancehall', label: 'Dancehall' },
  { id: 'rock', label: 'Rock' },
  { id: 'kpop', label: 'K-pop' },
  { id: 'amapiano', label: 'Amapiano' },
  { id: 'country', label: 'Country / Line' },
];

const RAW_DANCE_MOVES: Array<Omit<DanceMove, 'steps'>> = [
  { id: 'hustle', name: 'The Hustle', decade: '1970s', year: 1975, genres: ['disco'], cue: 'Partner steps, turn on the 2, keep it smooth.' },
  { id: 'bus-stop', name: 'Bus Stop', decade: '1970s', year: 1975, genres: ['disco', 'pop'], cue: 'Side step, clap, change direction with the room.' },
  { id: 'the-bump', name: 'The Bump', decade: '1970s', year: 1974, genres: ['disco', 'rnb'], cue: 'Face your partner and bump hips on the beat.' },
  { id: 'ymca', name: 'Y.M.C.A.', decade: '1970s', year: 1978, genres: ['disco', 'pop'], cue: 'Spell the letters with your arms, big and clear.' },
  { id: 'robot-70', name: 'The Robot', decade: '1970s', year: 1973, genres: ['disco', 'hiphop'], cue: 'Lock each joint, move like a machine on the snare.' },
  { id: 'locking', name: 'Locking', decade: '1970s', year: 1972, genres: ['disco', 'hiphop'], cue: 'Point, lock the arms, then bounce out of the freeze.' },
  { id: 'popping', name: 'Popping', decade: '1970s', year: 1976, genres: ['hiphop', 'disco'], cue: 'Hit the muscle on the beat, then release.' },
  { id: 'waacking', name: 'Waacking', decade: '1970s', year: 1974, genres: ['disco', 'rnb'], cue: 'Fast arm rolls, pose, then whip into the next count.' },
  { id: 'pogo', name: 'Pogo', decade: '1970s', year: 1976, genres: ['rock'], cue: 'Jump straight up on the downbeat, keep it playful.' },
  { id: 'salsa-70', name: 'Salsa On2', decade: '1970s', year: 1971, genres: ['latin'], cue: 'Basic step, break on 2, keep the partner close.' },
  { id: 'line-70', name: 'Country Line Step', decade: '1970s', year: 1974, genres: ['country'], cue: 'Grapevine right, stomp, then reverse.' },
  { id: 'roller-boogie', name: 'Roller Boogie Bounce', decade: '1970s', year: 1979, genres: ['disco'], cue: 'Soft knee bounce, arms loose, glide the groove.' },
  { id: 'brooklyn-shuffle', name: 'Brooklyn Shuffle', decade: '1970s', year: 1977, genres: ['disco', 'rnb'], cue: 'Step-touch with a shoulder roll on the 4.' },
  { id: 'moonwalk', name: 'Moonwalk', decade: '1980s', year: 1983, genres: ['pop', 'rnb'], cue: 'Slide back while the front foot stays planted.' },
  { id: 'running-man', name: 'Running Man', decade: '1980s', year: 1986, genres: ['hiphop', 'pop'], cue: 'Knee up, slide the other foot back, keep running in place.' },
  { id: 'cabbage-patch', name: 'Cabbage Patch', decade: '1980s', year: 1984, genres: ['hiphop', 'pop'], cue: 'Circle the hips and pull the imaginary cabbage.' },
  { id: 'roger-rabbit', name: 'Roger Rabbit', decade: '1980s', year: 1988, genres: ['hiphop'], cue: 'Kick one heel out, hop, switch sides.' },
  { id: 'vogue', name: 'Vogue', decade: '1980s', year: 1987, genres: ['house', 'pop'], cue: 'Strike a pose, frame the face, then switch.' },
  { id: 'lambada', name: 'Lambada', decade: '1980s', year: 1989, genres: ['latin'], cue: 'Close partner step, hip sway, small traveling turns.' },
  { id: 'electric-slide', name: 'Electric Slide', decade: '1980s', year: 1982, genres: ['rnb', 'pop', 'country'], cue: 'Grapevine, back step, then the quarter turn.' },
  { id: 'worm', name: 'The Worm', decade: '1980s', year: 1984, genres: ['hiphop'], cue: 'Wave the body from chest to feet, stay low.' },
  { id: 'headspin', name: 'Headspin freeze', decade: '1980s', year: 1981, genres: ['hiphop'], cue: 'Drop to a freeze; only spin if the floor is safe.' },
  { id: 'prep', name: 'The Prep', decade: '1980s', year: 1985, genres: ['hiphop'], cue: 'Step-touch with a shoulder hit on the snare.' },
  { id: 'jack-house', name: 'Jacking', decade: '1980s', year: 1985, genres: ['house'], cue: 'Ripple the torso on the four-on-the-floor kick.' },
  { id: 'kid-n-play', name: 'Kid \'n Play Kickstep', decade: '1980s', year: 1988, genres: ['hiphop'], cue: 'High kick, hop, land with a smile.' },
  { id: 'macarena', name: 'Macarena', decade: '1990s', year: 1993, genres: ['latin', 'pop'], cue: 'Arms out, cross, hips, then the quarter turn.' },
  { id: 'tootsie-roll', name: 'Tootsie Roll', decade: '1990s', year: 1994, genres: ['hiphop', 'rnb'], cue: 'Slide the feet side to side while the knees roll.' },
  { id: 'butterfly', name: 'The Butterfly', decade: '1990s', year: 1992, genres: ['hiphop'], cue: 'Open and close the knees like wings on the beat.' },
  { id: 'cha-cha-slide', name: 'Cha Cha Slide', decade: '1990s', year: 1996, genres: ['hiphop', 'pop'], cue: 'Follow the calls: slide, hop, reverse.' },
  { id: 'humpty', name: 'Humpty Dance', decade: '1990s', year: 1990, genres: ['hiphop'], cue: 'Loose bounce, shoulder drop, keep it goofy.' },
  { id: 'hammer', name: 'Hammer Time', decade: '1990s', year: 1990, genres: ['hiphop', 'pop'], cue: 'Wide stance, side step, clap on the hook.' },
  { id: 'jumpstyle', name: 'Jumpstyle', decade: '1990s', year: 1997, genres: ['house'], cue: 'Kick forward, hop, keep the bounce tight.' },
  { id: 'merengue', name: 'Merengue', decade: '1990s', year: 1991, genres: ['latin'], cue: 'March in place with a hip tap, partner optional.' },
  { id: 'bachata-90', name: 'Bachata Basic', decade: '1990s', year: 1995, genres: ['latin', 'rnb'], cue: 'Side step, tap, hip on the 4.' },
  { id: 'cotton-eye', name: 'Cotton-Eye Joe', decade: '1990s', year: 1994, genres: ['country'], cue: 'Heel-toe, heel-toe, then the kick line.' },
  { id: 'twist-90', name: 'Club Twist', decade: '1990s', year: 1998, genres: ['pop', 'house'], cue: 'Twist the knees, arms opposite, stay light.' },
  { id: 'krump-root', name: 'Krump Chest Pop', decade: '1990s', year: 1999, genres: ['hiphop'], cue: 'Stomp, chest pop, keep the energy grounded.' },
  { id: 'dougie', name: 'The Dougie', decade: '2000s', year: 2007, genres: ['hiphop', 'rnb'], cue: 'Lean, brush the shoulder, sway side to side.' },
  { id: 'soulja', name: 'Soulja Boy Superman', decade: '2000s', year: 2007, genres: ['hiphop'], cue: 'Lean back, Superman arms, then the lean hop.' },
  { id: 'crank-that', name: 'Crank That Soulja', decade: '2000s', year: 2007, genres: ['hiphop'], cue: 'Shoulder lean, then the crank arm circle.' },
  { id: 'single-ladies', name: 'Single Ladies', decade: '2000s', year: 2008, genres: ['pop', 'rnb'], cue: 'Hand to the left, put a ring on it, hip hit.' },
  { id: 'walk-it-out', name: 'Walk It Out', decade: '2000s', year: 2006, genres: ['hiphop'], cue: 'Step forward with a bounce, switch, repeat.' },
  { id: 'jerk', name: 'Jerkin\'', decade: '2000s', year: 2009, genres: ['hiphop'], cue: 'Fast foot jerk, keep the upper body loose.' },
  { id: 'tecktonik', name: 'Tecktonik', decade: '2000s', year: 2007, genres: ['house'], cue: 'Sharp arm hits, electro bounce, freeze on the drop.' },
  { id: 'turfing', name: 'Turfing Wave', decade: '2000s', year: 2002, genres: ['hiphop'], cue: 'Glide, wave, then a sudden stop.' },
  { id: 'perreo', name: 'Perreo', decade: '2000s', year: 2004, genres: ['latin', 'dancehall'], cue: 'Close bounce, keep it respectful and on beat.' },
  { id: 'dancehall-wine', name: 'Dancehall Wine', decade: '2000s', year: 2001, genres: ['dancehall'], cue: 'Small hip circle, knees soft, stay in control.' },
  { id: 'azonto-early', name: 'Azonto', decade: '2000s', year: 2009, genres: ['afrobeats'], cue: 'Mime a daily move, then bounce into the next.' },
  { id: 'harlem-shake', name: 'Harlem Shake', decade: '2000s', year: 2001, genres: ['hiphop'], cue: 'Shoulder shake, then drop into the bounce.' },
  { id: 'cha-cha-2000', name: '2000s Two-Step', decade: '2000s', year: 2003, genres: ['rnb', 'pop'], cue: 'Step-touch, body roll, keep eye contact optional.' },
  { id: 'gangnam', name: 'Gangnam Style', decade: '2010s', year: 2012, genres: ['kpop', 'pop'], cue: 'Invisible horse ride, lasso, hop.' },
  { id: 'whip-nae', name: 'Whip / Nae Nae', decade: '2010s', year: 2015, genres: ['hiphop', 'pop'], cue: 'Whip the arm, then hit the Nae Nae.' },
  { id: 'floss', name: 'The Floss', decade: '2010s', year: 2017, genres: ['pop', 'hiphop'], cue: 'Swing arms front and back across the hips.' },
  { id: 'shoot', name: 'The Shoot', decade: '2010s', year: 2014, genres: ['hiphop'], cue: 'Dab-like arm shoot, bounce on the 808.' },
  { id: 'quan', name: 'Hit the Quan', decade: '2010s', year: 2015, genres: ['hiphop'], cue: 'Lean, arm wave, then the Quan bounce.' },
  { id: 'shmoney', name: 'Shmoney Dance', decade: '2010s', year: 2014, genres: ['hiphop'], cue: 'Shoulder lean, money-count hands, bounce.' },
  { id: 'dab', name: 'The Dab', decade: '2010s', year: 2015, genres: ['hiphop', 'pop'], cue: 'Drop the head into the elbow, other arm out.' },
  { id: 'mannequin', name: 'Mannequin Challenge pose', decade: '2010s', year: 2016, genres: ['pop'], cue: 'Freeze mid-move, then unfreeze on the drop.' },
  { id: 'gwara', name: 'Gwara Gwara', decade: '2010s', year: 2017, genres: ['amapiano', 'afrobeats'], cue: 'Wipe the feet, lean, then the gwara bounce.' },
  { id: 'shaku', name: 'Shaku Shaku', decade: '2010s', year: 2018, genres: ['afrobeats'], cue: 'Shake the wrists, bounce, keep it loose.' },
  { id: 'zanku', name: 'Zanku Legwork', decade: '2010s', year: 2018, genres: ['afrobeats'], cue: 'Fast leg switches, stay on the balls of the feet.' },
  { id: 'amapiano-2019', name: 'Amapiano Piano Bounce', decade: '2010s', year: 2019, genres: ['amapiano'], cue: 'Slow bounce, shoulder sway, let the log drum lead.' },
  { id: 'kpop-point', name: 'K-pop Point Choreo', decade: '2010s', year: 2016, genres: ['kpop'], cue: 'Hit the point move sharp, then reset.' },
  { id: 'woah', name: 'The Woah', decade: '2010s', year: 2018, genres: ['hiphop', 'pop'], cue: 'Lean back, arms out, ride the beat.' },
  { id: 'renegade', name: 'Renegade', decade: '2020s', year: 2020, genres: ['pop', 'hiphop'], cue: 'Arm wave, hip hit, then the clap switch.' },
  { id: 'savage', name: 'Savage', decade: '2020s', year: 2020, genres: ['hiphop', 'pop'], cue: 'Classy bounce, wrist hit, keep it sharp.' },
  { id: 'blinding', name: 'Blinding Lights Step', decade: '2020s', year: 2020, genres: ['pop'], cue: 'Side groove, shoulder roll, night-drive bounce.' },
  { id: 'toosie', name: 'Toosie Slide', decade: '2020s', year: 2020, genres: ['hiphop'], cue: 'Slide right, slide left, then the footwork switch.' },
  { id: 'jerusalema', name: 'Jerusalema', decade: '2020s', year: 2020, genres: ['amapiano', 'afrobeats'], cue: 'Step-touch line, clap, then the traveling groove.' },
  { id: 'about-damn-time', name: 'About Damn Time', decade: '2020s', year: 2022, genres: ['pop', 'rnb'], cue: 'Shoulder shimmy, step, then the chorus bounce.' },
  { id: 'griddy', name: 'The Griddy', decade: '2020s', year: 2022, genres: ['hiphop', 'pop'], cue: 'Fast feet, arm swing, keep the bounce light.' },
  { id: 'bye-bye', name: 'Bye Bye Bye Sync', decade: '2020s', year: 2024, genres: ['pop'], cue: 'Hit the boy-band points in sync, then bounce.' },
  { id: 'apple', name: 'Apple Dance', decade: '2020s', year: 2024, genres: ['pop', 'country'], cue: 'Cute arm apples, step-touch, smile through it.' },
  { id: 'espresso', name: 'Espresso Groove', decade: '2020s', year: 2024, genres: ['pop'], cue: 'Shoulder bounce, hip tap, keep it cheeky.' },
  { id: 'apt', name: 'APT clap groove', decade: '2020s', year: 2024, genres: ['kpop', 'pop'], cue: 'Clap the APT rhythm, then the chorus hop.' },
  { id: 'amapiano-2023', name: 'Amapiano Bacardi', decade: '2020s', year: 2023, genres: ['amapiano'], cue: 'Cross step, bounce, let the bass do the work.' },
  { id: 'afro-2025', name: 'Afrobeats Shoulder Wave', decade: '2020s', year: 2025, genres: ['afrobeats'], cue: 'Wave one shoulder, then the other, stay grounded.' },
  { id: 'house-2026', name: '2026 Club Jack', decade: '2020s', year: 2026, genres: ['house'], cue: 'Jack the torso, small step, ride the kick drum.' },
  { id: 'latin-2026', name: '2026 Dembow Bounce', decade: '2020s', year: 2026, genres: ['latin'], cue: 'Dembow bounce, knees in, keep the partner space kind.' },
  { id: 'rnb-2026', name: '2026 Slow Wine', decade: '2020s', year: 2026, genres: ['rnb'], cue: 'Slow hip circle, breathe, stay close but respectful.' },
  { id: 'kpop-2026', name: '2026 Point-and-Go', decade: '2020s', year: 2026, genres: ['kpop'], cue: 'Point, freeze, then travel two steps.' },
];

export function babyStepsFor(move: Pick<DanceMove, 'name' | 'cue'>): string[] {
  return [
    'Stand still. Put your feet a little apart, like two train tracks.',
    'Bend your knees a tiny bit. Soft knees, not a big squat.',
    'Listen for the beat. Nod your head: one, two, three, four.',
    `Now try ${move.name}, very slowly: ${move.cue}`,
    'Do that same small move four times. Slow is perfect.',
    'Stop, smile, and ask: want to try this with me?',
  ];
}

export const DANCE_MOVES: DanceMove[] = RAW_DANCE_MOVES.map((move) => ({
  ...move,
  steps: babyStepsFor(move),
}));

export function movesForGenre(genre: string): DanceMove[] {
  const key = genre as DanceGenre;
  const matched = DANCE_MOVES.filter((move) => move.genres.includes(key));
  return matched.length ? matched : DANCE_MOVES;
}

export function isDanceGenre(value: unknown): value is DanceGenre {
  return DANCE_GENRES.some((item) => item.id === value);
}
