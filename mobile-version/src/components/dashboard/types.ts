export type WidgetId =
  | 'activity'
  | 'compatibility'
  | 'connections'
  | 'highlights'
  | 'lovefeed'
  | 'advice'
  | 'confession'
  | 'chat'
  | 'events'
  | 'help'
  | 'safety'
  | 'datematch'
  | 'scout'
  | 'settings'
  | 'blueprint'
  | 'roadmap'
  | 'streaks'
  | 'emoji'
  | 'voicespeed'
  | 'videofeed'
  | 'dailyreels'
  | 'matchhealth'
  | 'radar'
  | 'dateplanner'
  | 'aiguide'
  | 'glowup'
  | 'trialdate';

export type MainTab = 'Connections' | 'Feed' | 'Communications' | 'Profile';

export const RELATIONSHIP_LOCKED: WidgetId[] = ['activity', 'connections', 'highlights', 'datematch', 'voicespeed', 'videofeed', 'dailyreels'];

export function tabForWidget(id: WidgetId): MainTab {
  switch (id) {
    case 'lovefeed':
    case 'videofeed':
    case 'dailyreels':
      return 'Feed';
    case 'chat':
    case 'emoji':
    case 'advice':
    case 'confession':
    case 'activity':
      return 'Communications';
    case 'compatibility':
    case 'highlights':
    case 'safety':
    case 'help':
    case 'settings':
    case 'blueprint':
    case 'roadmap':
    case 'matchhealth':
    case 'radar':
    case 'dateplanner':
    case 'aiguide':
    case 'glowup':
    case 'trialdate':
      return 'Profile';
    default:
      return 'Connections';
  }
}

export function tabHomeWidget(tab: MainTab, inRelationship: boolean): WidgetId | null {
  if (tab === 'Feed') return 'lovefeed';
  if (tab === 'Communications') return 'chat';
  if (tab === 'Profile') return null;
  return inRelationship ? null : 'connections';
}
