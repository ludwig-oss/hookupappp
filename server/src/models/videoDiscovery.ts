import { access, readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { runWithSystem } from '../db/context.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';
import { getAllUsers, getUserById, type User } from './user.js';
import { getUserPreference } from './discover.js';
import { ensureMatchConversation } from './chat.js';

export type VideoKind = 'personal' | 'goals';
export type ReelMatchStatus = 'active' | 'vault' | 'cleared';

export interface VideoComment {
  id: string;
  postId: string;
  userId: string;
  userName: string;
  content: string;
  replyToId: string | null;
  replyToUserName: string | null;
  createdAt: string;
}

export interface VideoPost {
  id: string;
  userId: string;
  kind: VideoKind;
  mediaUrl: string;
  caption: string;
  narration: string | null;
  createdAt: string;
}

export interface VideoWatch {
  userId: string;
  postId: string;
  watchedAt: string;
  decision: 'chat' | 'reject' | null;
}

export interface VideoUserState {
  userId: string;
  rejectStreak: number;
  lastOverrideAt: string | null;
  lastOverrideUserId: string | null;
}

export interface DailyReel {
  id: string;
  userId: string;
  promptId: string;
  promptText: string;
  mediaUrl: string;
  mediaType: 'photo' | 'video';
  caption: string;
  day: string;
  createdAt: string;
}

export interface ReelMatch {
  userId: string;
  otherUserId: string;
  status: ReelMatchStatus;
  score: number;
  createdAt: string;
}

interface Store {
  posts: VideoPost[];
  comments: VideoComment[];
  watches: VideoWatch[];
  states: VideoUserState[];
  reels: DailyReel[];
  reelMatches: ReelMatch[];
}

export const DAILY_PROMPTS = [
  { id: 'work', text: 'At work' },
  { id: 'commute', text: 'Something odd on your commute' },
  { id: 'home', text: 'At home' },
  { id: 'shoes', text: 'Your shoes / angle right now' },
  { id: 'hair', text: 'Your hair today' },
] as const;

const ACTIVE_MATCH_LIMIT = 3;
const REJECT_OVERRIDE_AT = 3;
const REPOST_HOSTS = ['youtube.com', 'youtu.be', 'tiktok.com', 'instagram.com', 'vimeo.com', 'facebook.com'];

const PATH_CANDIDATES = [
  join(process.cwd(), 'data', 'video-discovery.json'),
  join(process.cwd(), 'server', 'data', 'video-discovery.json'),
];

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function featuredVideoMode(): VideoKind {
  const slot = Math.floor(Date.now() / (6 * 60 * 60 * 1000));
  return slot % 2 === 1 ? 'goals' : 'personal';
}

export function todaysPrompt() {
  const day = Math.floor(Date.now() / 86_400_000);
  return DAILY_PROMPTS[day % DAILY_PROMPTS.length];
}

function emptyStore(): Store {
  return { posts: [], comments: [], watches: [], states: [], reels: [], reelMatches: [] };
}

async function storePath(): Promise<string> {
  for (const path of PATH_CANDIDATES) {
    try {
      await access(path);
      return path;
    } catch {
      /* next */
    }
  }
  const cwd = process.cwd().replace(/\\/g, '/');
  return cwd.endsWith('/server') ? PATH_CANDIDATES[0] : PATH_CANDIDATES[1];
}

async function readJson(): Promise<Store> {
  try {
    const parsed = JSON.parse(await readFile(await storePath(), 'utf8')) as Partial<Store>;
    return {
      posts: Array.isArray(parsed.posts) ? parsed.posts : [],
      comments: Array.isArray(parsed.comments) ? parsed.comments : [],
      watches: Array.isArray(parsed.watches) ? parsed.watches : [],
      states: Array.isArray(parsed.states) ? parsed.states : [],
      reels: Array.isArray(parsed.reels) ? parsed.reels : [],
      reelMatches: Array.isArray(parsed.reelMatches) ? parsed.reelMatches : [],
    };
  } catch {
    return emptyStore();
  }
}

async function writeJson(store: Store): Promise<void> {
  await writeJsonFile(await storePath(), store);
}

function tokens(user: Pick<User, 'interests' | 'improvementCategories' | 'dateLookingFor'>): string[] {
  return [...(user.interests || []), ...(user.improvementCategories || []), ...(user.dateLookingFor || [])]
    .map((item) => String(item).toLowerCase().trim())
    .filter(Boolean);
}

async function compatibilityScore(viewer: User, candidate: User): Promise<number> {
  const mine = new Set(tokens(viewer));
  const shared = tokens(candidate).filter((token) => mine.has(token));
  let score = 12 + shared.length * 10;
  if (viewer.city && candidate.city && viewer.city.toLowerCase() === candidate.city.toLowerCase()) score += 8;
  const myPref = await getUserPreference(viewer.id);
  const theirPref = await getUserPreference(candidate.id);
  if (myPref && theirPref) {
    const overlap = (myPref.lookingFor || []).some((item) => (theirPref.lookingFor || []).includes(item));
    if (overlap) score += 10;
  }
  return score;
}

function assertOriginalMedia(url: string, kind: 'video' | 'photo' | 'either') {
  const raw = String(url || '').trim();
  if (!raw) throw new Error('Add a photo or video of yourself.');
  const lower = raw.toLowerCase();
  if (REPOST_HOSTS.some((host) => lower.includes(host))) {
    throw new Error('Post your own clip. Generic reposts are not allowed.');
  }
  const videoOk = lower.startsWith('data:video/') || /\.(mp4|webm|mov)(\?|$)/i.test(lower) || lower.includes('/video');
  const photoOk = lower.startsWith('data:image/') || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(lower) || lower.includes('/image');
  if (kind === 'video' && !(videoOk || lower.startsWith('http'))) {
    throw new Error('Upload a video of yourself.');
  }
  if (kind === 'photo' && !(photoOk || lower.startsWith('http'))) {
    throw new Error('Upload a photo or video from your day.');
  }
  if (raw.length > 6_000_000) throw new Error('That file is too large.');
  return raw;
}

async function listPosts(): Promise<VideoPost[]> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM video_feed_posts ORDER BY created_at DESC');
    return res.rows.map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      kind: row.kind === 'goals' ? 'goals' : 'personal',
      mediaUrl: String(row.media_url),
      caption: String(row.caption || ''),
      narration: row.narration ? String(row.narration) : null,
      createdAt: new Date(row.created_at).toISOString(),
    }));
  }
  return (await readJson()).posts;
}

async function savePost(post: VideoPost): Promise<void> {
  if (usePostgres()) {
    await query(
      `INSERT INTO video_feed_posts (id, user_id, kind, media_url, caption, narration, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (id) DO UPDATE SET caption = EXCLUDED.caption, narration = EXCLUDED.narration`,
      [post.id, post.userId, post.kind, post.mediaUrl, post.caption, post.narration, post.createdAt]
    );
    return;
  }
  const store = await readJson();
  store.posts = [post, ...store.posts.filter((row) => row.id !== post.id)];
  await writeJson(store);
}

async function listComments(postId?: string): Promise<VideoComment[]> {
  if (usePostgres()) {
    const res = postId
      ? await query('SELECT * FROM video_feed_comments WHERE post_id = $1 ORDER BY created_at ASC', [postId])
      : await query('SELECT * FROM video_feed_comments ORDER BY created_at ASC');
    return res.rows.map((row) => ({
      id: String(row.id),
      postId: String(row.post_id),
      userId: String(row.user_id),
      userName: String(row.user_name),
      content: String(row.content),
      replyToId: row.reply_to_id ? String(row.reply_to_id) : null,
      replyToUserName: row.reply_to_user_name ? String(row.reply_to_user_name) : null,
      createdAt: new Date(row.created_at).toISOString(),
    }));
  }
  const comments = (await readJson()).comments;
  return postId ? comments.filter((row) => row.postId === postId) : comments;
}

async function saveComment(comment: VideoComment): Promise<void> {
  if (usePostgres()) {
    await query(
      `INSERT INTO video_feed_comments (id, post_id, user_id, user_name, content, reply_to_id, reply_to_user_name, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [comment.id, comment.postId, comment.userId, comment.userName, comment.content, comment.replyToId, comment.replyToUserName, comment.createdAt]
    );
    return;
  }
  const store = await readJson();
  store.comments.push(comment);
  await writeJson(store);
}

async function getWatch(userId: string, postId: string): Promise<VideoWatch | null> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM video_feed_watches WHERE user_id = $1 AND post_id = $2', [userId, postId]);
    const row = res.rows[0];
    if (!row) return null;
    return {
      userId,
      postId,
      watchedAt: new Date(row.watched_at).toISOString(),
      decision: row.decision === 'chat' || row.decision === 'reject' ? row.decision : null,
    };
  }
  return (await readJson()).watches.find((row) => row.userId === userId && row.postId === postId) || null;
}

async function saveWatch(watch: VideoWatch): Promise<void> {
  if (usePostgres()) {
    await query(
      `INSERT INTO video_feed_watches (user_id, post_id, watched_at, decision)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (user_id, post_id) DO UPDATE SET watched_at = EXCLUDED.watched_at, decision = EXCLUDED.decision`,
      [watch.userId, watch.postId, watch.watchedAt, watch.decision]
    );
    return;
  }
  const store = await readJson();
  const idx = store.watches.findIndex((row) => row.userId === watch.userId && row.postId === watch.postId);
  if (idx >= 0) store.watches[idx] = watch;
  else store.watches.push(watch);
  await writeJson(store);
}

async function getState(userId: string): Promise<VideoUserState> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM video_feed_state WHERE user_id = $1', [userId]);
    const row = res.rows[0];
    return {
      userId,
      rejectStreak: Number(row?.reject_streak || 0),
      lastOverrideAt: row?.last_override_at ? new Date(row.last_override_at).toISOString() : null,
      lastOverrideUserId: row?.last_override_user_id ? String(row.last_override_user_id) : null,
    };
  }
  return (await readJson()).states.find((row) => row.userId === userId) || {
    userId,
    rejectStreak: 0,
    lastOverrideAt: null,
    lastOverrideUserId: null,
  };
}

async function saveState(state: VideoUserState): Promise<void> {
  if (usePostgres()) {
    await query(
      `INSERT INTO video_feed_state (user_id, reject_streak, last_override_at, last_override_user_id)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (user_id) DO UPDATE SET
         reject_streak = EXCLUDED.reject_streak,
         last_override_at = EXCLUDED.last_override_at,
         last_override_user_id = EXCLUDED.last_override_user_id`,
      [state.userId, state.rejectStreak, state.lastOverrideAt, state.lastOverrideUserId]
    );
    return;
  }
  const store = await readJson();
  const idx = store.states.findIndex((row) => row.userId === state.userId);
  if (idx >= 0) store.states[idx] = state;
  else store.states.push(state);
  await writeJson(store);
}

async function listReels(): Promise<DailyReel[]> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM daily_reels ORDER BY created_at DESC');
    return res.rows.map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      promptId: String(row.prompt_id),
      promptText: String(row.prompt_text),
      mediaUrl: String(row.media_url),
      mediaType: row.media_type === 'video' ? 'video' : 'photo',
      caption: String(row.caption || ''),
      day: String(row.day),
      createdAt: new Date(row.created_at).toISOString(),
    }));
  }
  return (await readJson()).reels;
}

async function saveReel(reel: DailyReel): Promise<void> {
  if (usePostgres()) {
    await query(
      `INSERT INTO daily_reels (id, user_id, prompt_id, prompt_text, media_url, media_type, caption, day, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (id) DO UPDATE SET caption = EXCLUDED.caption, media_url = EXCLUDED.media_url`,
      [reel.id, reel.userId, reel.promptId, reel.promptText, reel.mediaUrl, reel.mediaType, reel.caption, reel.day, reel.createdAt]
    );
    return;
  }
  const store = await readJson();
  store.reels = [reel, ...store.reels.filter((row) => row.id !== reel.id)];
  await writeJson(store);
}

async function listReelMatches(userId?: string): Promise<ReelMatch[]> {
  if (usePostgres()) {
    const res = userId
      ? await query('SELECT * FROM daily_reel_matches WHERE user_id = $1', [userId])
      : await query('SELECT * FROM daily_reel_matches');
    return res.rows.map((row) => ({
      userId: String(row.user_id),
      otherUserId: String(row.other_user_id),
      status: row.status === 'vault' || row.status === 'cleared' ? row.status : 'active',
      score: Number(row.score || 0),
      createdAt: new Date(row.created_at).toISOString(),
    }));
  }
  const rows = (await readJson()).reelMatches;
  return userId ? rows.filter((row) => row.userId === userId) : rows;
}

async function saveReelMatch(match: ReelMatch): Promise<void> {
  if (usePostgres()) {
    await query(
      `INSERT INTO daily_reel_matches (user_id, other_user_id, status, score, created_at)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (user_id, other_user_id) DO UPDATE SET status = EXCLUDED.status, score = EXCLUDED.score`,
      [match.userId, match.otherUserId, match.status, match.score, match.createdAt]
    );
    return;
  }
  const store = await readJson();
  const idx = store.reelMatches.findIndex((row) => row.userId === match.userId && row.otherUserId === match.otherUserId);
  if (idx >= 0) store.reelMatches[idx] = match;
  else store.reelMatches.push(match);
  await writeJson(store);
}

async function publicAuthor(userId: string) {
  const user = await getUserById(userId);
  return {
    id: userId,
    name: user?.name || 'Someone',
    profilePicture: user?.profilePicture || null,
    city: user?.city || null,
  };
}

async function decoratePost(post: VideoPost, viewerId: string) {
  const comments = await listComments(post.id);
  const watch = await getWatch(viewerId, post.id);
  return {
    ...post,
    author: await publicAuthor(post.userId),
    comments,
    commentCount: comments.length,
    watched: Boolean(watch),
    decision: watch?.decision || null,
  };
}

async function seedIfEmpty(): Promise<void> {
  const users = (await getAllUsers()).filter((user) => user.profileSetupComplete !== false).slice(0, 8);
  const sample = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
  const posts = await listPosts();
  if (!posts.length) {
    for (const [index, user] of users.entries()) {
      await savePost({
        id: `seed-video-personal-${user.id}`,
        userId: user.id,
        kind: 'personal',
        mediaUrl: sample,
        caption: 'A clip from my day.',
        narration: null,
        createdAt: new Date(Date.now() - index * 3600_000).toISOString(),
      });
      await savePost({
        id: `seed-video-goals-${user.id}`,
        userId: user.id,
        kind: 'goals',
        mediaUrl: sample,
        caption: 'Talking through my goals for this year.',
        narration: 'I want a calmer routine, honest conversation, and a trip I can plan with someone.',
        createdAt: new Date(Date.now() - index * 1800_000).toISOString(),
      });
    }
  }
  const day = todayKey();
  const reels = await listReels();
  if (!reels.some((reel) => reel.day === day)) {
    const prompt = todaysPrompt();
    for (const [index, user] of users.entries()) {
      await saveReel({
        id: `seed-reel-${day}-${user.id}`,
        userId: user.id,
        promptId: prompt.id,
        promptText: prompt.text,
        mediaUrl: user.profilePicture || sample,
        mediaType: user.profilePicture ? 'photo' : 'video',
        caption: prompt.text,
        day,
        createdAt: new Date(Date.now() - index * 900_000).toISOString(),
      });
    }
  }
}

export async function getVideoFeed(userId: string, mode?: string) {
  return runWithSystem(async () => {
    await seedIfEmpty();
    const me = await getUserById(userId);
    const blocked = new Set([...(me?.blockedUsers || []), ...(me?.unmatchedUsers || [])].map(String));
    const featured = featuredVideoMode();
    const kind = mode === 'goals' || mode === 'personal' ? mode : featured;
    const posts = (await listPosts()).filter((post) => post.kind === kind && post.userId !== userId && !blocked.has(post.userId));
    const mine = (await listPosts()).filter((post) => post.userId === userId);
    const state = await getState(userId);
    return {
      featuredMode: featured,
      mode: kind,
      goalsFeatured: featured === 'goals',
      rejectStreak: state.rejectStreak,
      override: state.lastOverrideUserId
        ? { userId: state.lastOverrideUserId, prompt: 'Give it a chance' }
        : null,
      posts: await Promise.all(posts.map((post) => decoratePost(post, userId))),
      mine: await Promise.all(mine.map((post) => decoratePost(post, userId))),
    };
  });
}

export async function getVideoPost(userId: string, postId: string) {
  const post = (await runWithSystem(() => listPosts())).find((row) => row.id === postId);
  if (!post) throw new Error('Video not found.');
  return decoratePost(post, userId);
}

export async function createVideoPost(
  userId: string,
  body: { kind?: string; mediaUrl?: string; caption?: string; narration?: string; selfieConfirmed?: boolean }
) {
  if (!body.selfieConfirmed) throw new Error('Confirm this video is of you and your daily activity.');
  const kind: VideoKind = body.kind === 'goals' ? 'goals' : 'personal';
  const mediaUrl = assertOriginalMedia(String(body.mediaUrl || ''), 'video');
  const caption = String(body.caption || '').trim();
  if (caption.length < 3) throw new Error('Add a short caption about this clip.');
  const narration = kind === 'goals' ? String(body.narration || caption).trim() : null;
  if (kind === 'goals' && (!narration || narration.length < 8)) {
    throw new Error('Narrate your life, dreams, or goals for this mode.');
  }
  const post: VideoPost = {
    id: `video-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    userId,
    kind,
    mediaUrl,
    caption,
    narration,
    createdAt: new Date().toISOString(),
  };
  await runWithSystem(() => savePost(post));
  return decoratePost(post, userId);
}

export async function addVideoComment(
  userId: string,
  postId: string,
  content: string,
  replyToId?: string | null
) {
  const text = String(content || '').trim();
  if (!text) throw new Error('Write a comment.');
  const post = (await runWithSystem(() => listPosts())).find((row) => row.id === postId);
  if (!post) throw new Error('Video not found.');
  const me = await getUserById(userId);
  const parent = replyToId ? (await listComments(postId)).find((row) => row.id === replyToId) : null;
  const comment: VideoComment = {
    id: `vc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    postId,
    userId,
    userName: me?.name || 'You',
    content: text.slice(0, 500),
    replyToId: parent?.id || null,
    replyToUserName: parent?.userName || null,
    createdAt: new Date().toISOString(),
  };
  await runWithSystem(() => saveComment(comment));
  return getVideoPost(userId, postId);
}

export async function markVideoWatched(userId: string, postId: string) {
  const existing = await getWatch(userId, postId);
  await runWithSystem(() => saveWatch({
    userId,
    postId,
    watchedAt: new Date().toISOString(),
    decision: existing?.decision || null,
  }));
  return getVideoPost(userId, postId);
}

async function pickHighCompatibility(userId: string, exclude: Set<string>) {
  const me = await getUserById(userId);
  if (!me) return null;
  const authors = [...new Set((await listPosts()).map((post) => post.userId))].filter((id) => id !== userId && !exclude.has(id));
  let best: { user: User; score: number } | null = null;
  for (const id of authors) {
    const candidate = await getUserById(id);
    if (!candidate || candidate.isPaused) continue;
    const score = await compatibilityScore(me, candidate);
    if (!best || score > best.score) best = { user: candidate, score };
  }
  return best;
}

export async function decideVideo(userId: string, postId: string, action: 'chat' | 'reject') {
  const post = (await runWithSystem(() => listPosts())).find((row) => row.id === postId);
  if (!post) throw new Error('Video not found.');
  await markVideoWatched(userId, postId);
  await runWithSystem(() => saveWatch({
    userId,
    postId,
    watchedAt: new Date().toISOString(),
    decision: action,
  }));
  const state = await getState(userId);
  if (action === 'chat') {
    state.rejectStreak = 0;
    await runWithSystem(() => saveState(state));
    try {
      await ensureMatchConversation(userId, post.userId, 'You watched their video and started chatting.');
    } catch {
      /* chat capacity can hold the opener; the prompt still stands */
    }
    return {
      post: await getVideoPost(userId, postId),
      chatUserId: post.userId,
      prompt: 'Want to start chatting?',
      override: null,
    };
  }

  state.rejectStreak += 1;
  let override: { userId: string; name: string; prompt: string } | null = null;
  if (state.rejectStreak >= REJECT_OVERRIDE_AT) {
    const blocked = new Set<string>([post.userId]);
    const pick = await pickHighCompatibility(userId, blocked);
    if (pick) {
      try {
        await ensureMatchConversation(
          userId,
          pick.user.id,
          'Give it a chance — we paired you with a high-compatibility match after a few skips.'
        );
      } catch {
        /* still surface the override prompt */
      }
      state.rejectStreak = 0;
      state.lastOverrideAt = new Date().toISOString();
      state.lastOverrideUserId = pick.user.id;
      override = { userId: pick.user.id, name: pick.user.name, prompt: 'Give it a chance' };
    }
  }
  await runWithSystem(() => saveState(state));
  return {
    post: await getVideoPost(userId, postId),
    chatUserId: override?.userId || null,
    prompt: override ? 'Give it a chance' : null,
    override,
    rejectStreak: state.rejectStreak,
  };
}

async function promoteVault(userId: string) {
  const rows = await listReelMatches(userId);
  const active = rows.filter((row) => row.status === 'active');
  const vault = rows.filter((row) => row.status === 'vault').sort((a, b) => b.score - a.score);
  let slots = ACTIVE_MATCH_LIMIT - active.length;
  for (const row of vault) {
    if (slots <= 0) break;
    row.status = 'active';
    await saveReelMatch(row);
    try {
      await ensureMatchConversation(userId, row.otherUserId, 'A Potential Match unlocked. Say hi when you are ready.');
    } catch {
      /* keep the slot even if chat capacity is full */
    }
    slots -= 1;
  }
}

async function upsertReelMatch(userId: string, otherUserId: string, score: number) {
  if (userId === otherUserId) return;
  const existing = (await listReelMatches(userId)).find((row) => row.otherUserId === otherUserId);
  if (existing && existing.status !== 'cleared') {
    existing.score = Math.max(existing.score, score);
    await saveReelMatch(existing);
    return;
  }
  const activeCount = (await listReelMatches(userId)).filter((row) => row.status === 'active').length;
  const status: ReelMatchStatus = activeCount < ACTIVE_MATCH_LIMIT ? 'active' : 'vault';
  await saveReelMatch({
    userId,
    otherUserId,
    status,
    score,
    createdAt: new Date().toISOString(),
  });
  if (status === 'active') {
    try {
      await ensureMatchConversation(userId, otherUserId, 'You matched from today\'s daily reel. Say hi!');
    } catch {
      /* vault-like hold if chat capacity is full */
    }
  }
}

async function matchFromReel(posterId: string) {
  const me = await getUserById(posterId);
  if (!me) return;
  const day = todayKey();
  const todays = (await listReels()).filter((reel) => reel.day === day && reel.userId !== posterId);
  const ranked: Array<{ userId: string; score: number }> = [];
  for (const reel of todays) {
    const other = await getUserById(reel.userId);
    if (!other || other.isPaused) continue;
    if ((me.blockedUsers || []).includes(other.id) || (other.blockedUsers || []).includes(posterId)) continue;
    let score = await compatibilityScore(me, other);
    if (reel.promptId === todaysPrompt().id) score += 8;
    ranked.push({ userId: other.id, score });
  }
  ranked.sort((a, b) => b.score - a.score);
  for (const row of ranked.slice(0, 8)) {
    await upsertReelMatch(posterId, row.userId, row.score);
    await upsertReelMatch(row.userId, posterId, row.score);
  }
  await promoteVault(posterId);
}

export async function getDailyReels(userId: string) {
  return runWithSystem(async () => {
    await seedIfEmpty();
    await promoteVault(userId);
    const day = todayKey();
    const prompt = todaysPrompt();
    const reels = (await listReels()).filter((reel) => reel.day === day);
    const mine = reels.filter((reel) => reel.userId === userId);
    const matches = await listReelMatches(userId);
    const decorateMatch = async (row: ReelMatch, hidden: boolean) => {
      const author = await publicAuthor(row.otherUserId);
      return {
        ...row,
        name: hidden ? 'Potential match' : author.name,
        profilePicture: hidden ? null : author.profilePicture,
        blurred: hidden,
      };
    };
    return {
      day,
      prompt,
      prompts: DAILY_PROMPTS,
      activeLimit: ACTIVE_MATCH_LIMIT,
      reels: await Promise.all(reels.map(async (reel) => ({ ...reel, author: await publicAuthor(reel.userId) }))),
      mine,
      activeMatches: await Promise.all(matches.filter((row) => row.status === 'active').map((row) => decorateMatch(row, false))),
      potentialMatches: await Promise.all(matches.filter((row) => row.status === 'vault').map((row) => decorateMatch(row, true))),
      vaultCount: matches.filter((row) => row.status === 'vault').length,
    };
  });
}

export async function createDailyReel(
  userId: string,
  body: { promptId?: string; mediaUrl?: string; mediaType?: string; caption?: string }
) {
  const prompt = DAILY_PROMPTS.find((item) => item.id === body.promptId) || todaysPrompt();
  const mediaType = body.mediaType === 'video' ? 'video' : 'photo';
  const mediaUrl = assertOriginalMedia(String(body.mediaUrl || ''), mediaType === 'video' ? 'video' : 'either');
  const reel: DailyReel = {
    id: `reel-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    userId,
    promptId: prompt.id,
    promptText: prompt.text,
    mediaUrl,
    mediaType,
    caption: String(body.caption || prompt.text).trim().slice(0, 180),
    day: todayKey(),
    createdAt: new Date().toISOString(),
  };
  await runWithSystem(async () => {
    await saveReel(reel);
    await matchFromReel(userId);
  });
  return getDailyReels(userId);
}

export async function interactReelMatch(userId: string, otherUserId: string) {
  const row = (await listReelMatches(userId)).find((item) => item.otherUserId === otherUserId);
  if (!row || row.status === 'cleared') throw new Error('Match not found.');
  if (row.status === 'vault') throw new Error('This Potential Match is still locked.');
  try {
    await ensureMatchConversation(userId, otherUserId, 'You matched from today\'s daily reel. Say hi!');
  } catch {
    /* chat may already exist */
  }
  return getDailyReels(userId);
}

export async function clearReelMatch(userId: string, otherUserId: string) {
  const row = (await listReelMatches(userId)).find((item) => item.otherUserId === otherUserId);
  if (!row) throw new Error('Match not found.');
  row.status = 'cleared';
  await runWithSystem(async () => {
    await saveReelMatch(row);
    await promoteVault(userId);
  });
  return getDailyReels(userId);
}

export async function listReelMatchesForHealth(userId: string): Promise<string | null> {
  const rows = await runWithSystem(() => listReelMatches(userId));
  const latest = rows
    .filter((row) => row.status === 'active' || row.status === 'vault')
    .map((row) => row.createdAt)
    .sort()
    .pop();
  return latest || null;
}

export async function deleteVideoDiscoveryForUser(userId: string): Promise<void> {
  await runWithSystem(async () => {
    if (usePostgres()) {
      await query('DELETE FROM video_feed_comments WHERE user_id = $1', [userId]);
      await query('DELETE FROM video_feed_watches WHERE user_id = $1', [userId]);
      await query('DELETE FROM video_feed_posts WHERE user_id = $1', [userId]);
      await query('DELETE FROM video_feed_state WHERE user_id = $1', [userId]);
      await query('DELETE FROM daily_reels WHERE user_id = $1', [userId]);
      await query('DELETE FROM daily_reel_matches WHERE user_id = $1 OR other_user_id = $1', [userId]);
      return;
    }
    const store = await readJson();
    store.posts = store.posts.filter((row) => row.userId !== userId);
    store.comments = store.comments.filter((row) => row.userId !== userId);
    store.watches = store.watches.filter((row) => row.userId !== userId);
    store.states = store.states.filter((row) => row.userId !== userId);
    store.reels = store.reels.filter((row) => row.userId !== userId);
    store.reelMatches = store.reelMatches.filter((row) => row.userId !== userId && row.otherUserId !== userId);
    await writeJson(store);
  });
}
