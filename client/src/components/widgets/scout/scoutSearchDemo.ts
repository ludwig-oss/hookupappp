export interface ScoutSearchDemo {
  id: string;
  name: string;
  professionId: string;
  professionLabel: string;
  city: string;
  country: string;
  age: number;
  years: number;
  quality: number;
  best: string;
}

const DEMOS: ScoutSearchDemo[] = [
  {
    id: 'demo-lawyer',
    name: 'Amara Okonkwo',
    professionId: 'lawyer',
    professionLabel: 'Lawyer',
    city: 'Munich',
    country: 'Germany',
    age: 31,
    years: 8,
    quality: 84,
    best: 'Closes hearings clean',
  },
  {
    id: 'demo-judge',
    name: 'Luis Navarro',
    professionId: 'judge',
    professionLabel: 'Judge',
    city: 'Madrid',
    country: 'Spain',
    age: 44,
    years: 14,
    quality: 91,
    best: 'Reads a room fast',
  },
  {
    id: 'demo-footballer',
    name: 'Noah Adeyemi',
    professionId: 'footballer',
    professionLabel: 'Footballer',
    city: 'Lagos',
    country: 'Nigeria',
    age: 27,
    years: 6,
    quality: 77,
    best: 'Booked every weekend',
  },
  {
    id: 'demo-producer',
    name: 'Mina Chen',
    professionId: 'producer',
    professionLabel: 'Producer',
    city: 'Berlin',
    country: 'Germany',
    age: 34,
    years: 11,
    quality: 88,
    best: 'Ships records on time',
  },
  {
    id: 'demo-doctor',
    name: 'Elena Voss',
    professionId: 'doctor',
    professionLabel: 'Doctor',
    city: 'Vienna',
    country: 'Austria',
    age: 33,
    years: 9,
    quality: 86,
    best: 'Steady on a long shift',
  },
  {
    id: 'demo-architect',
    name: 'Samir Haddad',
    professionId: 'architect',
    professionLabel: 'Architect',
    city: 'Lisbon',
    country: 'Portugal',
    age: 38,
    years: 12,
    quality: 80,
    best: 'Draws rooms people stay in',
  },
  {
    id: 'demo-model',
    name: 'Noor El-Sayed',
    professionId: 'model',
    professionLabel: 'Model',
    city: 'Paris',
    country: 'France',
    age: 24,
    years: 6,
    quality: 90,
    best: 'Good at catwalks. Booked often',
  },
  {
    id: 'demo-founder',
    name: 'Chris Adler',
    professionId: 'founder',
    professionLabel: 'Founder',
    city: 'Austin',
    country: 'United States',
    age: 36,
    years: 10,
    quality: 82,
    best: 'Ships the product, not the pitch',
  },
];

export function scoutDemosFor(profession: string, place: string): ScoutSearchDemo[] {
  const job = profession.trim().toLowerCase();
  const where = place.trim().toLowerCase();
  return DEMOS.filter((item) => {
    const jobHit = !job || item.professionLabel.toLowerCase().includes(job) || item.professionId.includes(job) || item.name.toLowerCase().includes(job);
    const placeHit = !where
      || item.city.toLowerCase().includes(where)
      || item.country.toLowerCase().includes(where);
    return jobHit && placeHit;
  });
}
