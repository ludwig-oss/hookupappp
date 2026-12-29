import { useState } from 'react';
import { supportAPI, type ReviewSentiment } from '../api/support';
import './ReviewGateModal.css';

interface ReviewGateModalProps {
  open: boolean;
  appName?: string;
  onClose: () => void;
  onOpenSupport: (preload: string) => void;
}

export default function ReviewGateModal({ open, appName = 'Hook Up', onClose, onOpenSupport }: ReviewGateModalProps) {
  const [step, setStep] = useState<'ask' | 'store' | 'feedback'>('ask');
  const [sentiment, setSentiment] = useState<ReviewSentiment | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [storeUrls, setStoreUrls] = useState<{ ios: string; android: string }>({ ios: '', android: '' });

  if (!open) return null;

  const pick = async (next: ReviewSentiment) => {
    setBusy(true);
    setError('');
    setSentiment(next);
    try {
      const result = await supportAPI.sentiment(next);
      if (result.path === 'store') {
        setStoreUrls(result.storeUrls || { ios: '', android: '' });
        setStep('store');
        const native = (window as Window & { HookUpNative?: { requestReview?: () => void } }).HookUpNative;
        if (native?.requestReview) native.requestReview();
      } else {
        setStep('feedback');
      }
    } catch (e: any) {
      setError(e.response?.data?.error || 'Could not save that');
    } finally {
      setBusy(false);
    }
  };

  const openStore = async () => {
    const ua = navigator.userAgent || '';
    const url = /iphone|ipad|ipod/i.test(ua) ? storeUrls.ios : /android/i.test(ua) ? storeUrls.android : storeUrls.ios || storeUrls.android;
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
    await supportAPI.storeDone().catch(() => undefined);
    onClose();
  };

  const sendFeedback = async (toChat: boolean) => {
    setBusy(true);
    setError('');
    try {
      if (note.trim() && sentiment) await supportAPI.feedback(note.trim(), sentiment);
      if (toChat) onOpenSupport(note.trim() || 'Something in the app needs work.');
      else onClose();
    } catch (e: any) {
      setError(e.response?.data?.error || 'Could not send feedback');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="review-gate-overlay" role="dialog" aria-modal="true" aria-labelledby="review-gate-title">
      <div className="review-gate-card">
        {step === 'ask' && (
          <>
            <h2 id="review-gate-title">How's your experience on {appName} so far?</h2>
            <p>A quick tap is enough. This stays private unless you choose to leave a store review.</p>
            <div className="review-gate-choices">
              <button type="button" disabled={busy} onClick={() => void pick('loving')}>😍 Loving it</button>
              <button type="button" disabled={busy} onClick={() => void pick('okay')}>🙂 It's okay</button>
              <button type="button" disabled={busy} onClick={() => void pick('needs_work')}>😕 Needs work</button>
            </div>
          </>
        )}
        {step === 'store' && (
          <>
            <h2 id="review-gate-title">That means a lot</h2>
            <p>If you have a minute, a store review helps other people find {appName}.</p>
            <div className="review-gate-actions">
              <button type="button" className="review-gate-primary" onClick={() => void openStore()}>
                Leave a review
              </button>
              <button type="button" onClick={onClose}>Not now</button>
            </div>
          </>
        )}
        {step === 'feedback' && (
          <>
            <h2 id="review-gate-title">Want to tell us what happened?</h2>
            <p>This stays private. We will not send you to the public store.</p>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={4}
              placeholder="What should we fix or make easier?"
            />
            <div className="review-gate-actions">
              <button type="button" className="review-gate-primary" disabled={busy} onClick={() => void sendFeedback(true)}>
                Talk to Concierge
              </button>
              <button type="button" disabled={busy} onClick={() => void sendFeedback(false)}>
                Send privately
              </button>
            </div>
          </>
        )}
        {error && <p className="review-gate-error">{error}</p>}
        {step === 'ask' && (
          <button type="button" className="review-gate-skip" onClick={onClose}>
            Not now
          </button>
        )}
      </div>
    </div>
  );
}
