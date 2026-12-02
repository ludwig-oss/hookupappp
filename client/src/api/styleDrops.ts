import axios from 'axios';

export interface DropPiece {
  id: string;
  month: string;
  kind: 'hair' | 'outfit';
  name: string;
  guideId: string;
  guideName: string;
  image: string | null;
  note: string;
}

export interface MonthDrop {
  month: string;
  daysLeft: number;
  priceEur: number;
  freeTries: number;
  triesUsed: number;
  triesLeft: number;
  paid: boolean;
  guideSharePercent: number;
  appSharePercent: number;
  pieces: DropPiece[];
  reminders: { message: string; daysLeft: number; hairDue: string[]; outfitDue: string[] };
}

export const styleDropAPI = {
  get: async () => {
    const response = await axios.get('/api/style-drops');
    return response.data as MonthDrop;
  },
  tryPiece: async (pieceId: string) => {
    const response = await axios.post('/api/style-drops/try', { pieceId });
    return response.data as {
      allowed: boolean;
      piece: DropPiece;
      triesUsed: number;
      triesLeft?: number;
      paid: boolean;
      priceEur: number;
    };
  },
  unlock: async () => {
    const response = await axios.post('/api/style-drops/unlock');
    return response.data as { paid: boolean; priceEur: number; guideShareEur: number; appShareEur: number };
  },
  submit: async (body: { kind: 'hair' | 'outfit'; name: string; guideId: string; image?: string; note?: string }) => {
    const response = await axios.post('/api/style-drops/submit', body);
    return response.data as { piece: DropPiece };
  },
};
