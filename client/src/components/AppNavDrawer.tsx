import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { staffAPI } from '../api/pulse';
import './AppNavDrawer.css';

export type DrawerAction =
  | { type: 'widget'; id: string }
  | { type: 'tab'; tab: 'Studio' | 'Connections' | 'Feed' | 'Communications' | 'Profile' }
  | { type: 'route'; path: string }
  | { type: 'connections' };

type Item = { id: string; label: string; action: DrawerAction; role?: 'staff' };

const SECTIONS: Array<{ id: string; title: string; items: Item[] }> = [
  {
    id: 'discover',
    title: 'Discover & Connect',
    items: [
      { id: 'feed', label: 'Main Discovery Feed', action: { type: 'widget', id: 'connections' } },
      { id: 'vibe', label: 'Vibe Radio Search', action: { type: 'widget', id: 'connections' } },
      { id: 'dj', label: 'Matchmaker DJ', action: { type: 'widget', id: 'connections' } },
      { id: 'nearby', label: 'Your Type Nearby Radar', action: { type: 'tab', tab: 'Connections' } },
    ],
  },
  {
    id: 'scenes',
    title: 'Live Scenes & Social',
    items: [
      { id: 'nightlife', label: 'Club & Nightlife Challenges', action: { type: 'tab', tab: 'Connections' } },
      { id: 'campus', label: 'Study & Campus Mode', action: { type: 'tab', tab: 'Connections' } },
      { id: 'gym', label: 'Gym & Workout Partners', action: { type: 'widget', id: 'connections' } },
      { id: 'growth', label: 'Growth & Goal Allies (Friends)', action: { type: 'widget', id: 'connections' } },
    ],
  },
  {
    id: 'dates',
    title: 'Dates & Blueprints',
    items: [
      { id: 'chats', label: 'Active Chats (5-Slot Limit)', action: { type: 'widget', id: 'chat' } },
      { id: 'safety', label: 'Date Invites & Safety Toolkit', action: { type: 'widget', id: 'safety' } },
      { id: 'blueprint', label: 'Couple Blueprint & Future Simulator', action: { type: 'widget', id: 'blueprint' } },
    ],
  },
  {
    id: 'insights',
    title: 'Insights & Progress',
    items: [
      { id: 'momentum', label: 'Daily Momentum Streak', action: { type: 'tab', tab: 'Connections' } },
      { id: 'recap', label: 'Monthly & Year-End Recap', action: { type: 'tab', tab: 'Feed' } },
      { id: 'roadmap', label: 'My Ambition Roadmap', action: { type: 'widget', id: 'roadmap' } },
    ],
  },
  {
    id: 'support',
    title: 'Support & Safety',
    items: [
      { id: 'help', label: 'AI Concierge Chat', action: { type: 'widget', id: 'help' } },
      { id: 'feature', label: 'Suggest a Feature', action: { type: 'route', path: '/settings' } },
      { id: 'portal', label: 'Guide / Admin Portal', action: { type: 'route', path: '/guide' }, role: 'staff' },
      { id: 'account', label: 'Account, Privacy & Pause/Delete', action: { type: 'route', path: '/settings' } },
    ],
  },
];

export default function AppNavDrawer({
  open,
  activeId,
  onClose,
  onAction,
  onLogout,
}: {
  open: boolean;
  activeId?: string | null;
  onClose: () => void;
  onAction: (action: DrawerAction) => void;
  onLogout: () => void;
}) {
  const navigate = useNavigate();
  const [openSection, setOpenSection] = useState('discover');
  const [staff, setStaff] = useState(false);
  const [admin, setAdmin] = useState(false);

  useEffect(() => {
    staffAPI.me().then((me) => {
      setStaff(Boolean(me.isGuide || me.isAdmin));
      setAdmin(Boolean(me.isAdmin));
    }).catch(() => {
      setStaff(false);
      setAdmin(false);
    });
  }, []);

  return (
    <>
      {open && <button type="button" className="app-sidebar-backdrop" aria-label="Close menu" onClick={onClose} />}
      <aside className={`app-sidebar ${open ? 'is-open' : ''}`} aria-hidden={!open}>
        <div className="app-sidebar-inner">
          {SECTIONS.map((section) => {
            const expanded = openSection === section.id;
            return (
              <div key={section.id} className="drawer-section">
                <button
                  type="button"
                  className="drawer-section-toggle"
                  aria-expanded={expanded}
                  onClick={() => setOpenSection(expanded ? '' : section.id)}
                >
                  {section.title}
                  <span aria-hidden>{expanded ? '▾' : '▸'}</span>
                </button>
                {expanded && section.items.filter((item) => item.role !== 'staff' || staff).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`app-side-item ${activeId === item.id || activeId === (item.action.type === 'widget' ? item.action.id : '') ? 'is-active' : ''}`}
                    onClick={() => {
                      if (item.id === 'portal') {
                        navigate(admin ? '/admin' : '/guide');
                        onClose();
                        return;
                      }
                      onAction(item.action);
                      onClose();
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            );
          })}
          <button type="button" className="app-side-item app-side-logout" onClick={onLogout}>
            Log out
          </button>
        </div>
      </aside>
    </>
  );
}
