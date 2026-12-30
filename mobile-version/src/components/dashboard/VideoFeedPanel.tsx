import { useEffect, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { videoDiscoveryAPI, type VideoFeedPost, type VideoFeedState, type VideoKind } from '../../api/videoDiscovery';
import { pickAndUploadPostMedia } from '../../lib/uploadMedia';
import { PostMedia } from './PostMedia';
import { Field, Hint, NeonButton, Notice, PanelTitle, StageFrame, shell } from './chrome';

export function VideoFeedPanel({ onOpenChat }: { onOpenChat: (userId: string) => void }) {
  const [data, setData] = useState<VideoFeedState | null>(null);
  const [error, setError] = useState('');
  const [active, setActive] = useState<VideoFeedPost | null>(null);
  const [comment, setComment] = useState('');
  const [replyTo, setReplyTo] = useState<{ id: string; userName: string } | null>(null);
  const [caption, setCaption] = useState('');
  const [narration, setNarration] = useState('');
  const [kind, setKind] = useState<VideoKind>('personal');
  const [ended, setEnded] = useState(false);
  const [override, setOverride] = useState<{ userId: string; name: string } | null>(null);

  const load = (mode?: VideoKind) => {
    videoDiscoveryAPI.feed(mode).then((next) => {
      setData(next);
      setKind(next.mode);
      setError('');
    }).catch(() => setError('Could not load the video feed.'));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <StageFrame>
      <PanelTitle icon="▶️">Personal Video Feed</PanelTitle>
      <Hint>Only videos of you and your daily activities. Tap a card to watch, then comment or reply.</Hint>
      {data?.goalsFeatured ? <Notice>Life, Goals & Dreams mode is featured.</Notice> : null}
      {override ? <Notice>{`Give it a chance — we paired you with ${override.name}.`}</Notice> : null}
      {!override && data?.override ? <Notice>Give it a chance — we paired you with a high-compatibility match.</Notice> : null}
      {!override && data?.override ? <NeonButton label="Open chat" onPress={() => onOpenChat(data.override!.userId)} /> : null}
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <NeonButton label="Daily life" tone={data?.mode === 'personal' ? 'cyan' : 'ghost'} onPress={() => load('personal')} />
      <NeonButton label="Life, Goals & Dreams" tone={data?.mode === 'goals' ? 'cyan' : 'ghost'} onPress={() => load('goals')} />
      {(data?.posts || []).map((post) => (
        <Pressable
          key={post.id}
          onPress={() => {
            setEnded(false);
            void videoDiscoveryAPI.watch(post.id).then(setActive);
          }}
          style={{ marginTop: 10, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: shell.line }}
        >
          {post.author.profilePicture ? <Image source={{ uri: post.author.profilePicture }} style={{ width: 36, height: 36, borderRadius: 18 }} /> : null}
          <PostMedia uri={post.mediaUrl} video />
          <Text style={{ color: shell.white, fontWeight: '700' }}>{post.author.name}</Text>
          <Hint>{post.caption}</Hint>
          <Hint>{`${post.commentCount} comments · Tap to watch`}</Hint>
        </Pressable>
      ))}
      {(data?.posts || []).length === 0 ? <Hint>No videos in this mode yet.</Hint> : null}

      {active ? (
        <View style={{ marginTop: 12, gap: 8 }}>
          <PostMedia uri={active.mediaUrl} video />
          <Text style={{ color: shell.white, fontWeight: '700' }}>{active.author.name}</Text>
          <Hint>{active.caption}</Hint>
          {active.narration ? <Hint>{active.narration}</Hint> : null}
          <NeonButton label="Mark video finished" tone="ghost" onPress={() => setEnded(true)} />
          {ended ? <Notice>Want to start chatting?</Notice> : null}
          {ended ? (
            <NeonButton
              label="Start chatting"
              onPress={() => void videoDiscoveryAPI.decide(active.id, 'chat').then((result) => {
                if (result.chatUserId) onOpenChat(result.chatUserId);
              })}
            />
          ) : null}
          {ended ? (
            <NeonButton
              label="Not now"
              tone="ghost"
              onPress={() => void videoDiscoveryAPI.decide(active.id, 'reject').then((result) => {
                if (result.override) setOverride({ userId: result.override.userId, name: result.override.name });
                setActive(null);
                load(data?.mode);
              })}
            />
          ) : null}
          {(active.comments || []).map((item) => (
            <Pressable key={item.id} onPress={() => setReplyTo({ id: item.id, userName: item.userName })}>
              <Text style={{ color: shell.muted, marginLeft: item.replyToId ? 12 : 0 }}>
                {item.userName}{item.replyToUserName ? ` → ${item.replyToUserName}` : ''}: {item.content}
              </Text>
            </Pressable>
          ))}
          <Field placeholder={replyTo ? `Reply to ${replyTo.userName}` : 'Add a comment'} value={comment} onChangeText={setComment} />
          <NeonButton
            label="Post comment"
            onPress={() => void videoDiscoveryAPI.comment(active.id, comment, replyTo?.id || null).then((next) => {
              setActive(next);
              setComment('');
              setReplyTo(null);
            })}
          />
          <NeonButton label="Close video" tone="ghost" onPress={() => setActive(null)} />
        </View>
      ) : null}

      <Text style={{ color: shell.white, marginTop: 16, fontWeight: '700' }}>Post a video of you</Text>
      <NeonButton label="Daily activity" tone={kind === 'personal' ? 'cyan' : 'ghost'} onPress={() => setKind('personal')} />
      <NeonButton label="Narrated goals" tone={kind === 'goals' ? 'cyan' : 'ghost'} onPress={() => setKind('goals')} />
      <Field placeholder="Caption this clip" value={caption} onChangeText={setCaption} />
      {kind === 'goals' ? <Field placeholder="Narrate your life, dreams, and goals" value={narration} onChangeText={setNarration} /> : null}
      <NeonButton
        label="Upload video"
        onPress={() => {
          void pickAndUploadPostMedia('videos').then(async (uploaded) => {
            if (!uploaded) return;
            await videoDiscoveryAPI.post({
              kind,
              mediaUrl: uploaded.url,
              caption,
              narration,
              selfieConfirmed: true,
            });
            setCaption('');
            setNarration('');
            load(kind);
          }).catch((err) => setError(err instanceof Error ? err.message : 'Could not post that video.'));
        }}
      />
    </StageFrame>
  );
}
