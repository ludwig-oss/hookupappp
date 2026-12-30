import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import DemoBanner from './DemoBanner';
import './socialSuite.css';

export default function SocialSuiteShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="social-suite-page">
      <DemoBanner />
      <div className="social-suite-top">
        <h1>{title}</h1>
        <Link to="/dashboard" className="social-suite-back">Back to Home</Link>
      </div>
      {children}
    </div>
  );
}
