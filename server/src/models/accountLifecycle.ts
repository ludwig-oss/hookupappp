import { readFile, writeFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres, withTransaction } from '../db/index.js';
import { deleteProductExtrasForUser } from './productExtras.js';
import { getDbContext, runWithSystem } from '../db/context.js';
import { deletePostsByUser } from './posts.js';
import { deleteUserSettings } from './settings.js';
import { deleteUserRecord, getUserById, updateUserProfile, type User } from './user.js';
import { releaseUsername } from './usernameRegistry.js';
import { useCloudinary } from '../utils/storage.js';

const DATA_DIR = join(process.cwd(), 'server', 'data');

const JSON_STORES = [
  'settings.json',
  'messages.json',
  'activity-interests.json',
  'activity-precomm.json',
  'buzzes.json',
  'interests.json',
  'preferences.json',
  'date-match-queue.json',
  'date-matches.json',
  'date-match-pitches.json',
  'walk-interests.json',
  'walk-proximity-dismissals.json',
  'guide-wallets.json',
  'guide-wallet-transactions.json',
  'guide-withdrawals.json',
  'gamification.json',
  'recap-recaps.json',
  'premium.json',
  'conversation-states.json',
  'referrals.json',
  'referral-redemptions.json',
  'review-gate.json',
  'support-chat.json',
  'support-tickets.json',
  'app-feedback.json',
  'green-flag-invites.json',
  'green-flags.json',
  'date-checkins.json',
  'feature-feedback.json',
  'daily-momentum.json',
  'live-scene.json',
  'scene-challenges.json',
  'double-date-links.json',
  'security-audit.json',
  'missed-vibes.json',
  'profile-reactions.json',
  'hashed-contacts.json',
  'inner-circle.json',
  'interaction-history.json',
  'circle-overlap-decisions.json',
  'nearby-hints.json',
  'vibe-waves.json',
];

function mentionsUser(row: unknown, userId: string): boolean {
  if (!row || typeof row !== 'object') return false;
  const record = row as Record<string, unknown>;
  const keys = ['userId', 'fromUserId', 'toUserId', 'userId1', 'userId2', 'ownerId', 'payerUserId', 'userA', 'userB', 'targetUserId', 'friendUserId', 'viewerId', 'targetId'];
  return keys.some((key) => record[key] != null && String(record[key]) === userId);
}

async function stripJsonStore(fileName: string, userId: string): Promise<void> {
  const path = join(DATA_DIR, fileName);
  try {
    const parsed = JSON.parse(await readFile(path, 'utf8')) as unknown;
    if (Array.isArray(parsed)) {
      const next = parsed.filter((row) => !mentionsUser(row, userId));
      if (next.length !== parsed.length) await writeFile(path, JSON.stringify(next, null, 2));
      return;
    }
    if (parsed && typeof parsed === 'object') {
      const record = parsed as Record<string, unknown>;
      if (record[userId] !== undefined) {
        delete record[userId];
        await writeFile(path, JSON.stringify(record, null, 2));
      }
    }
  } catch {
    /* Store is absent or not JSON. Account deletion still continues. */
  }
}

function mediaUrls(user: User): string[] {
  const urls = [
    user.profilePicture,
    ...(user.stories || []).map((story) => story.mediaUrl),
    ...(user.disappearingPhotos || []).map((photo) => photo.imageUrl),
    ...(user.highlights || []).flatMap((highlight) => [
      highlight.coverImage,
      ...(highlight.items || []).map((item) => item.imageUrl),
    ]),
  ];
  return urls.filter((url): url is string => typeof url === 'string' && url.startsWith('http'));
}

async function destroyRemoteMedia(urls: string[]): Promise<void> {
  if (!useCloudinary()) return;
  const { v2: cloudinary } = await import('cloudinary');
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
  const seen = new Set<string>();
  for (const url of urls) {
    const match = url.match(/res\.cloudinary\.com\/[^/]+\/(image|video)\/upload\/(?:v\d+\/)?(.+)\.[a-z0-9]+(?:\?.*)?$/i);
    if (!match) continue;
    const key = `${match[1]}:${match[2]}`;
    if (seen.has(key)) continue;
    seen.add(key);
    await cloudinary.uploader.destroy(match[2], { resource_type: match[1] }).catch(() => undefined);
  }
}

async function deletePostgresRows(userId: string): Promise<void> {
  if (!usePostgres()) return;
  const statements = [
    'DELETE FROM dating_posts WHERE user_id = $1',
    'DELETE FROM messages WHERE from_user_id = $1 OR to_user_id = $1',
    'DELETE FROM activity_interests WHERE from_user_id = $1 OR to_user_id = $1',
    'DELETE FROM connection_buzzes WHERE from_user_id = $1 OR to_user_id = $1',
    'DELETE FROM profile_stories WHERE user_id = $1',
    'DELETE FROM profile_highlights WHERE user_id = $1',
    'DELETE FROM guide_applications WHERE user_id = $1',
    'DELETE FROM wallet_transactions WHERE user_id = $1',
    'DELETE FROM wallet_withdrawals WHERE user_id = $1',
    'DELETE FROM paypal_authorizations WHERE user_id = $1 OR payer_user_id = $1',
    'DELETE FROM guide_wallets WHERE user_id = $1',
    'DELETE FROM reserved_usernames WHERE user_id = $1',
    'DELETE FROM review_gate_states WHERE user_id = $1',
    'DELETE FROM app_feedback WHERE user_id = $1',
    'DELETE FROM support_chat_messages WHERE user_id = $1',
    'DELETE FROM support_tickets WHERE user_id = $1',
    'DELETE FROM conversation_states WHERE user_a = $1 OR user_b = $1',
    'DELETE FROM recap_recaps WHERE user_id = $1',
    'DELETE FROM referrals WHERE owner_user_id = $1',
    'DELETE FROM referral_redemptions WHERE referrer_id = $1 OR referee_id = $1',
    'DELETE FROM green_flag_invites WHERE user_id = $1',
    'DELETE FROM green_flags WHERE user_id = $1',
    'DELETE FROM date_checkins WHERE user_a = $1 OR user_b = $1',
    'DELETE FROM feature_feedback WHERE user_id = $1',
    'DELETE FROM daily_momentum WHERE user_id = $1',
    'DELETE FROM live_scene_status WHERE user_id = $1',
    'DELETE FROM scene_challenges WHERE from_user_id = $1 OR to_user_id = $1',
    'DELETE FROM dance_pairs WHERE user_a = $1 OR user_b = $1',
    'DELETE FROM dance_pair_locks WHERE user_id = $1',
    'DELETE FROM double_date_links WHERE user_a = $1 OR user_b = $1',
    'DELETE FROM security_audit_log WHERE user_id = $1',
    'DELETE FROM missed_vibes WHERE user_id = $1 OR target_user_id = $1',
    'DELETE FROM profile_reactions WHERE from_user_id = $1 OR to_user_id = $1',
    'DELETE FROM hashed_contacts WHERE user_id = $1',
    'DELETE FROM inner_circle_links WHERE user_id = $1 OR friend_user_id = $1',
    'DELETE FROM interaction_history WHERE user_a = $1 OR user_b = $1',
    'DELETE FROM vibe_waves WHERE from_user_id = $1 OR to_user_id = $1',
    'DELETE FROM circle_overlap_decisions WHERE viewer_id = $1 OR target_id = $1',
    'DELETE FROM nearby_hint_state WHERE user_id = $1',
    'DELETE FROM shared_streak_sessions WHERE streak_id IN (SELECT id FROM shared_streaks WHERE user_a = $1 OR user_b = $1)',
    'DELETE FROM shared_streaks WHERE user_a = $1 OR user_b = $1',
    'UPDATE shared_activities SET creator_user_id = NULL WHERE creator_user_id = $1',
    'DELETE FROM users WHERE id = $1',
  ];
  await withTransaction(async (client) => {
    for (const sql of statements) {
      await client.query(sql, [userId]);
    }
  });
}

export async function setAccountPaused(userId: string, paused: boolean): Promise<User | null> {
  const user = await updateUserProfile(userId, { isPaused: paused });
  if (paused && user) await stripJsonStore('date-match-queue.json', String(user.id));
  return user;
}

export async function purgeAccount(userId: string): Promise<void> {
  const ctx = getDbContext();
  if (ctx?.mode === 'user') {
    if (ctx.userId !== userId) {
      const err = new Error('Forbidden');
      (err as Error & { status?: number }).status = 403;
      throw err;
    }
    return runWithSystem(() => purgeAccount(userId));
  }
  if (ctx?.mode !== 'system') {
    const err = new Error('Forbidden');
    (err as Error & { status?: number }).status = 403;
    throw err;
  }
  const user = await getUserById(userId);
  if (!user) {
    const err = new Error('Account not found');
    (err as Error & { status?: number }).status = 404;
    throw err;
  }
  const { isFounderUser } = await import('./founder.js');
  if (isFounderUser(user)) {
    const err = new Error('The founder account cannot be deleted.');
    (err as Error & { status?: number }).status = 403;
    throw err;
  }
  const id = String(user.id);
  const postUrls = await deletePostsByUser(id);
  await destroyRemoteMedia([...mediaUrls(user), ...postUrls]);
  await deletePostgresRows(id);
  await deleteUserSettings(id).catch(() => undefined);
  await deleteProductExtrasForUser(id).catch(() => undefined);
  const { deleteSharedStreaksForUser } = await import('./sharedStreaks.js');
  await deleteSharedStreaksForUser(id).catch(() => undefined);
  const { deleteEmojiChallengesForUser } = await import('./emojiChallenge.js');
  await deleteEmojiChallengesForUser(id).catch(() => undefined);
  const { deleteVoiceSpeedForUser } = await import('./voiceSpeedDate.js');
  await deleteVoiceSpeedForUser(id).catch(() => undefined);
  const { deleteVideoDiscoveryForUser } = await import('./videoDiscovery.js');
  await deleteVideoDiscoveryForUser(id).catch(() => undefined);
  const { deleteMatchHealthForUser } = await import('./matchHealth.js');
  await deleteMatchHealthForUser(id).catch(() => undefined);
  const { deleteRadarForUser } = await import('../features/social-suite/radarService.js');
  await deleteRadarForUser(id).catch(() => undefined);
  const { deleteGlowupDataForUser } = await import('../features/social-suite/glowupService.js');
  await deleteGlowupDataForUser(id).catch(() => undefined);
  if (user.username) await releaseUsername(user.username, id).catch(() => undefined);
  for (const fileName of JSON_STORES) {
    await stripJsonStore(fileName, id);
  }
  await deleteUserRecord(id);
}
