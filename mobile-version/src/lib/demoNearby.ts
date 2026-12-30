import { DEMO_PROFILES } from '../features/social-suite/demoCatalog';
import type { NearbyUser } from '../api/connections';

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
