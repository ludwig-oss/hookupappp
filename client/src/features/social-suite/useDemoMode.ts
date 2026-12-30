import { useEffect, useState } from 'react';
import { isDemoMode, subscribeDemo } from './demoMode';

export function useDemoMode(): boolean {
  const [on, setOn] = useState(isDemoMode());
  useEffect(() => subscribeDemo(() => setOn(isDemoMode())), []);
  return on;
}
