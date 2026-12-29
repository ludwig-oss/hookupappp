import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import axios from 'axios';
import { API_BASE } from '../api/config';
import SettingsWidgetFull from '../components/widgets/SettingsWidgetFull';
import FeaturePulseCard from '../components/FeaturePulseCard';
import SecurityHardeningPanel from '../components/SecurityHardeningPanel';
import CirclePrivacyPanel from '../components/CirclePrivacyPanel';
import { staffAPI } from '../api/pulse';
import { useTranslation } from '../context/LanguageContext';
import './Dashboard.css';

const Settings = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const fromHelp = !!(location.state as { fromHelp?: boolean } | null)?.fromHelp;
  const [isAdmin, setIsAdmin] = useState(false);
  const [isGuide, setIsGuide] = useState(false);

  useEffect(() => {
    axios
      .get(`${API_BASE}/api/safety/is-admin`)
      .then((r) => setIsAdmin(!!r.data.isAdmin))
      .catch(() => setIsAdmin(false));
    staffAPI.me()
      .then((me) => {
        setIsAdmin((prev) => prev || me.isAdmin);
        setIsGuide(me.isGuide);
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="dashboard-container">
      <div className="stars-background" aria-hidden>
        <div className="love-bg-hearts" />
        <div className="love-bg-float">
          <span className="love-float-1">👼</span>
          <span className="love-float-2">💘</span>
          <span className="love-float-3">💑</span>
          <span className="love-float-4">💏</span>
          <span className="love-float-5">💘</span>
          <span className="love-float-6">👫</span>
          <span className="love-float-7">❤️</span>
          <span className="love-float-8">💕</span>
        </div>
      </div>
      <div className="dashboard-top-nav">
        {fromHelp && (
          <Link to="/home" state={{ openWidget: 'help' }} className="dashboard-back-link">← {t('backToHelp')}</Link>
        )}
        <Link to="/home" className="dashboard-back-link">← {t('backToHome')}</Link>
        <Link to="/profile" className="dashboard-back-link">👤 {t('profile')}</Link>
        <Link to="/home" state={{ openWidget: 'help' }} className="dashboard-back-link">Help & Concierge</Link>
        {isAdmin && (
          <Link to="/admin" className="dashboard-back-link" style={{ color: '#fbbf24' }}>
            Admin
          </Link>
        )}
        {isGuide && (
          <Link to="/guide" className="dashboard-back-link" style={{ color: '#86efac' }}>
            Guide portal
          </Link>
        )}
      </div>
      <div className="holographic-panel left-panel" style={{ maxWidth: '720px', margin: '0 auto' }}>
        <SettingsWidgetFull />
        <SecurityHardeningPanel />
        <CirclePrivacyPanel />
        <div style={{ marginTop: 16 }}>
          <h3>Suggest a Feature</h3>
          <FeaturePulseCard forceOpen />
        </div>
      </div>
    </div>
  );
};

export default Settings;
