import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import DailyMomentumBar from '../../components/DailyMomentumBar';
import DemoBanner from './DemoBanner';
import './socialSuite.css';

export default function SocialSuiteShell({ title, children }: { title: string; children: ReactNode }) {
  const navigate = useNavigate();
  return (
    <div className="social-suite-page">
      <DemoBanner />
      <div className="social-suite-top">
        <h1>{title}</h1>
        <DailyMomentumBar compact onOpen={() => navigate('/profile')} />
        <Link to="/dashboard" className="social-suite-back">Back to Home</Link>
      </div>
      {children}
    </div>
  );
}
