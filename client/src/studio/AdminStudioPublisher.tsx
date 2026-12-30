import { useMemo, useState } from 'react';
import { compressImageFile } from '../lib/compressImage';
import { compressVideoFile, isProbablyImageFile, isProbablyVideoFile } from '../lib/compressVideo';
import {
  studioMediaAPI,
  uploadStudioFile,
  type StudioFeatureTag,
  type StudioMediaItem,
} from '../api/studioMedia';

const FEATURES: Array<{ id: StudioFeatureTag; label: string }> = [
  { id: 'prompt', label: 'Prompt template' },
  { id: 'challenge', label: 'Dance / vibe challenge' },
  { id: 'profile', label: 'Profile sticker / background' },
  { id: 'conversation', label: 'Conversation starter' },
];

const VIBES = ['Soft', 'Bold', 'Night', 'Day', 'Dance', 'Glow', 'Casual'];

const ACCEPT = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov';

export default function AdminStudioPublisher({
  items,
  onChanged,
}: {
  items: StudioMediaItem[];
  onChanged: () => Promise<void> | void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [vibeTag, setVibeTag] = useState('Soft');
  const [featureTag, setFeatureTag] = useState<StudioFeatureTag>('prompt');
  const [publishImmediately, setPublishImmediately] = useState(true);
  const [pinToTop, setPinToTop] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  const previewKind = useMemo(() => {
    if (!file) return null;
    if (isProbablyVideoFile(file)) return 'video';
    return 'image';
  }, [file]);

  const pickFile = (next: File | null) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(next);
    setPreviewUrl(next ? URL.createObjectURL(next) : null);
  };

  const publish = async () => {
    if (!file) {
      setStatus('Choose a picture or video first.');
      return;
    }
    setBusy(true);
    setStatus('Preparing…');
    try {
      let blob: Blob = file;
      if (isProbablyImageFile(file)) {
        blob = await compressImageFile(file, 1280, 0.82);
      } else if (isProbablyVideoFile(file)) {
        blob = await compressVideoFile(file, { maxDurationSec: 180 });
      } else {
        throw new Error('Upload a JPG, PNG, WebP, MP4, WebM, or MOV file.');
      }
      setStatus('Uploading…');
      const uploaded = await uploadStudioFile(blob);
      await studioMediaAPI.publish({
        mediaUrl: uploaded.url,
        mediaType: uploaded.mediaType,
        thumbnailUrl: uploaded.thumbnailUrl,
        title: title.trim() || (uploaded.mediaType === 'VIDEO' ? 'Studio clip' : 'Studio look'),
        caption: caption.trim(),
        featureTag,
        vibeTag,
        isPinned: pinToTop,
        publishImmediately,
      });
      pickFile(null);
      setTitle('');
      setCaption('');
      setPinToTop(false);
      setStatus(publishImmediately ? 'Published to the Studio feed.' : 'Saved as archived.');
      await onChanged();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not publish.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="studio-publisher" aria-label="Admin Studio Publisher">
      <h2>Admin Studio Publisher</h2>
      <p>Upload pictures and videos that appear in the Studio feed for everyone.</p>
      <div className="studio-publisher-grid">
        <label className="studio-preview">
          {previewUrl && previewKind === 'image' ? <img src={previewUrl} alt="Preview" /> : null}
          {previewUrl && previewKind === 'video' ? (
            <video src={previewUrl} muted playsInline controls />
          ) : null}
          {!previewUrl ? <span>Instant preview</span> : null}
          <input
            type="file"
            accept={ACCEPT}
            hidden
            onChange={(e) => pickFile(e.target.files?.[0] || null)}
          />
        </label>
        <div className="studio-fields">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" maxLength={200} />
          <textarea value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Caption" rows={2} maxLength={500} />
          <select value={vibeTag} onChange={(e) => setVibeTag(e.target.value)}>
            {VIBES.map((vibe) => (
              <option key={vibe} value={vibe}>{vibe}</option>
            ))}
          </select>
          <select value={featureTag} onChange={(e) => setFeatureTag(e.target.value as StudioFeatureTag)}>
            {FEATURES.map((feature) => (
              <option key={feature.id} value={feature.id}>{feature.label}</option>
            ))}
          </select>
          <div className="studio-toggles">
            <label>
              <input type="checkbox" checked={publishImmediately} onChange={(e) => setPublishImmediately(e.target.checked)} />
              Publish immediately
            </label>
            <label>
              <input type="checkbox" checked={pinToTop} onChange={(e) => setPinToTop(e.target.checked)} />
              Pin to top
            </label>
          </div>
          <div className="studio-actions">
            <button type="button" className="studio-btn" disabled={busy} onClick={() => void publish()}>
              {busy ? 'Publishing…' : 'Publish to Studio'}
            </button>
          </div>
          {status ? <p className="studio-status">{status}</p> : null}
        </div>
      </div>
      {items.length ? (
        <div className="studio-admin-row" style={{ marginTop: 12 }}>
          {items.map((item) => (
            <div key={item.id} className="studio-card" style={{ minWidth: 160, maxWidth: 200 }}>
              <div className="studio-card-body">
                <strong>{item.title || 'Untitled'}</strong>
                <span className="studio-card-meta">{item.isActive ? 'Live' : 'Archived'}{item.isPinned ? ' · Pinned' : ''}</span>
                <div className="studio-card-actions">
                  <button
                    type="button"
                    className="studio-btn secondary"
                    onClick={() => void studioMediaAPI.patch(item.id, { isPinned: !item.isPinned }).then(() => onChanged())}
                  >
                    {item.isPinned ? 'Unpin' : 'Pin'}
                  </button>
                  <button
                    type="button"
                    className="studio-btn secondary"
                    onClick={() => void studioMediaAPI.patch(item.id, { isActive: !item.isActive }).then(() => onChanged())}
                  >
                    {item.isActive ? 'Archive' : 'Restore'}
                  </button>
                  <button
                    type="button"
                    className="studio-btn danger"
                    onClick={() => void studioMediaAPI.remove(item.id).then(() => onChanged())}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
