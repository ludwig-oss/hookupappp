import { useEffect, useMemo, useState } from 'react';
import { videoDiscoveryAPI, type VideoFeedPost, type VideoFeedState, type VideoKind } from '../../api/videoDiscovery';
import { prepareAndUploadFile } from '../../lib/uploadMedia';
import './VideoDiscovery.css';

export default function VideoFeedPanel({ onOpenChat }: { onOpenChat: (userId: string, name?: string) => void }) {
  const [data, setData] = useState<VideoFeedState | null>(null);
  const [mode, setMode] = useState<VideoKind | null>(null);
  const [error, setError] = useState('');
  const [active, setActive] = useState<VideoFeedPost | null>(null);
  const [ended, setEnded] = useState(false);
  const [comment, setComment] = useState('');
  const [replyTo, setReplyTo] = useState<{ id: string; userName: string } | null>(null);
  const [caption, setCaption] = useState('');
  const [narration, setNarration] = useState('');
  const [kind, setKind] = useState<VideoKind>('personal');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [overridePrompt, setOverridePrompt] = useState<{ userId: string; name: string } | null>(null);

  const load = (nextMode?: VideoKind) => {
    videoDiscoveryAPI.feed(nextMode).then((next) => {
      setData(next);
      setMode(next.mode);
      setKind(next.mode);
      setError('');
    }).catch(() => setError('Could not load the video feed.'));
  };

  useEffect(() => {
    load();
  }, []);

  const posts = data?.posts || [];
  const nested = useMemo(() => {
    const comments = active?.comments || [];
    const byParent = new Map<string, typeof comments>();
    for (const item of comments) {
      if (!item.replyToId) continue;
      const list = byParent.get(item.replyToId) || [];
      list.push(item);
      byParent.set(item.replyToId, list);
    }
    const collect = (id: string): typeof comments => {
      const kids = byParent.get(id) || [];
      return kids.flatMap((kid) => [kid, ...collect(kid.id)]);
    };
    return comments.filter((item) => !item.replyToId).map((root) => ({ root, replies: collect(root.id) }));
  }, [active]);

  const openVideo = async (post: VideoFeedPost) => {
    setEnded(false);
    setReplyTo(null);
    setComment('');
    const fresh = await videoDiscoveryAPI.watch(post.id).catch(() => post);
    setActive(fresh);
  };

  const sendComment = async () => {
    if (!active || !comment.trim()) return;
    const next = await videoDiscoveryAPI.comment(active.id, comment.trim(), replyTo?.id || null);
    setActive(next);
    setComment('');
    setReplyTo(null);
  };

  const decide = async (action: 'chat' | 'reject') => {
    if (!active) return;
    const result = await videoDiscoveryAPI.decide(active.id, action);
    setActive(result.post);
    if (result.override) {
      setOverridePrompt({ userId: result.override.userId, name: result.override.name });
    }
    if (action === 'chat' && result.chatUserId) {
      onOpenChat(result.chatUserId, active.author.name);
    }
    load(mode || undefined);
  };

  const publish = async (file: File | null) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const mediaUrl = await prepareAndUploadFile(file, 'posts');
      await videoDiscoveryAPI.post({
        kind,
        mediaUrl,
        caption,
        narration,
        selfieConfirmed: confirmed,
      });
      setCaption('');
      setNarration('');
      setConfirmed(false);
      load(mode || undefined);
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(message || (err instanceof Error ? err.message : 'Could not post that video.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="video-discovery" aria-label="Personal video feed">
      <h2>Personal Video Feed</h2>
      <p className="video-meta">Only videos of you and your daily activities. Click a thumbnail to watch, then comment or reply.</p>
      {data?.goalsFeatured && (
        <div className="video-mode-banner">Life, Goals & Dreams mode is featured. Narrated videos about daily life, dreams, and goals are up first.</div>
      )}
      {!overridePrompt && data?.override && (
        <div className="give-chance-banner">
          Give it a chance — we paired you with a high-compatibility match after a few skips.
          <div className="video-actions">
            <button type="button" onClick={() => onOpenChat(data.override!.userId)}>Open chat</button>
          </div>
        </div>
      )}
      {overridePrompt && (
        <div className="give-chance-banner">
          Give it a chance — we paired you with {overridePrompt.name} after a few skips.
          <div className="video-actions">
            <button type="button" onClick={() => onOpenChat(overridePrompt.userId, overridePrompt.name)}>Open chat</button>
          </div>
        </div>
      )}
      {error && <p className="video-meta">{error}</p>}

      <div className="video-actions">
        <button type="button" className={mode === 'personal' ? '' : 'ghost'} onClick={() => load('personal')}>Daily life</button>
        <button type="button" className={mode === 'goals' ? '' : 'ghost'} onClick={() => load('goals')}>Life, Goals & Dreams</button>
      </div>

      <div className="video-feed-grid">
        {posts.map((post) => (
          <button key={post.id} type="button" className="video-card" onClick={() => void openVideo(post)}>
            <video className="video-thumb" src={post.mediaUrl} muted playsInline preload="metadata" />
            <div className="video-card-body">
              <strong>{post.author.name}</strong>
              <p className="video-meta">{post.caption}</p>
              <p className="video-meta">{post.commentCount} comments</p>
            </div>
          </button>
        ))}
      </div>
      {posts.length === 0 && <p className="video-meta">No videos in this mode yet. Post the first clip of your day.</p>}

      <h2 style={{ marginTop: 16 }}>Post a video of you</h2>
      <div className="video-compose">
        <button type="button" className={kind === 'personal' ? '' : 'ghost'} onClick={() => setKind('personal')}>Daily activity</button>
        <button type="button" className={kind === 'goals' ? '' : 'ghost'} onClick={() => setKind('goals')}>Narrated goals</button>
      </div>
      <textarea value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Caption this clip" rows={2} />
      {kind === 'goals' && (
        <textarea value={narration} onChange={(e) => setNarration(e.target.value)} placeholder="Narrate your life, dreams, and goals" rows={3} />
      )}
      <label className="video-meta" style={{ display: 'block', marginTop: 8 }}>
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> This video is of me and my daily activity. No reposts.
      </label>
      <input type="file" accept="video/*" disabled={busy} onChange={(e) => void publish(e.target.files?.[0] || null)} />

      {active && (
        <div className="video-watch-modal" role="dialog" aria-label="Watch video">
          <div className="video-watch-panel">
            <video src={active.mediaUrl} controls autoPlay onEnded={() => setEnded(true)} />
            <h2 style={{ marginTop: 10 }}>{active.author.name}</h2>
            <p className="video-meta">{active.caption}</p>
            {active.narration && <p className="video-meta">{active.narration}</p>}
            {ended && (
              <div className="video-mode-banner">
                Want to start chatting?
                <div className="video-actions">
                  <button type="button" onClick={() => void decide('chat')}>Start chatting</button>
                  <button type="button" className="ghost" data-potential-pass={active.userId} onClick={() => void decide('reject')}>Not now</button>
                </div>
              </div>
            )}
            <div className="video-actions">
              <button type="button" className="ghost" onClick={() => setActive(null)}>Close</button>
            </div>
            <h2 style={{ marginTop: 12 }}>Comments</h2>
            {nested.map(({ root, replies }) => (
              <div key={root.id}>
                <div className="video-comment">
                  <strong>{root.userName}</strong>: {root.content}
                  <button type="button" className="ghost" onClick={() => setReplyTo({ id: root.id, userName: root.userName })}>Reply</button>
                </div>
                {replies.map((reply) => (
                  <div key={reply.id} className="video-comment is-reply">
                    <strong>{reply.userName}</strong>
                    {reply.replyToUserName ? ` → ${reply.replyToUserName}` : ''}: {reply.content}
                  </div>
                ))}
              </div>
            ))}
            {replyTo && <p className="video-meta">Replying to {replyTo.userName}</p>}
            <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder={replyTo ? `Reply to ${replyTo.userName}` : 'Add a comment'} />
            <div className="video-actions">
              <button type="button" onClick={() => void sendComment()}>Post comment</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
