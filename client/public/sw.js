/* eslint-disable no-restricted-globals */
self.addEventListener('push', (event) => {
  let payload = { title: 'Hook Up', body: '', vibrate: '0', silent: '0', type: '', otherUserId: '' };
  try {
    const text = event.data ? event.data.text() : '{}';
    const data = JSON.parse(text);
    payload = {
      title: data.title || 'Hook Up',
      body: data.body || '',
      vibrate: data.vibrate === '1' || data.vibrate === true ? '1' : '0',
      silent: data.silent === '1' || data.silent === true ? '1' : '0',
      type: data.type || '',
      otherUserId: data.otherUserId || '',
    };
  } catch {
    /* ignore */
  }

  const silent = payload.silent === '1';
  // Slight phone vibration when allowed
  const vibratePattern = !silent && payload.vibrate === '1'
    ? (payload.type === 'match_health_alarm' ? [400, 120, 400, 120, 400, 120, 600] : [90, 50, 90, 50, 110])
    : undefined;
  const tag =
    payload.type === 'chat_disinterest'
      ? `disinterest-${Date.now()}`
      : payload.type === 'texting_help_sos'
        ? `texting-sos-${Date.now()}`
        : payload.type === 'new_interest' || payload.type === 'buzz_incoming'
          ? `interest-${Date.now()}`
          : payload.type === 'buzz_match' || payload.type === 'buzz_accepted'
            ? `match-${Date.now()}`
            : payload.type === 'match_health_alarm'
              ? 'match-health-alarm'
              : `hookup-${Date.now()}`;

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body || undefined,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag,
      renotify: true,
      silent,
      vibrate: vibratePattern,
      data: {
        url: payload.type === 'chat_disinterest' && payload.otherUserId
          ? `/home?open=chat&disinterest=1&other=${encodeURIComponent(payload.otherUserId)}`
          : payload.type === 'texting_help_sos' || payload.type === 'buzz_incoming'
            ? '/home'
            : payload.type === 'match_health_alarm'
              ? '/dashboard'
              : '/',
        type: payload.type,
      },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url && 'focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});
