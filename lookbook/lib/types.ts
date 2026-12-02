export type Category = "top" | "bottom" | "shoes" | "bag" | "accessory";

export type Volume = "slim" | "balanced" | "volume";

export type TryOnBox = {
  top: string;
  left: string;
  width: string;
};

export type Garment = {
  id: string;
  name: string;
  category: Category;
  src: string;
  designer: string;
  colors: string[];
  volume: Volume;
  occasion?: string;
  setId?: string;
  newest?: boolean;
  sale?: boolean;
  spotlight?: boolean;
  tryOn: TryOnBox;
};

export type LookScore = {
  outfit: number;
  shoes: number;
  note: string;
};

export type SavedLook = {
  id: string;
  topId: string;
  bottomId: string;
  shoeId?: string;
  outfit: number;
  shoes: number;
  note: string;
};

export type WardrobeFile = {
  sets: Record<string, { note: string }>;
  items: Garment[];
};

export type StylistResult = {
  topId: string;
  bottomId: string;
  note: string;
  source: "openai" | "gemini" | "fallback";
};

export type SearchHit = {
  title: string;
  image: string;
  pin?: boolean;
  ratio?: number;
};

export type StylistMatch = {
  isMatch: boolean;
  score: number;
  outfit: number;
  shoes: number;
  verdictHeadline: string;
  stylistCritique: string;
  stylingTip: string;
  source: "openai" | "gemini" | "anthropic" | "fallback";
  badge?: string;
};
