import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { WrappedStats } from '../../api/wrapped';
import { shareOrDownloadCard } from './shareCard';
import './WrappedStory.css';

type Slide = {
  id: string;
  kicker: string;
  title: string;
  body?: string;
  metric?: string;
  detail?: string;
  gradient: string;
};

const SLIDE_MS = 5200;

function formatDistance(meters: number | null): string {
  if (meters == null) return 'Nearby';
  if (meters < 1000) return `${meters} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function buildSlides(stats: WrappedStats): Slide[] {
  const slides: Slide[] = [
    {
      id: 'intro',
      kicker: 'Hook Up Wrapped',
      title: stats.label,
      body: 'Your dating season, told in a few bright frames.',
      gradient: 'linear-gradient(160deg, #3b0a24 0%, #7a1848 48%, #1a0a28 100%)',
    },
    {
      id: 'swipes',
      kicker: 'Profiles in orbit',
      title: String(stats.profiles.viewed),
      metric: 'profiles viewed',
      body: `${stats.profiles.rightSwipes} right · ${stats.profiles.leftSwipes} left`,
      detail: `${stats.profiles.selectivityPercent}% selectivity`,
      gradient: 'linear-gradient(160deg, #4a1028 0%, #c2185b 50%, #2a0a1e 100%)',
    },
    {
      id: 'matches',
      kicker: 'Mutual sparks',
      title: String(stats.matches.total),
      metric: 'matches',
      detail: `${stats.matches.matchRatePercent}% match rate`,
      gradient: 'linear-gradient(160deg, #2a0a28 0%, #8e2458 52%, #120814 100%)',
    },
    {
      id: 'messages',
      kicker: 'Conversations',
      title: String(stats.messaging.sent + stats.messaging.received),
      metric: 'messages exchanged',
      body: `${stats.messaging.sent} sent · ${stats.messaging.received} received`,
      detail: `${stats.messaging.uniqueUsers} people · longest thread ${stats.messaging.longestThreadCount}`,
      gradient: 'linear-gradient(160deg, #1a1030 0%, #6d2b6f 50%, #1a0a18 100%)',
    },
    {
      id: 'peak',
      kicker: 'Peak activity',
      title: stats.peak.vibeLabel,
      metric: stats.peak.dayOfWeek,
      detail: stats.peak.timeLabel,
      gradient: 'linear-gradient(160deg, #12081c 0%, #3d1a5c 50%, #2a0a1e 100%)',
    },
  ];

  if (stats.proximity.available) {
    slides.push({
      id: 'proximity',
      kicker: 'Crossed paths',
      title: String(stats.proximity.crossedPaths),
      metric: 'nearby overlaps',
      body:
        stats.proximity.nearestMatchMeters != null
          ? `Nearest match ${formatDistance(stats.proximity.nearestMatchMeters)}`
          : undefined,
      detail: stats.proximity.eventsJoined ? `${stats.proximity.eventsJoined} events joined` : undefined,
      gradient: 'linear-gradient(160deg, #0f1a24 0%, #7a1848 55%, #1a0a18 100%)',
    });
  }

  slides.push(
    {
      id: 'persona',
      kicker: 'Your dating persona',
      title: `${stats.persona.emoji} ${stats.persona.name}`,
      body: stats.persona.tagline,
      gradient: 'linear-gradient(160deg, #3b0a24 0%, #ff4d8d 42%, #2a0a28 100%)',
    },
    {
      id: 'summary',
      kicker: 'Share the vibe',
      title: stats.persona.name,
      body: stats.share.lines.join(' · '),
      detail: 'Names and private chats stay hidden.',
      gradient: 'linear-gradient(160deg, #1a0a12 0%, #5c1638 50%, #120814 100%)',
    }
  );

  return slides;
}

type Props = {
  stats: WrappedStats;
  onClose: () => void;
};

export default function WrappedStory({ stats, onClose }: Props) {
  const slides = useMemo(() => buildSlides(stats), [stats]);
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [shareState, setShareState] = useState('');
  const startRef = useRef(Date.now());
  const slide = slides[index];

  const go = useCallback(
    (next: number) => {
      if (next < 0) return;
      if (next >= slides.length) {
        onClose();
        return;
      }
      setIndex(next);
      setProgress(0);
      startRef.current = Date.now();
    },
    [onClose, slides.length]
  );

  useEffect(() => {
    if (paused) return;
    startRef.current = Date.now() - progress * SLIDE_MS;
    const id = window.setInterval(() => {
      const elapsed = Date.now() - startRef.current;
      const next = Math.min(1, elapsed / SLIDE_MS);
      setProgress(next);
      if (next >= 1 && index < slides.length - 1) go(index + 1);
    }, 50);
    return () => window.clearInterval(id);
  }, [go, index, paused, slides.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(index + 1);
      if (e.key === 'ArrowLeft') go(index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, index, onClose]);

  const onShare = async () => {
    try {
      const result = await shareOrDownloadCard(stats);
      setShareState(result === 'shared' ? 'Shared' : 'Saved to your device');
    } catch {
      setShareState('Could not create the card');
    }
  };

  return createPortal(
    <div className="wrapped-story" role="dialog" aria-modal="true" aria-label={stats.label}>
      <div className="wrapped-story-progress" aria-hidden>
        {slides.map((s, i) => (
          <span key={s.id} className="wrapped-story-track">
            <span
              className="wrapped-story-fill"
              style={{ width: i < index ? '100%' : i === index ? `${progress * 100}%` : '0%' }}
            />
          </span>
        ))}
      </div>

      <button type="button" className="wrapped-story-close" onClick={onClose} aria-label="Close Wrapped">
        ×
      </button>

      <div
        className="wrapped-story-stage"
        style={{ background: slide.gradient }}
        onPointerDown={() => setPaused(true)}
        onPointerUp={() => setPaused(false)}
        onPointerLeave={() => setPaused(false)}
      >
        <button type="button" className="wrapped-story-hit left" aria-label="Previous slide" onClick={() => go(index - 1)} />
        <button type="button" className="wrapped-story-hit right" aria-label="Next slide" onClick={() => go(index + 1)} />

        <div key={slide.id} className="wrapped-story-slide">
          <p className="wrapped-story-kicker">{slide.kicker}</p>
          <h2 className="wrapped-story-title">{slide.title}</h2>
          {slide.metric && <p className="wrapped-story-metric">{slide.metric}</p>}
          {slide.body && <p className="wrapped-story-body">{slide.body}</p>}
          {slide.detail && <p className="wrapped-story-detail">{slide.detail}</p>}
          {slide.id === 'summary' && (
            <button type="button" className="wrapped-story-share" onClick={onShare}>
              Share Card
            </button>
          )}
          {shareState && slide.id === 'summary' && <p className="wrapped-story-share-state">{shareState}</p>}
        </div>
      </div>
    </div>,
    document.body
  );
}
