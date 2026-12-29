import { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import { chatAPI } from '../api/chat';
import { circleHubAPI } from '../api/circleHub';
import './CircleHub.css';

const STARTERS = [
  { label: 'Set a Shared 7-Day Goal', text: 'Want to set a shared 7-day goal and check in with each other?' },
  { label: 'Ask About Their Experience', text: 'I would love to hear how you got started with this goal.' },
  { label: 'Plan a Study / Coffee / Workout Session', text: 'Would you like to plan a short study, coffee, or workout session?' },
];

export default function GrowthIcebreakerBar({ otherUserId }: { otherUserId: string }) {
  const { user } = useContext(AuthContext);
  const [show, setShow] = useState(false);

  useEffect(() => {
    circleHubAPI.status().then((status) => {
      setShow(status.connectionMode === 'growth' || status.connectionMode === 'both');
    }).catch(() => setShow(false));
  }, []);

  if (!user?.id || !show) return null;
  return (
    <div className="growth-icebreakers">
      {STARTERS.map((item) => (
        <button
          key={item.label}
          type="button"
          onClick={() => {
            void chatAPI.sendMessage(otherUserId, item.text, String(user.id)).catch(() => undefined);
          }}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
