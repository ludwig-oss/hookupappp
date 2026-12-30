import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  sharedStreaksAPI,
  type GameKind,
  type PlayState,
  type SharedActivity,
  type StreakDashboard,
  type StreakKind,
} from '../../api/sharedStreaks';
import { Field, Hint, NeonButton, Notice, PanelTitle, StageFrame, shell } from './chrome';
import { connectionsAPI } from '../../api/connections';
import {
  PLACE_OPTIONS,
  detectCurrentPlace,
  isMovementText,
  matchesPlace,
  placeFromText,
  readHeadedToday,
  writeHeadedToday,
} from '../../lib/placeActivity';

type Tab = 'streaks' | 'month' | 'community' | 'suggest';
type Point = { x: number; y: number };

function remainLabel(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return `${h}h ${m}m left`;
}

function asQuestions(payload: Record<string, unknown>): (string | { q: string; options: string[] })[] {
  return Array.isArray(payload.questions) ? payload.questions as (string | { q: string; options: string[] })[] : [];
}

export function StreaksPanel() {
  const [data, setData] = useState<StreakDashboard | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('streaks');
  const [partnerId, setPartnerId] = useState('');
  const [kind, setKind] = useState<StreakKind>('friend');
  const [play, setPlay] = useState<PlayState | null>(null);
  const [playStreakId, setPlayStreakId] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);

  const load = () => {
    sharedStreaksAPI.dashboard().then((next) => {
      setData(next);
      setError('');
      if (!partnerId && next.partners[0]) {
        setPartnerId(next.partners[0].id);
        setKind(next.partners[0].kinds.includes('couple') ? 'couple' : 'friend');
      }
    }).catch(() => setError('Could not load shared streaks.'));
  };

  useEffect(() => {
    load();
    const poll = setInterval(load, 20000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, []);

  const selected = useMemo(() => data?.partners.find((row) => row.id === partnerId) || null, [data, partnerId]);
  const active = (data?.streaks || []).find((card) => card.streak.status === 'active') || null;

  const openPlay = async (streakId: string, activityId?: string) => {
    setError('');
    try {
      const next = await sharedStreaksAPI.play(streakId, activityId);
      setPlayStreakId(streakId);
      setPlay(next);
    } catch (err: unknown) {
      setError((err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Could not open activity');
    }
  };

  return (
    <StageFrame>
      <PanelTitle icon="🔥">Shared Streaks & Activities</PanelTitle>
      <Hint>{`${data?.monthActivityCount || 0} activities rotate this month (${data?.monthBatch || '…'}). Both people finish today’s task within 24 hours.`}</Hint>
      {error ? <Notice tone="danger">{error}</Notice> : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8 }}>
        {([
          ['streaks', 'Streaks'],
          ['month', 'This month'],
          ['community', 'Community'],
          ['suggest', 'Suggest'],
        ] as [Tab, string][]).map(([id, label]) => (
          <Pressable
            key={id}
            onPress={() => setTab(id)}
            style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: tab === id ? shell.pink : shell.line }}
          >
            <Text style={{ color: shell.white }}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {play && playStreakId ? (
        <PlayCard
          play={play}
          busy={busy}
          onClose={() => { setPlay(null); setPlayStreakId(null); load(); }}
          onSubmit={async (payload) => {
            setBusy(true);
            try {
              const next = await sharedStreaksAPI.submit(playStreakId, payload);
              setPlay({ ...play, ...next, session: next.session, reveal: next.reveal });
              load();
            } catch (err: unknown) {
              setError((err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Could not save');
            } finally {
              setBusy(false);
            }
          }}
        />
      ) : null}

      {!play && tab === 'streaks' && (
        <View style={{ gap: 10 }}>
          {(data?.streaks || []).map((card) => {
            const remain = card.streak.windowExpiresAt
              ? new Date(card.recovering ? card.streak.recoverUntil || '' : card.streak.windowExpiresAt).getTime() - now
              : card.msRemaining;
            return (
              <View key={card.streak.id} style={{ borderWidth: 1, borderColor: shell.line, borderRadius: 12, padding: 12, gap: 6 }}>
                <Text style={{ color: shell.white, fontWeight: '700' }}>{card.partner.name} · {card.streak.streakCount}🔥</Text>
                <Text style={{ color: shell.muted }}>{card.streak.kind === 'couple' ? 'Couple / match' : 'Friend'} · {card.streak.status}</Text>
                {card.streak.status === 'active' ? (
                  <Text style={{ color: card.urgency === 'calm' ? shell.pinkSoft : shell.goldText }}>
                    {card.recovering ? `Recovery · ${remainLabel(remain)}` : remainLabel(remain)}
                    {card.session?.myDone ? ' · You finished' : ' · Your turn'}
                    {card.session?.partnerDone ? ' · They finished' : ' · Waiting on them'}
                  </Text>
                ) : null}
                {card.activity ? <Text style={{ color: shell.faint }}>Today: {card.activity.title}</Text> : null}
                {card.incoming ? (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <NeonButton label="Accept" onPress={() => void sharedStreaksAPI.accept(card.streak.id).then(load)} />
                    <NeonButton label="Decline" tone="ghost" onPress={() => void sharedStreaksAPI.decline(card.streak.id).then(load)} />
                  </View>
                ) : null}
                {card.outgoing ? <Hint>Invite sent</Hint> : null}
                {card.streak.status === 'active' ? (
                  <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                    <NeonButton label={card.recovering ? 'Play recovery' : 'Play today'} tone="magenta" onPress={() => void openPlay(card.streak.id)} />
                    <NeonButton
                      label={`Freeze (${card.streak.freezeTokens})`}
                      tone="gold"
                      disabled={card.frozen || card.streak.freezeTokens <= 0}
                      onPress={() => void sharedStreaksAPI.freeze(card.streak.id).then(load)}
                    />
                  </View>
                ) : null}
              </View>
            );
          })}

          <Text style={{ color: shell.white, fontWeight: '700' }}>Start a streak</Text>
          {(data?.partners || []).map((partner) => (
            <Pressable
              key={partner.id}
              onPress={() => {
                setPartnerId(partner.id);
                setKind(partner.kinds.includes('couple') && !partner.kinds.includes('friend') ? 'couple' : partner.kinds[0]);
              }}
              style={{ padding: 10, borderRadius: 8, borderWidth: 1, borderColor: partnerId === partner.id ? shell.pink : shell.line }}
            >
              <Text style={{ color: shell.white }}>{partner.name} · {partner.reason}</Text>
            </Pressable>
          ))}
          {selected ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(selected.kinds.includes('friend') || selected.kinds.includes('couple')) ? (
                <NeonButton label="Friend" tone={kind === 'friend' ? 'magenta' : 'ghost'} onPress={() => setKind('friend')} />
              ) : null}
              {selected.kinds.includes('couple') ? (
                <NeonButton label="Couple / match" tone={kind === 'couple' ? 'magenta' : 'ghost'} onPress={() => setKind('couple')} />
              ) : null}
            </View>
          ) : null}
          <NeonButton
            label="Invite"
            disabled={!partnerId}
            onPress={() => void sharedStreaksAPI.request(partnerId, kind).then(load).catch((err) => setError(err?.response?.data?.error || 'Could not start'))}
          />
          {!data?.partners.length ? <Hint>Add Inner Circle friends, match, or confirm a relationship first.</Hint> : null}
        </View>
      )}

      {!play && tab === 'month' && (
        <ActivityList
          items={data?.featured || []}
          empty="This month’s catalog is unlocking."
          activeName={active?.partner.name}
          onPlay={active ? (activity) => void openPlay(active.streak.id, activity.id) : undefined}
        />
      )}

      {!play && tab === 'community' && (
        <View style={{ gap: 8 }}>
          <ActivityList
            items={data?.community || []}
            empty="Approved community tasks show up here, ranked by times played."
            activeName={active?.partner.name}
            onPlay={active ? (activity) => void openPlay(active.streak.id, activity.id) : undefined}
            showCreator
          />
          {(data?.mySuggestions || []).map((activity) => (
            <Hint key={activity.id}>{`Your suggestion “${activity.title}” is ${activity.status}.`}</Hint>
          ))}
        </View>
      )}

      {!play && tab === 'suggest' && <SuggestForm onCreated={load} />}
    </StageFrame>
  );
}

function ActivityList({
  items,
  empty,
  activeName,
  onPlay,
  showCreator = false,
}: {
  items: SharedActivity[];
  empty: string;
  activeName?: string;
  onPlay?: (activity: SharedActivity) => void;
  showCreator?: boolean;
}) {
  if (!items.length) return <Hint>{empty}</Hint>;
  return (
    <View style={{ gap: 8 }}>
      {items.map((activity) => (
        <View key={activity.id} style={{ borderWidth: 1, borderColor: shell.line, borderRadius: 10, padding: 10, gap: 4 }}>
          <Text style={{ color: shell.pinkSoft, fontWeight: '700' }}>{activity.title}</Text>
          <Text style={{ color: shell.text }}>{activity.description}</Text>
          <Text style={{ color: shell.muted }}>
            {showCreator ? `By ${activity.creatorName || 'Community'} · ${activity.timesPlayed} plays · ` : ''}
            {activity.audience}
          </Text>
          {onPlay && activeName ? <NeonButton label={`Play with ${activeName}`} onPress={() => onPlay(activity)} /> : null}
        </View>
      ))}
    </View>
  );
}

function SuggestForm({ onCreated }: { onCreated: () => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [audience, setAudience] = useState<StreakKind | 'both'>('friend');
  const [gameKind, setGameKind] = useState<GameKind>('prompt');
  const [optionA, setOptionA] = useState('');
  const [optionB, setOptionB] = useState('');
  const [note, setNote] = useState('');

  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: shell.white, fontWeight: '700' }}>Suggest an Activity</Text>
      <Hint>Custom friend challenges, date ideas, or mini-games go to review, then get recommended across the app.</Hint>
      <Field label="Title" value={title} onChangeText={setTitle} autoCapitalize="sentences" />
      <Field label="How do you play?" value={description} onChangeText={setDescription} multiline autoCapitalize="sentences" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(['friend', 'couple', 'both'] as (StreakKind | 'both')[]).map((id) => (
          <NeonButton key={id} label={id} tone={audience === id ? 'magenta' : 'ghost'} onPress={() => setAudience(id)} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(['prompt', 'would_you_rather', 'two_truths', 'gratitude', 'date_night', 'vibe_check'] as GameKind[]).map((id) => (
          <NeonButton key={id} label={id.replace(/_/g, ' ')} tone={gameKind === id ? 'magenta' : 'ghost'} onPress={() => setGameKind(id)} />
        ))}
      </View>
      {gameKind === 'would_you_rather' ? (
        <>
          <Field label="Option A" value={optionA} onChangeText={setOptionA} autoCapitalize="sentences" />
          <Field label="Option B" value={optionB} onChangeText={setOptionB} autoCapitalize="sentences" />
        </>
      ) : null}
      <NeonButton
        label="Submit for approval"
        onPress={() => {
          void sharedStreaksAPI.suggest({
            title,
            description,
            audience,
            category: audience === 'couple' ? 'couple' : 'friend',
            gameKind,
            payload: gameKind === 'would_you_rather' ? { optionA, optionB } : { prompt: description },
          }).then(() => {
            setTitle('');
            setDescription('');
            setNote('Submitted for review.');
            onCreated();
          }).catch((err) => setNote(err?.response?.data?.error || 'Could not submit'));
        }}
      />
      {note ? <Hint>{note}</Hint> : null}
    </View>
  );
}

function PlayCard({
  play,
  busy,
  onClose,
  onSubmit,
}: {
  play: PlayState;
  busy: boolean;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const { activity, session } = play;
  const myPayload = session?.myPayload || null;
  const partnerPayload = session?.partnerPayload || null;
  const questions = asQuestions(activity.payload);
  const ideas = Array.isArray(activity.payload.ideas) ? activity.payload.ideas as string[] : [];
  const [statements, setStatements] = useState(['', '', '']);
  const [lieIndex, setLieIndex] = useState(0);
  const [guessIndex, setGuessIndex] = useState<number | null>(null);
  const [choice, setChoice] = useState<'A' | 'B' | ''>('');
  const [caption, setCaption] = useState('');
  const [emoji, setEmoji] = useState('✨');
  const [photo, setPhoto] = useState('');
  const [rating, setRating] = useState(0);
  const [rewrite, setRewrite] = useState('');
  const [answers, setAnswers] = useState(['', '', '', '', '']);
  const [idea, setIdea] = useState('');
  const [note, setNote] = useState('');
  const [message, setMessage] = useState('');
  const [strokes, setStrokes] = useState<Point[][]>([]);
  const [headed, setHeaded] = useState(readHeadedToday());
  const [herePlace, setHerePlace] = useState('');
  const [hereLabel, setHereLabel] = useState('');
  const [placeError, setPlaceError] = useState('');
  const movement = activity.gameKind === 'date_night' || isMovementText(`${activity.title} ${activity.description} ${idea}`);
  const neededPlace = placeFromText(`${idea} ${activity.title} ${activity.description}`) || headed;
  const placeReady = !movement || matchesPlace(neededPlace, herePlace) || matchesPlace(neededPlace, headed) || Boolean(headed && !neededPlace);
  const waitingGuess = activity.gameKind === 'two_truths' && Boolean(myPayload?.statements) && myPayload?.guessIndex == null;
  const canGuess = waitingGuess && Array.isArray(partnerPayload?.statements);

  const pickPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5, base64: true });
    if (result.canceled || !result.assets[0]?.base64) return;
    const asset = result.assets[0];
    setPhoto(`data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`);
  };

  return (
    <View style={{ gap: 8, marginBottom: 12 }}>
      <Text style={{ color: shell.pink }}>{activity.source === 'community' ? `Community · ${activity.creatorName || 'Someone'}` : 'Daily streak task'}</Text>
      <Text style={{ color: shell.white, fontSize: 18, fontWeight: '700' }}>{activity.title}</Text>
      <Hint>{activity.description}</Hint>
      {play.recovering ? <Notice tone="gold">Recovery round: finish this to restore the streak.</Notice> : null}

      {activity.gameKind === 'two_truths' && !myPayload ? (
        <>
          {statements.map((value, index) => (
            <Field
              key={index}
              label={`Statement ${index + 1}`}
              value={value}
              autoCapitalize="sentences"
              onChangeText={(next) => setStatements(statements.map((item, i) => (i === index ? next : item)))}
            />
          ))}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[0, 1, 2].map((index) => (
              <NeonButton key={index} label={`Lie ${index + 1}`} tone={lieIndex === index ? 'magenta' : 'ghost'} onPress={() => setLieIndex(index)} />
            ))}
          </View>
          <NeonButton label="Lock answers" disabled={busy} onPress={() => void onSubmit({ statements, lieIndex })} />
        </>
      ) : null}

      {canGuess ? (
        <>
          {(partnerPayload!.statements as string[]).map((line, index) => (
            <NeonButton key={line + index} label={`${index + 1}. ${line}`} tone={guessIndex === index ? 'magenta' : 'ghost'} onPress={() => setGuessIndex(index)} />
          ))}
          <NeonButton
            label="Submit guess"
            disabled={busy || guessIndex == null}
            onPress={() => void onSubmit({ statements: myPayload!.statements, lieIndex: myPayload!.lieIndex, guessIndex })}
          />
        </>
      ) : null}
      {waitingGuess && !canGuess ? <Hint>Waiting for their three statements before you guess.</Hint> : null}

      {activity.gameKind === 'would_you_rather' && !myPayload ? (
        <>
          <NeonButton label={String(activity.payload.optionA || 'A')} tone={choice === 'A' ? 'magenta' : 'ghost'} onPress={() => setChoice('A')} />
          <NeonButton label={String(activity.payload.optionB || 'B')} tone={choice === 'B' ? 'magenta' : 'ghost'} onPress={() => setChoice('B')} />
          <NeonButton label="Lock pick" disabled={busy || !choice} onPress={() => void onSubmit({ choice })} />
        </>
      ) : null}

      {activity.gameKind === 'vibe_check' && !myPayload ? (
        <>
          <Hint>{String(activity.payload.prompt || '')}</Hint>
          <Field label="Emoji" value={emoji} onChangeText={setEmoji} />
          <Field label="Caption" value={caption} onChangeText={setCaption} autoCapitalize="sentences" />
          <NeonButton label="Add photo" tone="ghost" onPress={() => void pickPhoto()} />
          {photo ? <Image source={{ uri: photo }} style={{ width: '100%', height: 160, borderRadius: 12 }} /> : null}
          <NeonButton label="Share vibe" disabled={busy} onPress={() => void onSubmit({ caption, emoji, photo })} />
        </>
      ) : null}

      {activity.gameKind === 'wingman' && !myPayload ? (
        <>
          <Hint>{`Prompt: ${String(activity.payload.prompt || '')}`}</Hint>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <NeonButton key={n} label={String(n)} tone={rating === n ? 'magenta' : 'ghost'} onPress={() => setRating(n)} />
            ))}
          </View>
          <Field label="Optional rewrite" value={rewrite} onChangeText={setRewrite} autoCapitalize="sentences" />
          <NeonButton label="Send rating" disabled={busy || !rating} onPress={() => void onSubmit({ rating, rewrite })} />
        </>
      ) : null}

      {(activity.gameKind === 'twenty_questions' || activity.gameKind === 'compatibility') && !myPayload ? (
        <>
          {questions.slice(0, 5).map((item, index) => {
            const label = typeof item === 'string' ? item : item.q;
            const options = typeof item === 'string' ? null : item.options;
            return (
              <View key={label} style={{ gap: 6 }}>
                <Hint>{label}</Hint>
                {options ? options.map((opt) => (
                  <NeonButton
                    key={opt}
                    label={opt}
                    tone={answers[index] === opt ? 'magenta' : 'ghost'}
                    onPress={() => setAnswers(answers.map((value, i) => (i === index ? opt : value)))}
                  />
                )) : (
                  <TextInput
                    value={answers[index]}
                    onChangeText={(next) => setAnswers(answers.map((value, i) => (i === index ? next : value)))}
                    placeholder="Your answer"
                    placeholderTextColor={shell.faint}
                    style={{ color: shell.white, borderWidth: 1, borderColor: shell.line, borderRadius: 8, padding: 10 }}
                  />
                )}
              </View>
            );
          })}
          <NeonButton label="Submit answers" disabled={busy} onPress={() => void onSubmit({ answers })} />
        </>
      ) : null}

      {activity.gameKind === 'date_night' && !myPayload ? (
        <>
          {ideas.map((item) => (
            <NeonButton key={item} label={item} tone={idea === item ? 'magenta' : 'ghost'} onPress={() => setIdea(item)} />
          ))}
          {movement ? (
            <>
              <Hint>Where are you headed today? Movement plans turn on when you pick a place or when you are already there.</Hint>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {PLACE_OPTIONS.map((item) => (
                  <NeonButton
                    key={item.id}
                    label={item.label}
                    tone={headed === item.id ? 'magenta' : 'ghost'}
                    onPress={() => {
                      const next = headed === item.id ? '' : item.id;
                      setHeaded(next);
                      writeHeadedToday(next);
                    }}
                  />
                ))}
              </View>
              <NeonButton
                label="Check if I am there now"
                tone="ghost"
                onPress={() => {
                  setPlaceError('');
                  void detectCurrentPlace((lat, lon) => connectionsAPI.reverseGeocode(lat, lon))
                    .then((found) => {
                      setHerePlace(found.place);
                      setHereLabel(found.label);
                    })
                    .catch((err) => setPlaceError(err instanceof Error ? err.message : 'Could not check your location.'));
                }}
              />
              {hereLabel ? <Hint>{`You are near: ${hereLabel}${herePlace ? ` · ${herePlace}` : ''}`}</Hint> : null}
              {placeError ? <Notice tone="gold">{placeError}</Notice> : null}
            </>
          ) : null}
          <Field label="Add a time or twist" value={note} onChangeText={setNote} autoCapitalize="sentences" />
          <NeonButton label="Lock the plan" disabled={busy || !idea || (movement && isMovementText(idea) && !placeReady)} onPress={() => void onSubmit({ idea, note, headed, herePlace })} />
        </>
      ) : null}

      {(activity.gameKind === 'gratitude' || activity.gameKind === 'prompt') && !myPayload ? (
        <>
          <Hint>{String(activity.payload.prompt || activity.description)}</Hint>
          <Field label="Your note" value={message} onChangeText={setMessage} multiline autoCapitalize="sentences" />
          <NeonButton label="Send" disabled={busy} onPress={() => void onSubmit({ message })} />
        </>
      ) : null}

      {activity.gameKind === 'doodle' && !myPayload ? (
        <>
          <Hint>{String(activity.payload.prompt || 'Draw the prompt')}</Hint>
          <View
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderGrant={(event) => {
              const { locationX, locationY } = event.nativeEvent;
              setStrokes((current) => [...current, [{ x: locationX / 280, y: locationY / 180 }]]);
            }}
            onResponderMove={(event) => {
              const { locationX, locationY } = event.nativeEvent;
              setStrokes((current) => {
                const next = current.map((stroke) => [...stroke]);
                next[next.length - 1]?.push({ x: locationX / 280, y: locationY / 180 });
                return next;
              });
            }}
            style={{ height: 180, borderRadius: 12, backgroundColor: '#fff', overflow: 'hidden' }}
          >
            {strokes.flat().map((point, index) => (
              <View
                key={`${point.x}-${point.y}-${index}`}
                style={{ position: 'absolute', left: point.x * 280, top: point.y * 180, width: 6, height: 6, borderRadius: 3, backgroundColor: '#9d174d' }}
              />
            ))}
          </View>
          <NeonButton label="Clear" tone="ghost" onPress={() => setStrokes([])} />
          <NeonButton label="Send doodle" disabled={busy} onPress={() => void onSubmit({ strokes })} />
        </>
      ) : null}

      {myPayload && !canGuess ? (
        <View style={{ gap: 4 }}>
          <Text style={{ color: shell.white, fontWeight: '700' }}>Your side is in.</Text>
          {!partnerPayload ? <Hint>Waiting on them to keep the streak alive.</Hint> : null}
          {partnerPayload && typeof partnerPayload.message === 'string' ? <Hint>{`Them: ${partnerPayload.message}`}</Hint> : null}
          {partnerPayload && typeof partnerPayload.caption === 'string' ? <Hint>{`Them: ${String(partnerPayload.emoji || '')} ${partnerPayload.caption}`}</Hint> : null}
        </View>
      ) : null}

      <NeonButton label="Close" tone="ghost" onPress={onClose} />
    </View>
  );
}
