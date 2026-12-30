import { query } from './index.js';
import { getDbContext, runWithSystem } from './context.js';
import type { User, Highlight, HighlightItem, DisappearingPhoto, Story, StoryAudience } from '../models/user.js';
import { inferMediaTypeFromUrl } from '../utils/mediaType.js';
import { gmailLocal } from '../utils/mailbox.js';
import * as profileMedia from './pg-profile-media.js';

const USER_COLS = 'id, email, password, name, username, data';

const SECRET_DATA_KEYS = [
  'resetToken',
  'resetTokenExpiry',
  'pinRecoveryToken',
  'pinRecoveryAnswer',
  'pinRecoveryExpiry',
  'emailVerificationToken',
  'emailVerificationTokenExpiry',
  'emailVerificationCode',
  'emailVerificationCodeExpiry',
  'loginCode',
  'loginCodeExpiry',
  'backupPasswordHash',
  'passwordHint1',
  'passwordHint2',
  'passwordHint3',
  'backupPasswordHint1',
  'backupPasswordHint2',
  'backupPasswordHint3',
];

function canReadSecrets(targetUserId?: string): boolean {
  const ctx = getDbContext();
  if (ctx?.mode === 'system') return true;
  return Boolean(ctx?.mode === 'user' && targetUserId && ctx.userId === targetUserId);
}

function userColumns(targetUserId?: string): string {
  if (canReadSecrets(targetUserId)) return USER_COLS;
  const data = SECRET_DATA_KEYS.reduce((expr, key) => `(${expr} - '${key}')`, 'data');
  return `id, email, ''::text AS password, name, username, ${data} AS data`;
}

function rowToUser(row: { id: string; email: string; password: string; name: string; username: string; data: unknown }): User {
  const dataRaw = row.data;
  const data = (
    typeof dataRaw === 'string'
      ? (() => {
          try {
            return JSON.parse(dataRaw) as Record<string, unknown>;
          } catch {
            return {};
          }
        })()
      : (dataRaw as Record<string, unknown>)
  ) || {};
  if (!canReadSecrets(row.id)) {
    for (const key of SECRET_DATA_KEYS) delete data[key];
  }
  const parseDate = (v: unknown): Date | string | null => v == null ? null : typeof v === 'string' ? new Date(v) : (v as Date);
  const password = canReadSecrets(row.id) ? row.password : '';
  return {
    id: row.id,
    email: row.email,
    password,
    name: row.name,
    username: row.username,
    phoneNumber: (data.phoneNumber as string) ?? null,
    profilePicture: (data.profilePicture as string) ?? null,
    profileSetupComplete: Boolean(data.profileSetupComplete),
    improvementCategories: Array.isArray(data.improvementCategories) ? data.improvementCategories : [],
    resetToken: (data.resetToken as string) ?? null,
    resetTokenExpiry: parseDate(data.resetTokenExpiry) as Date | string | null,
    pinRecoveryToken: (data.pinRecoveryToken as string) ?? null,
    pinRecoveryAnswer: (data.pinRecoveryAnswer as string) ?? null,
    pinRecoveryExpiry: parseDate(data.pinRecoveryExpiry) as Date | string | null,
    emailVerified: data.emailVerified !== undefined ? Boolean(data.emailVerified) : true,
    emailVerificationToken: (data.emailVerificationToken as string) ?? null,
    emailVerificationTokenExpiry: parseDate(data.emailVerificationTokenExpiry) as Date | string | null,
    emailVerificationCode: (data.emailVerificationCode as string) ?? null,
    emailVerificationCodeExpiry: parseDate(data.emailVerificationCodeExpiry) as Date | string | null,
    blockedUsers: Array.isArray(data.blockedUsers) ? data.blockedUsers : [],
    mutedUsers: Array.isArray(data.mutedUsers) ? data.mutedUsers : [],
    unmatchedUsers: Array.isArray(data.unmatchedUsers) ? data.unmatchedUsers : [],
    highlights: ((data.highlights as unknown[]) || []).map((h: any) => ({
      ...h,
      items: (h.items || []).map((item: HighlightItem) => ({
        ...item,
        createdAt: item.createdAt ? new Date(item.createdAt as string) : new Date(),
        mediaType: item.mediaType || inferMediaTypeFromUrl(item.imageUrl),
      })),
      createdAt: h.createdAt ? new Date(h.createdAt) : new Date(),
      coverImage: h.coverImage || (h.items?.[0]?.imageUrl) || null,
    })),
    stories: ((data.stories as unknown[]) || []).map((raw: unknown) => {
      const s = raw as Story;
      return {
        ...s,
        createdAt: s.createdAt ? new Date(s.createdAt as string) : new Date(),
        expiresAt: s.expiresAt ? new Date(s.expiresAt as string) : new Date(),
        mediaType: s.mediaType || inferMediaTypeFromUrl(s.mediaUrl),
        audience: s.audience === 'closeFriends' ? 'closeFriends' : 'all',
      };
    }),
    closeFriendIds: Array.isArray(data.closeFriendIds) ? data.closeFriendIds.map(String) : [],
    disappearingPhotos: ((data.disappearingPhotos as unknown[]) || []).map((p: any) => ({
      ...p,
      createdAt: p.createdAt ? new Date(p.createdAt) : new Date(),
      views: (p.views || []).map((v: any) => ({ ...v, viewedAt: v.viewedAt ? new Date(v.viewedAt) : new Date() })),
    })),
    location: data.location
      ? { ...(data.location as object), updatedAt: (data.location as any).updatedAt ? new Date((data.location as any).updatedAt) : new Date() }
      : null,
    profiles: ((data.profiles as unknown[]) || []).map((p: any) => ({ ...p, createdAt: p.createdAt ? new Date(p.createdAt) : new Date() })),
    activeProfileId: (data.activeProfileId as string) ?? undefined,
    bio: (data.bio as string) ?? undefined,
    age: (data.age as number) ?? undefined,
    gender: (data.gender as string) ?? undefined,
    height: (data.height as string) ?? undefined,
    interests: Array.isArray(data.interests) ? data.interests : undefined,
    education: (data.education as string) ?? undefined,
    occupation: (data.occupation as string) ?? undefined,
    relationshipStatus: (data.relationshipStatus as string) ?? undefined,
    country: (data.country as string) ?? undefined,
    city: (data.city as string) ?? undefined,
    passwordHint1: (data.passwordHint1 as string) ?? undefined,
    passwordHint2: (data.passwordHint2 as string) ?? undefined,
    passwordHint3: (data.passwordHint3 as string) ?? undefined,
    backupPasswordHint1: (data.backupPasswordHint1 as string) ?? undefined,
    backupPasswordHint2: (data.backupPasswordHint2 as string) ?? undefined,
    backupPasswordHint3: (data.backupPasswordHint3 as string) ?? undefined,
    backupPasswordHash: (data.backupPasswordHash as string) ?? null,
    pinAuth: data.pinAuth === true ? true : data.pinAuth === false ? false : undefined,
    publicFigureLevel: (data.publicFigureLevel as User['publicFigureLevel']) ?? null,
    publicFigureProof: (data.publicFigureProof as string) ?? null,
    publicFigureIdImage: (data.publicFigureIdImage as string) ?? null,
    publicFigureUniqueImage: (data.publicFigureUniqueImage as string) ?? null,
    publicFigureVerified: (data.publicFigureVerified as boolean) ?? undefined,
    publicFigureVerifiedAt: parseDate(data.publicFigureVerifiedAt) as Date | string | null | undefined,
    revealToUserIds: Array.isArray(data.revealToUserIds) ? data.revealToUserIds : undefined,
    celebChatDisappearMode: (data.celebChatDisappearMode as User['celebChatDisappearMode']) ?? undefined,
    celebChatDisappearSeconds: (data.celebChatDisappearSeconds as number) ?? undefined,
    celebMessagesOnlyWhenOpened: (data.celebMessagesOnlyWhenOpened as boolean) ?? undefined,
    photoVerifiedAt: (data.photoVerifiedAt as string) ?? null,
    photoLockNotBefore: (data.photoLockNotBefore as string) ?? null,
    photoLockGrace: data.photoLockGrace === 'week' ? 'week' : null,
    createdAt: (data.createdAt as string) ?? (Number.isFinite(Number(row.id)) && Number(row.id) > 1e12 ? new Date(Number(row.id)).toISOString() : new Date().toISOString()),
    financialTier: (data.financialTier as User['financialTier']) ?? undefined,
    lifeStage: (data.lifeStage as User['lifeStage']) ?? undefined,
    lifeQuizCompleted: (data.lifeQuizCompleted as boolean) ?? undefined,
    lifeQuizGoals: (data.lifeQuizGoals as string) ?? undefined,
    isFamousOrInfluencer: (data.isFamousOrInfluencer as boolean) ?? undefined,
    profileClickCount: (data.profileClickCount as number) ?? undefined,
    profileImpressionCount: (data.profileImpressionCount as number) ?? undefined,
    styleScore: (data.styleScore as number) ?? undefined,
    outdoorWalkEnabled: (data.outdoorWalkEnabled as boolean) ?? undefined,
    homeLocation: (data.homeLocation as User['homeLocation']) ?? undefined,
    nearbyDiscoverable: (data.nearbyDiscoverable as boolean) ?? undefined,
    connectionsVisible: data.connectionsVisible !== undefined ? Boolean(data.connectionsVisible) : undefined,
    schoolHomeHour: (data.schoolHomeHour as number) ?? undefined,
    schoolHomeMinute: (data.schoolHomeMinute as number) ?? undefined,
    schoolNotifyEnabled: (data.schoolNotifyEnabled as boolean) ?? undefined,
    googleId: (data.googleId as string) ?? null,
    googleIds: Array.isArray(data.googleIds) ? data.googleIds.map((id) => String(id)) : undefined,
    facebookId: (data.facebookId as string) ?? null,
    qualifiedCoach: Boolean(data.qualifiedCoach),
    coachStarRating: typeof data.coachStarRating === 'number' ? data.coachStarRating : undefined,
    loginCode: (data.loginCode as string) ?? null,
    loginCodeExpiry: parseDate(data.loginCodeExpiry) as Date | string | null,

    // Enforcement
    suspensionUntil: (data.suspensionUntil as string) ?? null,
    suspensionReason: (data.suspensionReason as string) ?? null,
    meetupNoShowStrikes: (data.meetupNoShowStrikes as number) ?? 0,
    meetupNoShowLastAt: (data.meetupNoShowLastAt as string) ?? null,
    schoolSkipStreak: (data.schoolSkipStreak as number) ?? 0,
    schoolSkipLastDate: (data.schoolSkipLastDate as string) ?? null,
    schoolSkipTotal: (data.schoolSkipTotal as number) ?? 0,
    schoolSkipExceptionLastDate: (data.schoolSkipExceptionLastDate as string) ?? null,
    visibilityReducedUntil: (data.visibilityReducedUntil as string) ?? null,
    visibilityReducedReason: (data.visibilityReducedReason as string) ?? null,
    guideProgramAreasChosenAt: (data.guideProgramAreasChosenAt as string) ?? null,
    guideProgramStartedAt: (data.guideProgramStartedAt as string) ?? null,
    guideProgramEvalDueAt: (data.guideProgramEvalDueAt as string) ?? null,
    guideProgramEvaluatedAt: (data.guideProgramEvaluatedAt as string) ?? null,
    guideProgramGrade: (data.guideProgramGrade as string) ?? null,
    guideProgramProgressed: typeof data.guideProgramProgressed === 'boolean' ? data.guideProgramProgressed : null,
    guideProgramGuideId: (data.guideProgramGuideId as string) ?? null,
    aiGuideId: (data.aiGuideId as string) ?? null,
    dateLookingFor: Array.isArray(data.dateLookingFor) ? (data.dateLookingFor as string[]) : [],
    isPaused: data.isPaused === true,
    isVerified: Boolean(data.isVerified || data.photoVerifiedAt),
    relationshipIntent: (data.relationshipIntent as User['relationshipIntent']) ?? null,
    voicePrompt: (data.voicePrompt as User['voicePrompt']) ?? null,
    referralCode: (data.referralCode as string) ?? null,
    referredBy: (data.referredBy as string) ?? null,
    visibilityBoostUntil: (data.visibilityBoostUntil as string) ?? null,
    discoverVerifiedOnly: data.discoverVerifiedOnly === true,
    discoverRelationshipIntent: (data.discoverRelationshipIntent as string) ?? null,
    blindVibeEnabled: data.blindVibeEnabled === true,
    smoking: (data.smoking as User['smoking']) ?? null,
    drinking: (data.drinking as User['drinking']) ?? null,
    hasKids: (data.hasKids as User['hasKids']) ?? null,
    dealbreakers: Array.isArray(data.dealbreakers) ? (data.dealbreakers as User['dealbreakers']) : [],
    freeTonightUntil: (data.freeTonightUntil as string) ?? null,
    freeTonightActivity: (data.freeTonightActivity as User['freeTonightActivity']) ?? null,
    role: data.role === 'GUIDE' || data.role === 'ADMIN' ? data.role : 'USER',
    sessionCount: typeof data.sessionCount === 'number' ? data.sessionCount : 0,
    lastSessionAt: (data.lastSessionAt as string) ?? null,
    lastFeaturePulseAt: (data.lastFeaturePulseAt as string) ?? null,
    connectionStreak: typeof data.connectionStreak === 'number' ? data.connectionStreak : 0,
    streakFreezeUntil: (data.streakFreezeUntil as string) ?? null,
    lastMomentumCompleteDay: (data.lastMomentumCompleteDay as string) ?? null,
    campusVerified: data.campusVerified === true,
    campusEmail: (data.campusEmail as string) ?? null,
    tokenVersion: typeof data.tokenVersion === 'number' ? data.tokenVersion : 0,
    extraChatSlotUntil: (data.extraChatSlotUntil as string) ?? null,
    reviveTokens: typeof data.reviveTokens === 'number' ? data.reviveTokens : 0,
    nearbyHintsEnabled: data.nearbyHintsEnabled === true,
    hideFromMyCircle: data.hideFromMyCircle !== false,
    connectionMode: data.connectionMode === 'growth' || data.connectionMode === 'both' ? data.connectionMode : 'dating',
    growthGoals: Array.isArray(data.growthGoals) ? (data.growthGoals as string[]) : [],
    growthCanHelp: Array.isArray(data.growthCanHelp) ? (data.growthCanHelp as string[]) : [],
    growthNeedsHelp: Array.isArray(data.growthNeedsHelp) ? (data.growthNeedsHelp as string[]) : [],
    lifeChapters: Array.isArray(data.lifeChapters) ? (data.lifeChapters as string[]) : [],
    comfortViewEnabled: data.comfortViewEnabled === true,
    partnershipStyle: ['traditional_provider', 'proportional_teamwork', 'equal_partnership', 'ambition_growth'].includes(String(data.partnershipStyle || ''))
      ? (data.partnershipStyle as User['partnershipStyle'])
      : null,
    roadmapGoals: Array.isArray(data.roadmapGoals) ? (data.roadmapGoals as User['roadmapGoals']) : [],
  } as User;
}

function userToData(u: Partial<User>): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  const keys = ['phoneNumber', 'profilePicture', 'profileSetupComplete', 'improvementCategories', 'resetToken', 'resetTokenExpiry',
    'pinRecoveryToken', 'pinRecoveryAnswer', 'pinRecoveryExpiry',
    'emailVerified', 'emailVerificationToken', 'emailVerificationTokenExpiry', 'emailVerificationCode', 'emailVerificationCodeExpiry',
    'blockedUsers', 'mutedUsers', 'unmatchedUsers', 'highlights', 'stories', 'closeFriendIds', 'disappearingPhotos', 'location', 'profiles', 'activeProfileId',
    'bio', 'age', 'gender', 'height', 'interests', 'education', 'occupation', 'relationshipStatus', 'country', 'city',
    'passwordHint1', 'passwordHint2', 'passwordHint3', 'backupPasswordHint1', 'backupPasswordHint2', 'backupPasswordHint3', 'backupPasswordHash', 'pinAuth', 'publicFigureLevel', 'publicFigureProof', 'publicFigureIdImage',
    'publicFigureUniqueImage', 'publicFigureVerified', 'publicFigureVerifiedAt', 'revealToUserIds', 'celebChatDisappearMode',
    'celebChatDisappearSeconds', 'celebMessagesOnlyWhenOpened', 'photoVerifiedAt', 'photoLockNotBefore', 'photoLockGrace', 'createdAt',
    'financialTier', 'lifeStage', 'lifeQuizCompleted', 'lifeQuizGoals', 'isFamousOrInfluencer',
    'profileClickCount', 'profileImpressionCount', 'styleScore', 'outdoorWalkEnabled',
    'homeLocation', 'nearbyDiscoverable', 'connectionsVisible',
    'schoolHomeHour', 'schoolHomeMinute', 'schoolNotifyEnabled',
    'suspensionUntil', 'suspensionReason',
    'meetupNoShowStrikes', 'meetupNoShowLastAt',
    'schoolSkipStreak', 'schoolSkipLastDate', 'schoolSkipTotal', 'schoolSkipExceptionLastDate',
    'visibilityReducedUntil', 'visibilityReducedReason',
    'guideProgramAreasChosenAt', 'guideProgramStartedAt', 'guideProgramEvalDueAt', 'guideProgramEvaluatedAt',
    'guideProgramGrade', 'guideProgramProgressed', 'guideProgramGuideId', 'aiGuideId', 'dateLookingFor', 'isPaused',
    'googleId', 'googleIds', 'facebookId',
    'qualifiedCoach', 'coachStarRating', 'loginCode', 'loginCodeExpiry',
    'isVerified', 'relationshipIntent', 'voicePrompt', 'referralCode', 'referredBy', 'visibilityBoostUntil',
    'discoverVerifiedOnly', 'discoverRelationshipIntent', 'blindVibeEnabled',
    'smoking', 'drinking', 'hasKids', 'dealbreakers', 'freeTonightUntil', 'freeTonightActivity',
    'role', 'sessionCount', 'lastSessionAt', 'lastFeaturePulseAt',
    'connectionStreak', 'streakFreezeUntil', 'lastMomentumCompleteDay', 'campusVerified', 'campusEmail',
    'tokenVersion', 'extraChatSlotUntil', 'reviveTokens',
    'nearbyHintsEnabled', 'hideFromMyCircle', 'connectionMode', 'growthGoals', 'growthCanHelp',
    'growthNeedsHelp', 'lifeChapters', 'comfortViewEnabled', 'partnershipStyle', 'roadmapGoals'] as const;
  for (const k of keys) {
    if ((u as any)[k] !== undefined) data[k] = (u as any)[k];
  }
  return data;
}

export async function createUser(
  userData: Omit<
    User,
    | 'id'
    | 'resetToken'
    | 'resetTokenExpiry'
    | 'profilePicture'
    | 'highlights'
    | 'disappearingPhotos'
    | 'profileSetupComplete'
    | 'improvementCategories'
    | 'blockedUsers'
    | 'mutedUsers'
    | 'unmatchedUsers'
    | 'profiles'
    | 'activeProfileId'
    | 'emailVerified'
    | 'emailVerificationToken'
    | 'emailVerificationTokenExpiry'
    | 'emailVerificationCode'
    | 'emailVerificationCodeExpiry'
    | 'phoneNumber'
  > & {
    improvementCategories?: string[];
    passwordHint1?: string;
    passwordHint2?: string;
    passwordHint3?: string;
    phoneNumber?: string | null;
  }
): Promise<User> {
  const id = Date.now().toString();
  const data = userToData({
    ...userData,
    profilePicture: null,
    highlights: [],
    disappearingPhotos: [],
    profileSetupComplete: false,
    improvementCategories: userData.improvementCategories || [],
    location: null,
    blockedUsers: [],
    mutedUsers: [],
    unmatchedUsers: [],
    profiles: [],
    stories: [],
    closeFriendIds: [],
    createdAt: new Date().toISOString(),
    emailVerified: false,
    emailVerificationToken: null,
    emailVerificationTokenExpiry: null,
    emailVerificationCode: null,
    emailVerificationCodeExpiry: null,
    phoneNumber: userData.phoneNumber ?? null,
    passwordHint1: userData.passwordHint1,
    passwordHint2: userData.passwordHint2,
    passwordHint3: userData.passwordHint3,
  });
  try {
    await query(
      'INSERT INTO users (id, email, password, name, username, data) VALUES ($1, $2, $3, $4, $5, $6)',
      [id, userData.email, userData.password, userData.name, userData.username, JSON.stringify(data)]
    );
  } catch (err: unknown) {
    const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : '';
    if (code === '23505') {
      throw new Error('USERNAME_TAKEN');
    }
    throw err;
  }
  const user = await getUserById(id);
  if (!user) throw new Error('User not found after insert');
  return user;
}

async function hydrateUserMedia(user: User): Promise<User> {
  try {
    await profileMedia.migrateJsonMediaIfNeeded(user.id, user.stories, user.highlights);
    const [stories, highlights] = await Promise.all([
      profileMedia.listStories(user.id),
      profileMedia.listHighlights(user.id),
    ]);
    return { ...user, stories, highlights };
  } catch (err) {
    console.error('hydrateUserMedia failed:', err);
    return user;
  }
}

/** Prefer the Google id, then the same mailbox, including Gmail dots and googlemail.com. */
export async function findUserForGoogle(googleId: string, email: string): Promise<User | null> {
  const res = await query<{ id: string; email: string; password: string; name: string; username: string; data: unknown }>(
    `SELECT ${userColumns()} FROM users
     WHERE data->>'googleId' = $1
        OR COALESCE(data->'googleIds', '[]'::jsonb) @> to_jsonb($1::text)
        OR lower(btrim(email)) = lower(btrim($2))
        OR lower(btrim(coalesce(data->>'email', ''))) = lower(btrim($2))
        OR (
          $3 <> ''
          AND (
            regexp_replace(split_part(split_part(lower(btrim(email)), '@', 1), '+', 1), '\\.', '', 'g') = $3
            OR regexp_replace(split_part(split_part(lower(btrim(coalesce(data->>'email', ''))), '@', 1), '+', 1), '\\.', '', 'g') = $3
          )
          AND (
            split_part(lower(btrim(email)), '@', 2) IN ('gmail.com', 'googlemail.com')
            OR split_part(lower(btrim(coalesce(data->>'email', ''))), '@', 2) IN ('gmail.com', 'googlemail.com')
          )
        )
     ORDER BY
       CASE WHEN data->>'profileSetupComplete' = 'true' THEN 0 ELSE 1 END,
       CASE WHEN data->>'googleId' = $1 THEN 0 ELSE 1 END,
       CASE WHEN coalesce(data->>'gender', '') IN ('female', 'male') AND coalesce(data->>'profilePicture', '') <> '' THEN 0 ELSE 1 END
     LIMIT 1`,
    [googleId, email, gmailLocal(email)]
  );
  return res.rows[0] ? hydrateUserMedia(rowToUser(res.rows[0])) : null;
}

export async function getUserByEmail(email: string): Promise<User | null> {
  const res = await query<{ id: string; email: string; password: string; name: string; username: string; data: unknown }>(
    `SELECT ${userColumns()} FROM users
     WHERE lower(btrim(email)) = lower(btrim($1))
        OR lower(btrim(coalesce(data->>'email', ''))) = lower(btrim($1))
        OR (
          $2 <> ''
          AND (
            split_part(lower(btrim(email)), '@', 2) IN ('gmail.com', 'googlemail.com')
            OR split_part(lower(btrim(coalesce(data->>'email', ''))), '@', 2) IN ('gmail.com', 'googlemail.com')
          )
          AND (
            regexp_replace(split_part(split_part(lower(btrim(email)), '@', 1), '+', 1), '\\.', '', 'g') = $2
            OR regexp_replace(split_part(split_part(lower(btrim(coalesce(data->>'email', ''))), '@', 1), '+', 1), '\\.', '', 'g') = $2
          )
        )
     LIMIT 1`,
    [email, gmailLocal(email)]
  );
  return res.rows[0] ? hydrateUserMedia(rowToUser(res.rows[0])) : null;
}

export async function getUserByUsername(username: string): Promise<User | null> {
  const key = username.trim().toLowerCase();
  if (!key) return null;
  const res = await query<{ id: string; email: string; password: string; name: string; username: string; data: unknown }>(
    `SELECT ${userColumns()} FROM users
     WHERE lower(btrim(username)) = $1
        OR lower(btrim(coalesce(data->>'username', ''))) = $1
        OR lower(split_part(email, '@', 1)) = $1
     LIMIT 1`,
    [key]
  );
  return res.rows[0] ? hydrateUserMedia(rowToUser(res.rows[0])) : null;
}

export async function getUserByPhone(phoneNumber: string): Promise<User | null> {
  const normalized = phoneNumber.replace(/\D/g, '');
  if (!normalized) return null;
  let res = await query<{ id: string; email: string; password: string; name: string; username: string; data: unknown }>(
    `SELECT ${userColumns()} FROM users WHERE data->>'phoneNumber' IS NOT NULL AND regexp_replace(data->>'phoneNumber', '\\D', '', 'g') = $1`,
    [normalized]
  );
  if (res.rows[0]) return rowToUser(res.rows[0]);
  if (normalized.length >= 10) {
    const tail = normalized.slice(-10);
    res = await query<{ id: string; email: string; password: string; name: string; username: string; data: unknown }>(
      `SELECT ${userColumns()} FROM users WHERE data->>'phoneNumber' IS NOT NULL AND right(regexp_replace(data->>'phoneNumber', '\\D', '', 'g'), 10) = $1 LIMIT 1`,
      [tail]
    );
    if (res.rows[0]) return rowToUser(res.rows[0]);
  }
  return null;
}

export async function getUserById(userId: string): Promise<User | null> {
  const res = await query<{ id: string; email: string; password: string; name: string; username: string; data: unknown }>(
    `SELECT ${userColumns(userId)} FROM users WHERE id = $1`,
    [userId]
  );
  return res.rows[0] ? hydrateUserMedia(rowToUser(res.rows[0])) : null;
}

export async function updateUserProfile(userId: string, updates: Partial<User>): Promise<User | null> {
  const existing = await getUserById(userId);
  if (!existing) return null;
  const { protectFounderUpdates, isFounderUser } = await import('../models/founder.js');
  const safeUpdates = protectFounderUpdates(existing, updates);
  if (isFounderUser(existing)) {
    safeUpdates.role = 'ADMIN';
    if (safeUpdates.suspensionUntil) {
      delete safeUpdates.suspensionUntil;
      delete safeUpdates.suspensionReason;
    }
  }
  const name = safeUpdates.name;
  const username = safeUpdates.username;
  const dataPatch = userToData(safeUpdates);
  delete dataPatch.highlights;
  delete dataPatch.stories;

  const sets: string[] = [];
  const params: unknown[] = [];
  if (name !== undefined) {
    params.push(name);
    sets.push(`name = $${params.length}`);
  }
  if (username !== undefined) {
    params.push(username);
    sets.push(`username = $${params.length}`);
  }
  if (Object.keys(dataPatch).length > 0) {
    params.push(JSON.stringify(dataPatch));
    sets.push(`data = COALESCE(data, '{}'::jsonb) || $${params.length}::jsonb`);
  }
  if (sets.length > 0) {
    params.push(userId);
    await query(`UPDATE users SET ${sets.join(', ')} WHERE id = $${params.length}`, params);
  }
  return getUserById(userId);
}

export async function updateUserLocation(
  userId: string,
  location: { lat: number; lon: number; accuracy?: number; networkKey?: string }
): Promise<User | null> {
  const existing = await getUserById(userId);
  const prevAcc = existing?.location?.accuracy;
  const accuracy = location.accuracy ?? prevAcc;
  return updateUserProfile(userId, {
    location: {
      lat: location.lat,
      lon: location.lon,
      ...(accuracy != null ? { accuracy } : {}),
      networkKey: location.networkKey || existing?.location?.networkKey,
      updatedAt: new Date(),
    },
  });
}

export async function addHighlight(
  userId: string,
  imageUrl: string,
  highlightId?: string,
  mediaType?: 'image' | 'video'
): Promise<Highlight | null> {
  const exists = await query<{ id: string }>('SELECT id FROM users WHERE id = $1', [userId]);
  if (!exists.rows[0]) return null;
  const mt = mediaType || inferMediaTypeFromUrl(imageUrl);
  if (highlightId) {
    const appended = await profileMedia.appendHighlightItem(userId, highlightId, imageUrl, mt);
    if (appended) return appended;
  }
  return profileMedia.insertHighlight(userId, imageUrl, mt);
}

export async function pruneExpiredStories(userId: string): Promise<void> {
  await profileMedia.listStories(userId);
}

export async function addStory(
  userId: string,
  mediaUrl: string,
  mediaType: 'image' | 'video',
  audience: StoryAudience
): Promise<Story | null> {
  const exists = await query<{ id: string }>('SELECT id FROM users WHERE id = $1', [userId]);
  if (!exists.rows[0]) return null;
  return profileMedia.insertStory(userId, mediaUrl, mediaType, audience);
}

export async function removeStory(userId: string, storyId: string): Promise<boolean> {
  return profileMedia.deleteStory(userId, storyId);
}

export async function reorderHighlights(userId: string, orderedIds: string[]): Promise<boolean> {
  return profileMedia.reorderHighlights(userId, orderedIds);
}

export async function removeHighlight(userId: string, highlightId: string, itemId?: string): Promise<boolean> {
  return profileMedia.deleteHighlight(userId, highlightId, itemId);
}

export async function addDisappearingPhoto(userId: string, imageUrl: string): Promise<DisappearingPhoto | null> {
  const u = await getUserById(userId);
  if (!u) return null;
  const photo: DisappearingPhoto = { id: Date.now().toString(), imageUrl, createdAt: new Date(), views: [] };
  const disappearingPhotos = [...(u.disappearingPhotos || []), photo];
  await updateUserProfile(userId, { disappearingPhotos });
  return photo;
}

export async function viewDisappearingPhoto(photoId: string, viewerId: string, ownerId: string): Promise<{ canView: boolean; imageUrl: string | null }> {
  const owner = await getUserById(ownerId);
  if (!owner) return { canView: false, imageUrl: null };
  const photo = owner.disappearingPhotos?.find(p => p.id === photoId);
  if (!photo) return { canView: false, imageUrl: null };
  const viewCount = photo.views?.filter(v => v.userId === viewerId).length || 0;
  if (viewCount >= 2) return { canView: false, imageUrl: null };
  const disappearingPhotos = (owner.disappearingPhotos || []).map(p =>
    p.id === photoId
      ? { ...p, views: [...(p.views || []), { userId: viewerId, viewedAt: new Date() }] }
      : p
  );
  await runWithSystem(() => updateUserProfile(ownerId, { disappearingPhotos }));
  return { canView: true, imageUrl: photo.imageUrl };
}

export async function getAllUsers(): Promise<Omit<User, 'password' | 'resetToken' | 'resetTokenExpiry'>[]> {
  const res = await query<{ id: string; email: string; password: string; name: string; username: string; data: unknown }>(
    `SELECT ${userColumns()} FROM users`
  );
  return res.rows.map(row => {
    const u = rowToUser(row);
    const { password, resetToken, resetTokenExpiry, ...rest } = u;
    return rest;
  });
}

export async function getUserByResetToken(token: string): Promise<User | null> {
  if (getDbContext()?.mode !== 'system') return null;
  const res = await query<{ id: string; email: string; password: string; name: string; username: string; data: unknown }>(
    `SELECT ${userColumns()} FROM users WHERE data->>'resetToken' = $1`,
    [token]
  );
  return res.rows[0] ? rowToUser(res.rows[0]) : null;
}

export async function updateUserPassword(userId: string, hashedPassword: string): Promise<void> {
  await query('UPDATE users SET password = $1 WHERE id = $2', [hashedPassword, userId]);
}

export async function updateUserResetToken(userId: string, resetToken: string | null, resetTokenExpiry: Date | null): Promise<void> {
  const u = await getUserById(userId);
  if (!u) return;
  await updateUserProfile(userId, { resetToken, resetTokenExpiry });
}

export async function getUserByEmailVerificationToken(token: string): Promise<User | null> {
  if (getDbContext()?.mode !== 'system') return null;
  const res = await query<{ id: string; email: string; password: string; name: string; username: string; data: unknown }>(
    `SELECT ${userColumns()} FROM users WHERE data->>'emailVerificationToken' = $1`,
    [token]
  );
  return res.rows[0] ? rowToUser(res.rows[0]) : null;
}

export async function updateEmailVerificationToken(userId: string, token: string | null, expiry: Date | null): Promise<void> {
  await updateUserProfile(userId, { emailVerificationToken: token, emailVerificationTokenExpiry: expiry });
}

export async function verifyUserEmail(userId: string): Promise<void> {
  await updateUserProfile(userId, {
    emailVerified: true,
    emailVerificationToken: null,
    emailVerificationTokenExpiry: null,
    emailVerificationCode: null,
    emailVerificationCodeExpiry: null,
  });
}

export async function getUserByEmailVerificationCode(code: string): Promise<User | null> {
  if (getDbContext()?.mode !== 'system') return null;
  const res = await query<{ id: string; email: string; password: string; name: string; username: string; data: unknown }>(
    `SELECT ${userColumns()} FROM users WHERE data->>'emailVerificationCode' = $1`,
    [code]
  );
  return res.rows[0] ? rowToUser(res.rows[0]) : null;
}

export async function updateEmailVerificationCode(userId: string, code: string | null, expiry: Date | null): Promise<void> {
  await updateUserProfile(userId, { emailVerificationCode: code, emailVerificationCodeExpiry: expiry });
}

export async function getUserByLoginCode(code: string): Promise<User | null> {
  if (getDbContext()?.mode !== 'system') return null;
  const res = await query<{ id: string; email: string; password: string; name: string; username: string; data: unknown }>(
    `SELECT ${userColumns()} FROM users WHERE data->>'loginCode' = $1`,
    [code]
  );
  return res.rows[0] ? rowToUser(res.rows[0]) : null;
}

export async function updateLoginCode(userId: string, code: string | null, expiry: Date | null): Promise<void> {
  await updateUserProfile(userId, { loginCode: code, loginCodeExpiry: expiry });
}

export async function blockUser(userId: string, blockedUserId: string): Promise<boolean> {
  const u = await getUserById(userId);
  if (!u) return false;
  const blocked = [...(u.blockedUsers || [])];
  if (!blocked.includes(blockedUserId)) blocked.push(blockedUserId);
  await updateUserProfile(userId, { blockedUsers: blocked });
  return true;
}

export async function unblockUser(userId: string, blockedUserId: string): Promise<boolean> {
  const u = await getUserById(userId);
  if (!u) return false;
  await updateUserProfile(userId, { blockedUsers: (u.blockedUsers || []).filter(id => id !== blockedUserId) });
  return true;
}

export async function muteUser(userId: string, mutedUserId: string): Promise<boolean> {
  const u = await getUserById(userId);
  if (!u) return false;
  const muted = [...(u.mutedUsers || [])];
  if (!muted.includes(mutedUserId)) muted.push(mutedUserId);
  await updateUserProfile(userId, { mutedUsers: muted });
  return true;
}

export async function unmuteUser(userId: string, mutedUserId: string): Promise<boolean> {
  const u = await getUserById(userId);
  if (!u) return false;
  await updateUserProfile(userId, { mutedUsers: (u.mutedUsers || []).filter(id => id !== mutedUserId) });
  return true;
}

export async function unmatchUser(userId: string, unmatchedUserId: string): Promise<boolean> {
  const u = await getUserById(userId);
  if (!u) return false;
  const unmatched = [...(u.unmatchedUsers || [])];
  if (!unmatched.includes(unmatchedUserId)) unmatched.push(unmatchedUserId);
  await updateUserProfile(userId, { unmatchedUsers: unmatched });
  return true;
}
