import { createDemoState, type DemoAccount, type DemoState } from './seed';

type Listener = () => void;

const listeners = new Set<Listener>();
let state: DemoState = createDemoState();
let seq = 100;
let generation = 0;

export function demoGeneration(): number {
  return generation;
}

export function demoId(prefix: string): string {
  seq += 1;
  return `${prefix}-${seq}`;
}

export function getDemoState(): DemoState {
  return state;
}

export function updateDemo(change: (draft: DemoState) => void): DemoState {
  change(state);
  listeners.forEach((listener) => listener());
  return state;
}

export function resetDemoData(): DemoState {
  state = createDemoState();
  seq = 100;
  generation += 1;
  listeners.forEach((listener) => listener());
  return state;
}

export function subscribeDemoStore(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function accountAsSession(account: DemoAccount) {
  return {
    id: account.id,
    email: account.email,
    name: account.name,
    username: account.username,
    profilePicture: account.profilePicture,
    profileSetupComplete: account.profileSetupComplete,
    emailVerified: true,
    gender: account.gender,
    age: account.age,
    country: account.country,
    city: account.city,
    bio: account.bio,
    dateLookingFor: account.dateLookingFor,
    aiGuideId: account.aiGuideId,
    hasGoogleAuth: false,
    isPaused: false,
    photoVerifiedAt: account.photoVerifiedAt,
  };
}

export function findDemoAccount(identifier: string): DemoAccount | null {
  const key = identifier.trim().toLowerCase();
  if (!key) return null;
  return (
    state.accounts.find(
      (account) =>
        account.username.toLowerCase() === key ||
        account.email.toLowerCase() === key ||
        account.name.toLowerCase() === key
    ) || null
  );
}
