import { DEMO_PROFILES } from '../features/social-suite/demoCatalog';
import type { Buzz, NearbyUser } from '../api/connections';

export function isDemoNearbyId(id: string): boolean {
  return id.startsWith('demo-');
}

export function demoNearbyUsers(): NearbyUser[] {
  return DEMO_PROFILES.map((profile) => ({
    id: profile.id,
    name: profile.name,
    username: profile.id.replace(/^demo-/, ''),
    profilePicture: null,
    isOnline: true,
  }));
}

export function demoIncomingBuzzes(): Buzz[] {
  return DEMO_PROFILES.filter((profile) => profile.id === 'demo-maya' || profile.id === 'demo-jonas').map((profile) => ({
    id: `demo-buzz-${profile.id}`,
    fromUserId: profile.id,
    toUserId: 'me',
    status: 'pending',
    createdAt: new Date().toISOString(),
    fromUserName: profile.name,
    fromUsername: profile.id.replace(/^demo-/, ''),
    fromUserProfilePicture: null,
  }));
}

export function isDemoBuzzId(id: string): boolean {
  return id.startsWith('demo-buzz-');
}
