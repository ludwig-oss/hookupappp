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
  ['Lilac Fuzzy Pouf', 'White & European', '/hair/priority/lilac-pouf.jpg', 'lilac fuzzy pouf hair sculpture'],
  ['Ship and Birdcage Pouf', 'White & European', '/hair/priority/ship-birdcage.jpg', 'ship birdcage pouf hair sculpture'],
  ['Braided Tower Pouf', 'White & European', '/hair/priority/braided-tower.jpg', 'braided tower pouf hair'],
  ['Sculpted Geometric Crown', 'White & European', '/hair/priority/geometric-crown.jpg', 'sculpted geometric braided crown'],
  ['Swirl Scalp Maze Braids', 'Black & African', '/hair/priority/swirl-maze.jpg', 'swirl scalp maze braids'],
  ['Geometric Knot Cornrows', 'Black & African', '/hair/priority/knot-cornrows.jpg', 'geometric knot cornrows'],
  ['Clustered Bantu Knots', 'Black & African', '/hair/priority/bantu-cluster.jpg', 'clustered bantu knots'],
  ['Bantu Knot Portrait', 'Black & African', '/hair/priority/bantu-portrait.jpg', 'bantu knot portrait'],
  ['Sculpted Wet Collar', 'Asian', '/hair/priority/wet-collar.jpg', 'sculpted wet collar bob'],
  ['Double-Loop Ear Buns', 'Asian', '/hair/priority/loop-buns.jpg', 'double loop ear buns'],
  ['Blue Fringe Editorial', 'Asian', '/hair/priority/blue-fringe.jpg', 'blue fringe editorial hair'],
  ['Radial Pleated Crown', 'Asian', '/hair/priority/radial-crown.jpg', 'radial pleated hair crown'],
  ['Horn Buns', 'White & European', '/hair/priority/horn-buns.jpg', 'horn buns hair sculpture'],
  ['Striped Disc Bun', 'White & European', '/hair/priority/striped-disc.jpg', 'striped disc bun'],
  ['Ribbed Sphere Updo', 'White & European', '/hair/priority/ribbed-sphere.jpg', 'ribbed sphere updo'],
  ['Oversized Disc Bun', 'White & European', '/hair/priority/disc-bun.jpg', 'oversized disc bun'],
  ['Quill Braid Chignon', 'White & European', '/hair/priority/quill-chignon.jpg', 'quill braid chignon'],
  ['Quill Collar', 'White & European', '/hair/priority/quill-collar.jpg', 'quill collar hair'],
  ['Triangle Hair Structure', 'White & European', '/hair/priority/triangle-structure.jpg', 'triangle hair structure'],
  ['Spike Headdress', 'White & European', '/hair/priority/spike-headdress.jpg', 'spike headdress hair'],
  ['Headband Braid with a Curly Tendril', 'White & European', '/hair/priority/headband-tendril.webp', 'headband braid curly tendril'],
  ['Circular Braided Halo Veil', 'Black & African', '/hair/priority/braided-halo.jpg', 'circular braided halo veil'],
  ['Braided Headband, Long Waves', 'White & European', '/hair/priority/braid-headband-waves.jpg', 'braided headband long waves'],
  ['Thread-Wrapped Ring Spire', 'Black & African', '/hair/priority/ring-spire.jpg', 'thread wrapped ring spire'],
  ['Gold-Zigzag Braided Crown', 'Black & African', '/hair/priority/gold-braid-crown.jpg', 'gold zigzag braided crown'],
  ['Rosette Cornrow Sculpture', 'Black & African', '/hair/priority/rosette-front.jpg', 'rosette cornrow sculpture'],
  ['New Romantic Mullet', 'White & European', '/hair/priority/new-romantic.png', 'new romantic mullet'],
  ['Punk Chelsea Cut', 'White & European', '/hair/priority/chelsea-cut-clean.jpg', 'punk chelsea cut pink spikes'],
  ['Wavy Highlighted Layers', 'White & European', '/hair/priority/stripe-00.jpg', 'wavy highlighted hair layers'],
  ['Neon Block Stripes', 'White & European', '/hair/priority/stripe-01.jpg', 'neon block striped hair'],
  ['Brown Horizontal Bands', 'White & European', '/hair/priority/stripe-02.jpg', 'brown horizontal hair bands'],
  ['Soft Caramel Bands', 'White & European', '/hair/priority/stripe-03.jpg', 'caramel banded hair'],
  ['Blonde and Black Panels', 'White & European', '/hair/priority/stripe-04.jpg', 'blonde black panel hair'],
  ['Stacked Blonde Crop', 'White & European', '/hair/priority/stripe-05.jpg', 'stacked blonde crop stripes'],
  ['Foil Panel Stripes', 'White & European', '/hair/priority/stripe-06.jpg', 'foil panel striped hair'],
  ['Face-Framing Color Bands', 'White & European', '/hair/priority/stripe-08.jpg', 'face framing color band hair'],
  ['Pink Streak Portrait', 'White & European', '/hair/priority/stripe-09.jpg', 'pink streak portrait hair'],
  ['Long Blonde and Black Panels', 'White & European', '/hair/priority/stripe-10.jpg', 'long blonde black panel hair'],
  ['Side-Swept Red Streak', 'White & European', '/hair/priority/stripe-11.jpg', 'side swept red streak hair'],
  ['Rainbow Panel Hair', 'White & European', '/hair/priority/stripe-12.jpg', 'rainbow panel hair'],
  ['Pink Bob from Behind', 'White & European', '/hair/priority/stripe-13.jpg', 'pink bob hair'],
  ['Rainbow Panel Back', 'White & European', '/hair/priority/stripe-14.jpg', 'rainbow panel hair back'],
  ['Center Color Streak', 'White & European', '/hair/priority/stripe-15.jpg', 'center color streak hair'],
  ['Dark Pink Streak', 'White & European', '/hair/priority/stripe-16.jpg', 'dark pink streak hair'],
  ['Horizontal Brown Bands', 'White & European', '/hair/priority/stripe-17.jpg', 'horizontal brown hair bands'],
  ['Rainbow Low Ponytail', 'White & European', '/hair/priority/stripe-18.jpg', 'rainbow low ponytail'],
  ['Hairwork Flowers', 'White & European', '/hair/priority/hairwork-00.jpg', 'victorian hairwork flowers'],
  ['Locket Braid', 'White & European', '/hair/priority/hairwork-01.jpg', 'victorian locket braid'],
  ['Floral Hairwork Spray', 'White & European', '/hair/priority/hairwork-02.jpg', 'floral hairwork spray'],
  ['Loop Braid Tassels', 'White & European', '/hair/priority/hairwork-03.jpg', 'loop braid tassels'],
  ['Oval Braid Wreath', 'White & European', '/hair/priority/hairwork-04.jpg', 'oval braid wreath'],
  ['Cameo Hair Brooch', 'White & European', '/hair/priority/hairwork-05.jpg', 'cameo hair brooch'],
  ['Pearl-Framed Braid', 'White & European', '/hair/priority/hairwork-06.jpg', 'pearl framed braid'],
  ['Bow Hair Locket', 'White & European', '/hair/priority/hairwork-07.jpg', 'bow hair locket'],
  ['Floral Hair Necklace', 'White & European', '/hair/priority/hairwork-08.jpg', 'floral hair necklace'],
  ['Spiral Hairwork Brooch', 'White & European', '/hair/priority/hairwork-09.jpg', 'spiral hairwork brooch'],
  ['Leaf Hair Wreath', 'White & European', '/hair/priority/hairwork-10.jpg', 'leaf hair wreath'],
  ['Flower Hair Spray', 'White & European', '/hair/priority/hairwork-11.jpg', 'flower hair spray'],
  ['Openwork Hair Lace', 'White & European', '/hair/priority/hairwork-14.jpg', 'openwork hair lace'],
  ['Hairwork Bow', 'White & European', '/hair/priority/hairwork-15.jpg', 'hairwork bow'],
  ['Framed Braid Medallion', 'White & European', '/hair/priority/hairwork-16.jpg', 'framed braid medallion'],
  ['Heart Hairwork Brooch', 'White & European', '/hair/priority/hairwork-17.jpg', 'heart hairwork brooch'],
  ['Fern Hairwork Spray', 'White & European', '/hair/priority/hairwork-18.jpg', 'fern hairwork spray'],
  ['Crescent Hairwork Spray', 'White & European', '/hair/priority/hairwork-19.jpg', 'crescent hairwork spray'],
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
