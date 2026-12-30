import { useEffect, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { voiceSpeedAPI, type EmojiChallengeCard } from '../../api/voiceSpeed';
import { Hint, NeonButton, Notice, PanelTitle, StageFrame, shell } from './chrome';

export function EmojiChallengePanel({ onOpenChat }: { onOpenChat: (userId: string, name: string) => void }) {
  const [challenges, setChallenges] = useState<EmojiChallengeCard[]>([]);
  const [error, setError] = useState('');

  const load = () => {
    voiceSpeedAPI.emojiChallenges().then((data) => {
      setChallenges(data.challenges || []);
      setError('');
    }).catch(() => setError('Could not load emoji challenges.'));
  };

  useEffect(() => {
    load();
    const poll = setInterval(load, 12000);
    return () => clearInterval(poll);
  }, []);

  return (
    <StageFrame>
      <PanelTitle icon="😊">Emoji-Only Challenge</PanelTitle>
      <Hint>
        New matches start with an emoji-only round. Later chats can drop into another short emoji round. During a round, both of you can only send emojis until the messages run out or the timer ends.
      </Hint>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      {challenges.length === 0 ? <Hint>No emoji rounds are live right now. Open a new match chat to start one.</Hint> : null}
      {challenges.map((card) => (
        <View key={card.otherUserId} style={{ marginTop: 12, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: shell.line }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {card.profilePicture ? <Image source={{ uri: card.profilePicture }} style={{ width: 36, height: 36, borderRadius: 18 }} /> : null}
            <Text style={{ color: shell.white, fontWeight: '700' }}>{card.name}</Text>
          </View>
          <Text style={{ color: shell.muted, marginTop: 6 }}>{card.banner}</Text>
          <Pressable onPress={() => onOpenChat(card.otherUserId, card.name)} style={{ marginTop: 8 }}>
            <NeonButton label="Open chat" onPress={() => onOpenChat(card.otherUserId, card.name)} />
          </Pressable>
        </View>
      ))}
    </StageFrame>
  );
}
