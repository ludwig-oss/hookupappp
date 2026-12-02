export type HairCategory = 'Black & African' | 'Asian' | 'Mexican & Latin' | 'White & European';
export type HairGender = 'Women' | 'Men' | 'Unisex';
export type HairDifficulty = 'Editorial/Sculptural' | 'Wearable Statement';

export interface AvantGardeHairstyle {
  id: string;
  name: string;
  category: HairCategory;
  gender: HairGender;
  searchQuery: string;
  techniqueTags: string[];
  difficultyLevel: HairDifficulty;
  /** Shown first in the chooser. */
  priority?: boolean;
  /** Photos already in the app, ahead of Google search. */
  localImages?: string[];
}

const E = 'Editorial/Sculptural' as const;

type Seed = [string, HairCategory, HairGender, string, string[]];

const SEEDS: Seed[] = [
  ['3D Curved Scalp Maze Braids', 'Black & African', 'Women', 'avant garde intricate curved scalp braids hair art', ['scalp braids', 'maze']],
  ['Sculpted Geometric Bantu Knot Crown', 'Black & African', 'Women', 'sculptural bantu knots geometric parting editorial hair', ['bantu knots', 'geometric']],
  ['Wire-Core Floating Braid Loops', 'Black & African', 'Women', 'wire sculpted braids floating loops hair art', ['wire', 'loops']],
  ['Stacked Architectural Finger-Wave Tower', 'Black & African', 'Women', 'sculpted finger waves tall tower avant garde hair', ['finger waves', 'tower']],
  ['Towering Woven Basket Braid Crown', 'Black & African', 'Women', 'avant garde woven basket braids crown sculpture', ['basket', 'crown']],
  ['Spiky Starburst Bantu Knot Silhouette', 'Black & African', 'Women', 'spiky sculptural bantu knots editorial hair art', ['bantu knots', 'spikes']],
  ['Cowrie & Brass-Cuff Loc Shield', 'Black & African', 'Unisex', 'avant garde loc sculpture cowrie shells editorial', ['locs', 'cowrie']],
  ['Amasunzu Crescent Sculpted Cut', 'Black & African', 'Unisex', 'amasunzu rwandan sculpted hairstyle editorial', ['amasunzu', 'crescent']],
  ['Thread-Wrapped Rigid Hair Spires', 'Black & African', 'Women', 'african hair threading rigid spires avant garde', ['threading', 'spires']],
  ['Geometric Carved Fade & 3D Coils (Men)', 'Black & African', 'Men', 'avant garde geometric carved hair design fade men', ['fade', 'coils']],
  ['Futuristic UFO / Flying-Saucer Disc Hair', 'Asian', 'Women', 'avant garde ufo disc hair sculpture editorial', ['disc', 'sculpture']],
  ['Sculpted Double-Loop Ear Braids', 'Asian', 'Women', 'sculptural looped braids around ears avant garde hair', ['loops', 'braids']],
  ['Razor-Sharp Geometric Bowl & Hime Cut', 'Asian', 'Women', 'avant garde futuristic geometric bowl cut editorial hair', ['bowl', 'geometric']],
  ['Origami Pleated Hair Wing Sculpture', 'Asian', 'Women', 'origami folded hair sculpture avant garde editorial', ['origami', 'wings']],
  ['Spiky Futuristic Crown & Face-Framing Wisps', 'Asian', 'Women', 'futuristic spiky crown hair sculpture editorial', ['crown', 'spikes']],
  ['Lacquered Modern Kabuki Loop Updo', 'Asian', 'Women', 'avant garde modern kabuki hair sculpture editorial', ['kabuki', 'loops']],
  ['Cyberpunk Chrome-Ringed Spiky Buns', 'Asian', 'Women', 'cyberpunk spiky buns metal rings avant garde hair', ['buns', 'chrome']],
  ['Calligraphy Ink-Stroke Gel Fringe', 'Asian', 'Unisex', 'avant garde calligraphy gel hair art forehead', ['gel', 'calligraphy']],
  ['Anime-Inspired Gravity-Defying Spikes (Men)', 'Asian', 'Men', 'avant garde spiky sculptural mens hair editorial', ['spikes', 'sculpture']],
  ['Woven Bamboo-Mat Hair Armor', 'Asian', 'Unisex', 'woven hair sheet armor avant garde editorial', ['woven', 'armor']],
  ['Wet-Sculpted Vertical Gel Spikes', 'Mexican & Latin', 'Unisex', 'evanie frausto wet sculpted hair spikes editorial', ['wet', 'spikes']],
  ['Architectural Swirled Baby-Hair Mural', 'Mexican & Latin', 'Women', 'avant garde sculpted gel baby hair swirls editorial', ['gel', 'swirls']],
  ['Towering Ribbon-Woven Tehuana Crown', 'Mexican & Latin', 'Women', 'avant garde mexican ribbon crown braids editorial', ['ribbon', 'crown']],
  ['Baroque Stacked Ringlet Sculpture', 'Mexican & Latin', 'Women', 'avant garde baroque stacked curls hair sculpture', ['ringlets', 'baroque']],
  ['Freestyle Carved Razor Hair Tattoo (Men)', 'Mexican & Latin', 'Men', 'editorial freestyle razor hair tattoo design fade', ['razor', 'fade']],
  ['Twin Braided Horns with Gel Waves', 'Mexican & Latin', 'Women', 'avant garde twin braided horns gel waves', ['horns', 'gel']],
  ['Oversized 3D Sculpted Hair Rose Updo', 'Mexican & Latin', 'Women', '3d sculpted hair rose updo avant garde', ['rose', 'updo']],
  ['Gravity-Defying Wire-Core High Ponytail', 'Mexican & Latin', 'Women', 'avant garde gravity defying sculpted ponytail', ['ponytail', 'wire']],
  ['Wet-Look Medusa Tendril Sculpture', 'Mexican & Latin', 'Women', 'avant garde wet look medusa hair sculpture', ['medusa', 'wet']],
  ['Sharp V-Cut Architectural Pompadour (Men)', 'Mexican & Latin', 'Men', 'avant garde architectural pompadour sculpture men', ['pompadour', 'sculpture']],
  ['British Hairdressing Awards Multi-Tonal Spikes', 'White & European', 'Unisex', 'british hairdressing awards avant garde hair sculpture', ['spikes', 'awards']],
  ['Color-Blocked Black & White Rolled Hair Sculpture', 'White & European', 'Women', 'black and white avant garde rolled hair sculpture', ['rolled', 'color block']],
  ['Woven Basket-Weave Couture Headpiece', 'White & European', 'Women', 'avant garde woven braid headpiece couture hair', ['headpiece', 'weave']],
  ['Spiky Porcupine Quills & Cloud Texture', 'White & European', 'Unisex', 'avant garde spiky quills textured cloud hair art', ['quills', 'texture']],
  ['Pressed Hair-Sheet Geometric Visor', 'White & European', 'Women', 'pressed hair sheet sculpture avant garde runway', ['sheet', 'visor']],
  ['Floating Acrylic-Suspended Hair Halo', 'White & European', 'Women', 'floating hair halo sculpture avant garde', ['halo', 'floating']],
  ['Marie Antoinette Towering Pouf Sculpture', 'White & European', 'Women', 'avant garde marie antoinette pouf hair sculpture', ['pouf', 'tower']],
  ['Brutalist Matte-Sculpted Stone Hair Form', 'White & European', 'Unisex', 'brutalist sculptural avant garde hair art', ['brutalist', 'matte']],
  ['Surrealist Face-Veil Fringe Curtain', 'White & European', 'Women', 'avant garde face covering fringe runway hair', ['fringe', 'veil']],
  ['Sculpted Architectural Quiff & Split Color (Men)', 'White & European', 'Men', 'avant garde mens hair sculpture editorial runway', ['quiff', 'runway']],
];

const PRIORITY_SEEDS: [string, HairCategory, string, string][] = [
  ['Marie Antoinette Pouf, Ship & Birdcage', 'White & European', '/hair/priority/pouf-ship.png', 'marie antoinette pouf ship birdcage hair sculpture'],
  ['Curved Scalp Maze & Knot Sculptures', 'Black & African', '/hair/priority/scalp-sculptures.png', 'curved scalp maze braids geometric bantu knot sculpture'],
  ['Headband Braid with a Curly Tendril', 'White & European', '/hair/priority/headband-tendril.webp', 'headband braid curly tendril editorial hair'],
  ['Geometric Loop, Collar & Radial Crown', 'Asian', '/hair/priority/geometric-editorial.png', 'geometric loop collar radial crown avant garde hair'],
  ['Horn Buns, Disc & Ribbed Sphere', 'White & European', '/hair/priority/horn-disc.png', 'horn buns disc bun ribbed sphere hair sculpture'],
  ['Circular Braided Halo Veil', 'Black & African', '/hair/priority/braided-halo.jpg', 'circular braided halo veil hair sculpture'],
  ['Braided Headband, Long Waves', 'White & European', '/hair/priority/braid-headband-waves.jpg', 'braided headband long waves editorial hair'],
  ['Thread-Wrapped Ring Spire', 'Black & African', '/hair/priority/ring-spire.jpg', 'thread wrapped ring spire braid sculpture'],
  ['Couture Quill, Triangle & Spike Structures', 'White & European', '/hair/priority/couture-structures.png', 'couture quill triangle spike hair structure runway'],
  ['Gold-Zigzag Braided Crown', 'Black & African', '/hair/priority/gold-braid-crown.jpg', 'gold zigzag braided crown neck ring editorial'],
  ['Rosette Cornrow Sculpture', 'Black & African', '/hair/priority/rosette-cornrows.jpg', 'rosette cornrow flower braid sculpture'],
  ['New Romantic Mullet', 'White & European', '/hair/priority/new-romantic.png', 'new romantic 1980s mullet hairstyle'],
  ['Punk Chelsea Cut', 'White & European', '/hair/priority/chelsea-cut.png', 'punk chelsea cut spiked pink hair'],
  ['Victorian Mourning Hairwork Braids', 'White & European', '/hair/priority/victorian-hairwork.jpg', 'victorian mourning hairwork braided jewelry'],
  ['Laddered Multi-Tonal Spikes', 'White & European', '/hair/priority/laddered-stripes.jpg', 'laddered multi tonal striped hair spikes'],
  ['Towering Marie Antoinette Pouf', 'White & European', '/hair/priority/marie-pouf.jpg', 'towering marie antoinette pouf hair'],
];

const PRIORITY: AvantGardeHairstyle[] = PRIORITY_SEEDS.map((row, index) => ({
  id: `pin-${String(index + 1).padStart(2, '0')}`,
  name: row[0],
  category: row[1],
  gender: 'Unisex' as const,
  searchQuery: row[3],
  techniqueTags: ['priority', 'editorial'],
  difficultyLevel: E,
  priority: true,
  localImages: [row[2]],
}));

export const AVANT_GARDE_HAIRSTYLES: AvantGardeHairstyle[] = [
  ...PRIORITY,
  ...SEEDS.map((row, index) => ({
    id: `ag-${String(index + 1).padStart(3, '0')}`,
    name: row[0],
    category: row[1],
    gender: row[2],
    searchQuery: row[3],
    techniqueTags: row[4],
    difficultyLevel: E,
  })),
];

export function hairstyleById(id: string): AvantGardeHairstyle | undefined {
  return AVANT_GARDE_HAIRSTYLES.find((item) => item.id === id);
}

const EDITORIAL_PHRASE = 'avant garde hair art sculpture editorial';

/** Exact Custom Search string: sculptural phrase plus salon-tutorial exclusions. */
export function editorialQuery(searchQuery: string): string {
  const base = searchQuery.trim();
  const withPhrase = base.toLowerCase().includes(EDITORIAL_PHRASE) ? base : `${base} ${EDITORIAL_PHRASE}`;
  return `${withPhrase} -tutorial -easy -everyday -wedding`;
}
