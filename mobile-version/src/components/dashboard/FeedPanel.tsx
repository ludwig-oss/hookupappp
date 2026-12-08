import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { postsAPI, type DatingPost, type FeedMode } from '../../api/posts';
import { formatAxiosError } from '../../lib/apiError';
import { pickAndUploadPostMedia } from '../../lib/uploadMedia';
import { Field, Hint, NeonButton, Notice, PanelTitle, StageFrame, shell } from './chrome';
import { isVideoMedia, PostMedia } from './PostMedia';
import { UgcSafetyActions } from '../UgcSafetyActions';

const MODES: Array<{ id: FeedMode; label: string }> = [
  { id: 'for_you', label: 'For You' },
  { id: 'photos', label: 'Photos' },
  { id: 'videos', label: 'Videos' },
  { id: 'saved', label: 'Saved' },
];

const BANNER = 'Strictly dating, relationship & marriage content only. To inform, warn & educate.';

export function FeedPanel({ onShare }: { onShare: () => void }) {
  const [mode, setMode] = useState<FeedMode>('for_you');
  const [posts, setPosts] = useState<DatingPost[]>([]);
  const [draft, setDraft] = useState('');
  const [composing, setComposing] = useState(false);
  const [posting, setPosting] = useState(false);
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [comments, setComments] = useState<Record<string, string>>({});

  const load = useCallback(async (next: FeedMode, quiet = false) => {
    if (!quiet) {
      setLoading(true);
      setError('');
    }
    try {
      const feed = await postsAPI.getFeed(next === 'photos' ? 'for_you' : next);
      let incoming = feed.posts || [];
      if (next === 'photos') incoming = incoming.filter((post) => post.contentType === 'image');
      if (next === 'videos') incoming = incoming.filter((post) => post.contentType === 'video');
      setPosts((current) => {
        if (!quiet) return incoming;
        const extra = current.filter((post) => !incoming.some((item) => item.id === post.id));
        return [...extra, ...incoming];
      });
      setDescription(feed.feedMeta?.description || '');
      if (!quiet) setError('');
    } catch (err) {
      if (!quiet) setError(formatAxiosError(err, 'Could not load the feed. The API may be waking up.'));
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(mode);
  }, [load, mode]);

  const publish = async () => {
    const content = draft.trim();
    if (!content) return;
    setError('');
    setPosting(true);
    Keyboard.dismiss();
    try {
      const { post } = await postsAPI.createPost({ type: 'positive', contentType: 'text', content });
      setDraft('');
      setComposing(false);
      setPosts((prev) => [post, ...prev.filter((item) => item.id !== post.id)]);
      void load(mode, true);
    } catch (err) {
      setError(formatAxiosError(err, 'Could not publish that post.'));
    } finally {
      setPosting(false);
    }
  };

  const publishMedia = async (kind: 'images' | 'videos' | 'any' = 'any') => {
    setError('');
    let uploaded: Awaited<ReturnType<typeof pickAndUploadPostMedia>> = null;
    try {
      uploaded = await pickAndUploadPostMedia(kind);
    } catch (err) {
      setError(formatAxiosError(err, 'Could not post that photo or video.'));
      return;
    }
    if (!uploaded) return;
    const title = draft.trim();
    setPosting(true);
    Keyboard.dismiss();
    try {
      const { post } = await postsAPI.createPost({
        type: 'positive',
        contentType: uploaded.contentType,
        content: uploaded.url,
        title: title || undefined,
        tags: title ? undefined : ['dating'],
      });
      setDraft('');
      setComposing(false);
      setPosts((prev) => [post, ...prev.filter((item) => item.id !== post.id)]);
      void load(mode, true);
    } catch (err) {
      setError(formatAxiosError(err, 'Could not post that photo or video.'));
    } finally {
      setPosting(false);
    }
  };

  const comment = async (postId: string) => {
    const content = (comments[postId] || '').trim();
    if (!content) {
      setError('Write a comment first.');
      return;
    }
    setError('');
    try {
      await postsAPI.commentOnPost(postId, content);
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? {
                ...post,
                comments: [
                  ...(post.comments || []),
                  { id: `local-${Date.now()}`, userId: 'me', userName: 'You', content, createdAt: new Date().toISOString() },
                ],
              }
            : post
        )
      );
      setComments((prev) => ({ ...prev, [postId]: '' }));
    } catch (err) {
      setError(formatAxiosError(err, 'Could not comment on that post.'));
    }
  };

  const like = async (postId: string) => {
    try {
      await postsAPI.likePost(postId);
      setPosts((prev) => prev.map((post) => (post.id === postId ? { ...post, likes: (post.likes || 0) + 1 } : post)));
    } catch (err) {
      setError(formatAxiosError(err, 'Could not like that post.'));
    }
  };

  const blowing = posts.filter((post) => (post.likes || 0) >= 25);

  return (
    <StageFrame>
      <View style={styles.banner}>
        <Text style={styles.bannerText}>{BANNER}</Text>
      </View>
      <View style={styles.header}>
        <PanelTitle>Love Life Feed</PanelTitle>
        <Pressable onPress={() => setComposing((open) => !open)} style={styles.postBtn}>
          <Text style={styles.postBtnText}>+ Post</Text>
        </Pressable>
      </View>
      <View style={styles.actions}>
        <View style={styles.flex}>
          <NeonButton label={posting ? 'Uploading…' : 'Photo'} tone="magenta" onPress={() => void publishMedia('images')} disabled={posting} />
        </View>
        <View style={styles.flex}>
          <NeonButton label={posting ? 'Uploading…' : 'Video'} tone="magenta" onPress={() => void publishMedia('videos')} disabled={posting} />
        </View>
      </View>
      <Hint>Photo and Video post straight to your profile. Text is optional.</Hint>
      <View style={styles.modes}>
        {MODES.map((item) => (
          <Pressable key={item.id} onPress={() => setMode(item.id)} style={[styles.mode, mode === item.id && styles.modeOn]}>
            <Text style={styles.modeText}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      {description && !loading ? <Hint>{description}</Hint> : null}
      {composing ? (
        <>
          <Field label="New post" value={draft} onChangeText={setDraft} multiline placeholder="Share something" />
          <NeonButton label={posting ? 'Posting…' : 'Post'} tone="magenta" onPress={() => void publish()} disabled={posting} />
          <NeonButton label={posting ? 'Uploading…' : 'Photo or video'} tone="ghost" onPress={() => void publishMedia()} disabled={posting} />
        </>
      ) : null}
      {error ? <Notice tone="danger">{error}</Notice> : null}
      {loading ? <ActivityIndicator color={shell.cyan} /> : null}
      {!loading && blowing.length > 0 ? (
        <Text style={styles.section}>🔥 Blowing up ({blowing.length})</Text>
      ) : null}
      {!loading && posts.length === 0 ? <Hint>Nothing in this feed yet.</Hint> : null}
      {posts.map((post) => (
        <View key={post.id} style={styles.card}>
          <Text style={styles.author}>{post.user?.name || post.user?.username || 'Someone'}</Text>
          {post.title ? <Text style={styles.postTitle}>{post.title}</Text> : null}
          {post.contentType === 'image' || post.contentType === 'video' ? (
            <PostMedia uri={post.content} video={post.contentType === 'video' || isVideoMedia(post.contentType, post.content)} />
          ) : (
            <Text style={styles.body}>{post.content}</Text>
          )}
          <Text style={styles.meta}>
            {post.likes || 0} likes · {post.comments?.length || 0} comments
          </Text>
          {(post.comments || []).map((item) => (
            <Text key={item.id} style={styles.comment}>
              <Text style={styles.commentName}>{item.userName}</Text>
              {`: ${item.content}`}
            </Text>
          ))}
          <View style={styles.commentRow}>
            <TextInput
              value={comments[post.id] || ''}
              onChangeText={(value) => setComments((prev) => ({ ...prev, [post.id]: value }))}
              placeholder="Write a comment"
              placeholderTextColor={shell.faint}
              style={styles.commentInput}
              accessibilityLabel={`Comment on ${post.title || 'this post'}`}
            />
            <Pressable onPress={() => void comment(post.id)} style={styles.commentSend} accessibilityRole="button" accessibilityLabel="Send comment">
              <Text style={styles.commentSendText}>Send</Text>
            </Pressable>
          </View>
          <UgcSafetyActions
            userId={post.userId || post.user?.id}
            contentKind={post.contentType === 'image' ? 'photo' : post.contentType === 'video' ? 'photo' : 'profile'}
            contentId={post.id}
            onBlocked={(id) => setPosts((current) => current.filter((item) => String(item.userId || item.user?.id) !== id))}
          />
          <View style={styles.actions}>
            <View style={styles.flex}>
              <NeonButton label="Like" tone="ghost" onPress={() => void like(post.id)} />
            </View>
            <View style={styles.flex}>
              <NeonButton label="Share to chat" tone="ghost" onPress={onShare} />
            </View>
          </View>
        </View>
      ))}
    </StageFrame>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: 'rgba(236, 72, 153, 0.16)',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(236, 72, 153, 0.4)',
  },
  bannerText: { color: shell.pinkSoft, fontSize: 12, lineHeight: 17, fontWeight: '600' },
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  postBtn: {
    backgroundColor: 'rgba(236, 72, 153, 0.25)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#ec4899',
  },
  postBtnText: { color: shell.white, fontWeight: '700', fontSize: 13 },
  modes: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  mode: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  modeOn: { borderWidth: 2, borderColor: '#ec4899', backgroundColor: 'rgba(236,72,153,0.2)' },
  modeText: { color: shell.white, fontSize: 12 },
  section: { color: shell.cream, fontSize: 14, fontWeight: '700' },
  card: {
    gap: 6,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  author: { color: shell.pink, fontSize: 14, fontWeight: '700' },
  postTitle: { color: shell.white, fontSize: 16, fontWeight: '700' },
  body: { color: shell.text, fontSize: 15, lineHeight: 21 },
  meta: { color: shell.faint, fontSize: 12 },
  comment: { color: shell.text, fontSize: 13, lineHeight: 18 },
  commentName: { color: shell.white, fontWeight: '700' },
  commentRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  commentInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 10,
    color: shell.white,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  commentSend: { backgroundColor: '#ec4899', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  commentSendText: { color: '#fff', fontWeight: '800' },
  actions: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
});
