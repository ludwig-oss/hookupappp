export type RadarGender = 'male' | 'female' | 'other' | '';
export type LookingForGender = 'male' | 'female' | 'anyone';

export interface RadarPublicProfile {
  optedIn: boolean;
  ghostMode: boolean;
  gender: RadarGender;
  lookingForGender: LookingForGender;
  heightCm: number | null;
  hairColor: string;
  bodyType: string;
  lookingHeightMin: number | null;
  lookingHeightMax: number | null;
  lookingHairColors: string[];
  lookingBodyTypes: string[];
  locationFresh: boolean;
}

export interface RadarNearbyHit {
  nearby: boolean;
  zoneLabel: string;
  compass: string;
  bearingDeg: number;
  hint: string;
}

export interface RadarScanResult {
  optedIn: boolean;
  ghostMode: boolean;
  nearby: RadarNearbyHit | null;
}

export type ActivityCategory = 'first-dates' | 'couples' | 'friends' | 'family';
export type ActivityBudget = 'free' | 'under-15' | 'budget';

export interface ActivityIdea {
  id: string;
  title: string;
  category: ActivityCategory;
  budget: ActivityBudget;
  costLabel: string;
  summary: string;
  savingsTip: string;
  placeType: string;
}

export interface GuideChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface GlowupPublic {
  id: string;
  role: 'from' | 'to';
  otherUserId: string;
  status: 'pending' | 'accepted' | 'declined' | 'dating' | 'verdict' | 'matched' | 'passed';
  mySuggestions: string[];
  theirSuggestions: string[];
  myVote: 'match' | 'pass' | null;
  verdictReady: boolean;
  matched: boolean | null;
  makeoverGuide: string | null;
  createdAt: string;
}

export interface ActivityPlan {
  id: string;
  ideaId: string;
  title: string;
  category: string;
  budget: string;
  createdAt: string;
}
