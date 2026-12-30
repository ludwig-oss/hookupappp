import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { videoDiscoveryAPI, type DailyReelState } from '../../api/videoDiscovery';
import { pickAndUploadPostMedia } from '../../lib/uploadMedia';
import { PostMedia } from './PostMedia';
import { Field, Hint, NeonButton, Notice, PanelTitle, StageFrame, shell } from './chrome';

export function DailyReelsPanel({ onOpenChat }: { onOpenChat: (userId: string) => void }) {
  const [data, setData] = useState<DailyReelState | null>(null);
  const [error, setError] = useState('');
  const [promptId, setPromptId] = useState('');
  const [caption, setCaption] = useState('');

  const load = () => {
    videoDiscoveryAPI.reels().then((next) => {
      setData(next);
      setPromptId((current) => current || next.prompt.id);
      setError('');
    }).catch(() => setError('Could not load daily reels.'));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <StageFrame>
      <PanelTitle icon="🎬">Daily Activity Reels</PanelTitle>
      <Hint>Post today’s prompt. Matches stay at 3 active, and extras wait in Potential Matches.</Hint>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Notice>{`Today’s prompt: ${data?.prompt.text || 'Loading…'}`}</Notice>
      {(data?.prompts || []).map((prompt) => (
        <NeonButton key={prompt.id} label={prompt.text} tone={promptId === prompt.id ? 'cyan' : 'ghost'} onPress={() => setPromptId(prompt.id)} />
      ))}
      <Field placeholder="Optional caption" value={caption} onChangeText={setCaption} />
      <NeonButton
        label="Post today’s reel"
        onPress={() => {
          void pickAndUploadPostMedia('any').then(async (uploaded) => {
            if (!uploaded || !promptId) return;
            setData(await videoDiscoveryAPI.postReel({
              promptId,
              mediaUrl: uploaded.url,
              mediaType: uploaded.contentType === 'video' ? 'video' : 'photo',
              caption,
            }));
            setCaption('');
          }).catch((err) => setError(err instanceof Error ? err.message : 'Could not post that reel.'));
        }}
      />
      {(data?.reels || []).map((reel) => (
        <View key={reel.id} style={{ marginTop: 10, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: shell.line }}>
          <PostMedia uri={reel.mediaUrl} video={reel.mediaType === 'video'} />
          <Text style={{ color: shell.white, fontWeight: '700' }}>{reel.author.name}</Text>
          <Hint>{reel.caption || reel.promptText}</Hint>
        </View>
      ))}
      <Text style={{ color: shell.white, marginTop: 16, fontWeight: '700' }}>
        {`Active matches (${data?.activeMatches.length || 0}/${data?.activeLimit || 3})`}
      </Text>
      {(data?.activeMatches || []).map((match) => (
        <View key={match.otherUserId} style={{ marginTop: 8 }}>
          <Hint>{match.name}</Hint>
          <NeonButton label="Chat" onPress={() => void videoDiscoveryAPI.interactMatch(match.otherUserId).then(() => onOpenChat(match.otherUserId))} />
          <NeonButton label="Clear" tone="ghost" onPress={() => void videoDiscoveryAPI.clearMatch(match.otherUserId).then(setData)} />
        </View>
      ))}
      <Text style={{ color: shell.white, marginTop: 16, fontWeight: '700' }}>Potential Matches</Text>
      <Hint>{`${data?.vaultCount || 0} hidden until you clear or chat with a current match.`}</Hint>
      {(data?.potentialMatches || []).map((match) => (
        <Hint key={match.otherUserId}>Hidden match · unlocks when a slot opens</Hint>
      ))}
    </StageFrame>
  );
}
