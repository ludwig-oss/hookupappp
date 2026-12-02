export type DemoGender = 'Women' | 'Men';

export interface DemoHead {
  id: string;
  label: string;
  region: string;
  gender: DemoGender;
  src: string;
}

export const DEMO_HEADS: DemoHead[] = [
  { id: 'african-woman', label: 'African', region: 'African', gender: 'Women', src: '/heads/african-woman.jpg' },
  { id: 'african-man', label: 'African', region: 'African', gender: 'Men', src: '/heads/african-man.jpg' },
  { id: 'east-asian-woman', label: 'East Asian', region: 'East Asian', gender: 'Women', src: '/heads/east-asian-woman.jpg' },
  { id: 'east-asian-man', label: 'East Asian', region: 'East Asian', gender: 'Men', src: '/heads/east-asian-man.jpg' },
  { id: 'south-asian-woman', label: 'South Asian', region: 'South Asian', gender: 'Women', src: '/heads/south-asian-woman.jpg' },
  { id: 'south-asian-man', label: 'South Asian', region: 'South Asian', gender: 'Men', src: '/heads/south-asian-man.jpg' },
  { id: 'european-woman', label: 'White / European', region: 'European', gender: 'Women', src: '/heads/european-woman.jpg' },
  { id: 'european-man', label: 'White / European', region: 'European', gender: 'Men', src: '/heads/european-man.jpg' },
  { id: 'latin-woman', label: 'Mexican / Latin', region: 'Mexican & Latin', gender: 'Women', src: '/heads/latin-woman.jpg' },
  { id: 'latin-man', label: 'Mexican / Latin', region: 'Mexican & Latin', gender: 'Men', src: '/heads/latin-man.jpg' },
  { id: 'middle-eastern-woman', label: 'Middle Eastern', region: 'Middle Eastern', gender: 'Women', src: '/heads/middle-eastern-woman.jpg' },
  { id: 'middle-eastern-man', label: 'Middle Eastern', region: 'Middle Eastern', gender: 'Men', src: '/heads/middle-eastern-man.jpg' },
];

export const DEMO_REGIONS = ['All', 'African', 'East Asian', 'South Asian', 'European', 'Mexican & Latin', 'Middle Eastern'];

/** Offline stand-ins so the blend can be tested before Google Custom Search is keyed. */
export const STUDIO_SAMPLES = [
  '/hair/hair-clean-crop.jpg',
  '/hair/hair-textured-crop.jpg',
  '/hair/hair-slick-back.jpg',
  '/hair/hair-curtain.jpg',
  '/hair/hair-low-bun.jpg',
  '/hair/hair-soft-wave.jpg',
  '/hair/hair-geometric-crown.jpg',
  '/hair/hair-cornrow-back.jpg',
  '/hair/hair-shoulder-blowout.jpg',
  '/hair/hair-twist-out.jpg',
  '/hair/hair-taper-fade.jpg',
  '/hair/hair-soft-layers.jpg',
];
