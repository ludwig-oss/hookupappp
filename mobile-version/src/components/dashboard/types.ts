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
  | 'voicespeed';

export type MainTab = 'Connections' | 'Feed' | 'Communications' | 'Profile';

export const RELATIONSHIP_LOCKED: WidgetId[] = ['activity', 'connections', 'highlights', 'datematch', 'voicespeed'];

export function tabForWidget(id: WidgetId): MainTab {
  switch (id) {
    case 'lovefeed':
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
