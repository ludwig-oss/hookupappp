import { useEffect } from 'react';
import { circleHubAPI } from '../api/circleHub';

export default function ComfortViewBoot() {
  useEffect(() => {
    circleHubAPI.status().then((status) => {
      const on = Boolean(status.comfortViewEnabled);
      document.documentElement.classList.toggle('comfort-view', on);
      if (status.comfortViewSuggested) {
        document.documentElement.classList.add('comfort-view-suggested');
      }
    }).catch(() => undefined);
  }, []);
  return null;
}
