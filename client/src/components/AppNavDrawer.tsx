import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { staffAPI } from '../api/pulse';
import './AppNavDrawer.css';

export type DrawerAction =
  | { type: 'widget'; id: string }
  | { type: 'tab'; tab: 'Studio' | 'Connections' | 'Feed' | 'Communications' | 'Profile' }
  | { type: 'route'; path: string }
  | { type: 'connections' };

type Item = {
  id: string;
  icon: string;
  label: string;
  action: DrawerAction;
  role?: 'staff';
  lockId?: string;
};

const SECTIONS: Array<{ id: string; title: string; items: Item[] }> = [
  {
    id: 'social-suite',
    title: 'Social Suite',
    items: [
      { id: 'radar', icon: '📡', label: 'Type Radar', action: { type: 'route', path: '/radar' } },
      { id: 'date-planner', icon: '💸', label: 'Date & Activity Planner', action: { type: 'route', path: '/activities' } },
      { id: 'ai-guide', icon: '🧭', label: 'AI Dating Guide', action: { type: 'route', path: '/ai-guide' } },
      { id: 'glow-up', icon: '✨', label: 'Glow-Up Dates', action: { type: 'route', path: '/glow-up' } },
    ],
  },
  {
    id: 'discover',
    title: 'Discover & Connect',
    items: [
      { id: 'connections', icon: '🔗', label: 'Connections', action: { type: 'widget', id: 'connections' }, lockId: 'connections' },
      { id: 'scout', icon: '🔭', label: 'Scout', action: { type: 'widget', id: 'scout' }, lockId: 'scout' },
      { id: 'activity', icon: '📈', label: 'Activity Stream', action: { type: 'widget', id: 'activity' }, lockId: 'activity' },
      { id: 'search-city', icon: '🌍', label: 'Search a city', action: { type: 'widget', id: 'activity' }, lockId: 'activity' },
      { id: 'highlights', icon: '✨', label: 'Highlights', action: { type: 'widget', id: 'highlights' }, lockId: 'highlights' },
      { id: 'studio', icon: '✦', label: 'Studio', action: { type: 'tab', tab: 'Studio' } },
    ],
  },
  {
    id: 'scenes',
    title: 'Live Scenes & Social',
    items: [
      { id: 'events', icon: '📅', label: 'Events', action: { type: 'widget', id: 'events' }, lockId: 'events' },
      { id: 'lovefeed', icon: '♥', label: 'Love Life Feed', action: { type: 'widget', id: 'lovefeed' }, lockId: 'lovefeed' },
      { id: 'videofeed', icon: '▶️', label: 'Personal Video Feed', action: { type: 'widget', id: 'videofeed' }, lockId: 'videofeed' },
      { id: 'dailyreels', icon: '🎬', label: 'Daily Activity Reels', action: { type: 'widget', id: 'dailyreels' }, lockId: 'dailyreels' },
      { id: 'confession', icon: '🤫', label: 'Confession Booth', action: { type: 'widget', id: 'confession' }, lockId: 'confession' },
      { id: 'live-scene', icon: '🌃', label: 'Live Scene', action: { type: 'tab', tab: 'Connections' } },
      { id: 'streaks', icon: '🔥', label: 'Shared Streaks & Activities', action: { type: 'widget', id: 'streaks' }, lockId: 'streaks' },
    ],
  },
  {
    id: 'dates',
    title: 'Dates & Blueprints',
    items: [
      { id: 'chat', icon: '💬', label: 'Communication', action: { type: 'widget', id: 'chat' }, lockId: 'chat' },
      { id: 'emoji', icon: '😊', label: 'Emoji-Only Challenge', action: { type: 'widget', id: 'emoji' }, lockId: 'emoji' },
      { id: 'voicespeed', icon: '🎙️', label: 'Blind Voice Speed Date', action: { type: 'widget', id: 'voicespeed' }, lockId: 'voicespeed' },
      { id: 'datematch', icon: '⚔️', label: 'Date Arena', action: { type: 'widget', id: 'datematch' }, lockId: 'datematch' },
      { id: 'blueprint', icon: '💞', label: 'Couple Blueprint & Financial Split Simulator', action: { type: 'widget', id: 'blueprint' }, lockId: 'blueprint' },
    ],
  },
  {
    id: 'insights',
    title: 'Insights & Progress',
    items: [
      { id: 'compatibility', icon: '🧬', label: 'Compatibility', action: { type: 'widget', id: 'compatibility' }, lockId: 'compatibility' },
      { id: 'matchhealth', icon: '💗', label: 'Match Health Bar', action: { type: 'widget', id: 'matchhealth' }, lockId: 'matchhealth' },
      { id: 'advice', icon: '💡', label: 'Dating Advice', action: { type: 'widget', id: 'advice' }, lockId: 'advice' },
      { id: 'roadmap', icon: '🗺️', label: 'My 3-Year Vision & Roadmap', action: { type: 'widget', id: 'roadmap' }, lockId: 'roadmap' },
    ],
  },
  {
    id: 'support',
    title: 'Support & Safety',
    items: [
      { id: 'safety', icon: '🛡️', label: 'Safety Shield', action: { type: 'widget', id: 'safety' }, lockId: 'safety' },
      { id: 'help', icon: '❓', label: 'Help & Concierge', action: { type: 'widget', id: 'help' }, lockId: 'help' },
      { id: 'settings', icon: '⚙️', label: 'Settings', action: { type: 'route', path: '/settings' } },
      { id: 'profile', icon: '👤', label: 'Profile', action: { type: 'tab', tab: 'Profile' } },
      { id: 'portal', icon: '🪪', label: 'App Guide portal', action: { type: 'route', path: '/guide' }, role: 'staff' },
    ],
  },
];

export default function AppNavDrawer({
  open,
  activeId,
  activeTab,
  isLocked,
  tabsLocked,
  logoutLabel,
  onClose,
  onAction,
  onLogout,
}: {
  open: boolean;
  activeId?: string | null;
  activeTab?: string | null;
  isLocked?: (id: string) => boolean;
  tabsLocked?: boolean;
  logoutLabel?: string;
  onClose: () => void;
  onAction: (action: DrawerAction) => void;
  onLogout: () => void;
}) {
  const navigate = useNavigate();
  const [openSection, setOpenSection] = useState('discover');
  const [staff, setStaff] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [topOffset, setTopOffset] = useState(56);

  useEffect(() => {
    staffAPI.me().then((me) => {
      setStaff(Boolean(me.isGuide || me.isAdmin));
      setAdmin(Boolean(me.isAdmin));
    }).catch(() => {
      setStaff(false);
      setAdmin(false);
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    const place = () => {
      const bar = document.querySelector('.app-topbar');
      setTopOffset(bar ? Math.round(bar.getBoundingClientRect().bottom) : 56);
    };
    place();
    window.addEventListener('resize', place);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  return (
    <>
      {open && <button type="button" className="app-sidebar-backdrop" aria-label="Close menu" onClick={onClose} />}
      <aside
        className={`app-sidebar ${open ? 'is-open' : ''}`}
        aria-hidden={!open}
        aria-label="Main menu"
        style={{ top: topOffset }}
      >
        <div className="app-sidebar-inner">
          {SECTIONS.map((section) => {
            const expanded = openSection === section.id;
            const items = section.items.filter((item) => item.role !== 'staff' || staff);
            return (
              <div key={section.id} className="drawer-section">
                <button
                  type="button"
                  className="drawer-section-toggle"
                  aria-expanded={expanded}
                  onClick={() => setOpenSection(expanded ? '' : section.id)}
                >
                  <span>{section.title}</span>
                  <span aria-hidden>{expanded ? '▾' : '▸'}</span>
                </button>
                {expanded && items.map((item) => {
                  const widgetLocked = Boolean(item.lockId && isLocked?.(item.lockId));
                  const tabLocked = Boolean(tabsLocked && item.action.type === 'tab' && item.action.tab !== 'Profile');
                  const locked = widgetLocked || tabLocked;
                  const widgetActive = item.action.type === 'widget' && activeId === item.action.id;
                  const tabActive = item.action.type === 'tab' && !activeId && activeTab === item.action.tab;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`app-side-item ${widgetActive || tabActive ? 'is-active' : ''}`}
                      disabled={locked}
                      title={locked ? 'In a relationship – focus on your partner' : undefined}
                      onClick={() => {
                        if (locked) return;
                        if (item.id === 'portal') {
                          navigate(admin ? '/admin' : '/guide');
                          onClose();
                          return;
                        }
                        onAction(item.action);
                        onClose();
                      }}
                    >
                      <span className="app-side-icon" aria-hidden>{item.icon}</span>
                      {item.id === 'portal' && admin ? 'Admin' : item.label}
                    </button>
                  );
                })}
              </div>
            );
          })}
          <button type="button" className="app-side-item app-side-logout" onClick={onLogout}>
            <span className="app-side-icon" aria-hidden>↩</span>
            {logoutLabel || 'Logout'}
          </button>
        </div>
      </aside>
    </>
  );
}
