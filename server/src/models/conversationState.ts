import { readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';

export const FREE_ACTIVE_CHAT_LIMIT = 5;
export const PLUS_ACTIVE_CHAT_LIMIT = 8;
export const GOLD_ACTIVE_CHAT_LIMIT = 10;
export const NUDGE_AFTER_MS = 48 * 60 * 60 * 1000;
export const ARCHIVE_AFTER_MS = 72 * 60 * 60 * 1000;
export const DATE_INVITE_MIN_MESSAGES = 6;
export const BLIND_REVEAL_MESSAGES = 10;

export type ArchiveReason = 'silence_72h' | 'user_archive' | 'off_app';
export type IcebreakerKind = 'photo' | 'prompt';

export interface IcebreakerContext {
  kind: IcebreakerKind;
  ref: string;
  label: string;
  mediaUrl?: string | null;
}

export interface ConversationState {
  pairKey: string;
  userA: string;
  userB: string;
  lastMessageAt: string | null;
  lastHumanMessageAt: string | null;
  archivedAt: string | null;
  archiveReason: ArchiveReason | null;
  reviveRequestedBy: string | null;
  reviveAccepted: boolean;
  reviveUsed: boolean;
  nudge48hSentAt: string | null;
  icebreakerKind: IcebreakerKind | null;
  icebreakerRef: string | null;
  icebreakerLabel: string | null;
  icebreakerMediaUrl: string | null;
  blindMode: boolean;
  blindRevealA: boolean;
  blindRevealB: boolean;
  messageCount: number;
  humanFromA: boolean;
  humanFromB: boolean;
  createdAt: string;
  updatedAt: string;
}

const JSON_PATH = join(process.cwd(), 'server', 'data', 'conversation-states.json');

export function pairKeyFor(userId1: string, userId2: string): string {
  const [a, b] = [String(userId1), String(userId2)].sort();
  return `${a}~${b}`;
}

export function orderedPair(userId1: string, userId2: string): { userA: string; userB: string; pairKey: string } {
  const [userA, userB] = [String(userId1), String(userId2)].sort();
  return { userA, userB, pairKey: `${userA}~${userB}` };
}

function emptyState(userId1: string, userId2: string): ConversationState {
  const { userA, userB, pairKey } = orderedPair(userId1, userId2);
  const now = new Date().toISOString();
  return {
    pairKey,
    userA,
    userB,
    lastMessageAt: null,
    lastHumanMessageAt: null,
    archivedAt: null,
    archiveReason: null,
    reviveRequestedBy: null,
    reviveAccepted: false,
    reviveUsed: false,
    nudge48hSentAt: null,
    icebreakerKind: null,
    icebreakerRef: null,
    icebreakerLabel: null,
    icebreakerMediaUrl: null,
    blindMode: false,
    blindRevealA: false,
    blindRevealB: false,
    messageCount: 0,
    humanFromA: false,
    humanFromB: false,
    createdAt: now,
    updatedAt: now,
  };
}

function rowToState(row: Record<string, unknown>): ConversationState {
  return {
    pairKey: String(row.pair_key),
    userA: String(row.user_a),
    userB: String(row.user_b),
    lastMessageAt: row.last_message_at ? new Date(row.last_message_at as string).toISOString() : null,
    lastHumanMessageAt: row.last_human_message_at ? new Date(row.last_human_message_at as string).toISOString() : null,
    archivedAt: row.archived_at ? new Date(row.archived_at as string).toISOString() : null,
    archiveReason: (row.archive_reason as ArchiveReason) || null,
    reviveRequestedBy: (row.revive_requested_by as string) || null,
    reviveAccepted: Boolean(row.revive_accepted),
    reviveUsed: Boolean(row.revive_used),
    nudge48hSentAt: row.nudge_48h_sent_at ? new Date(row.nudge_48h_sent_at as string).toISOString() : null,
    icebreakerKind: (row.icebreaker_kind as IcebreakerKind) || null,
    icebreakerRef: (row.icebreaker_ref as string) || null,
    icebreakerLabel: (row.icebreaker_label as string) || null,
    icebreakerMediaUrl: (row.icebreaker_media_url as string) || null,
    blindMode: Boolean(row.blind_mode),
    blindRevealA: Boolean(row.blind_reveal_a),
    blindRevealB: Boolean(row.blind_reveal_b),
    messageCount: Number(row.message_count) || 0,
    humanFromA: Boolean(row.human_from_a),
    humanFromB: Boolean(row.human_from_b),
    createdAt: row.created_at ? new Date(row.created_at as string).toISOString() : new Date().toISOString(),
    updatedAt: row.updated_at ? new Date(row.updated_at as string).toISOString() : new Date().toISOString(),
  };
}

async function readJsonStates(): Promise<ConversationState[]> {
  try {
    const raw = await readFile(JSON_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeJsonStates(states: ConversationState[]): Promise<void> {
  await writeJsonFile(JSON_PATH, states);
}

async function pgGet(pairKey: string): Promise<ConversationState | null> {
  const res = await query('SELECT * FROM conversation_states WHERE pair_key = $1', [pairKey]);
  return res.rows[0] ? rowToState(res.rows[0]) : null;
}

async function pgUpsert(state: ConversationState): Promise<ConversationState> {
  await query(
    `INSERT INTO conversation_states (
      pair_key, user_a, user_b, last_message_at, last_human_message_at, archived_at, archive_reason,
      revive_requested_by, revive_accepted, revive_used, nudge_48h_sent_at, icebreaker_kind, icebreaker_ref,
      icebreaker_label, icebreaker_media_url, blind_mode, blind_reveal_a, blind_reveal_b, message_count,
      human_from_a, human_from_b, created_at, updated_at
    ) VALUES (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23
    )
    ON CONFLICT (pair_key) DO UPDATE SET
      last_message_at = EXCLUDED.last_message_at,
      last_human_message_at = EXCLUDED.last_human_message_at,
      archived_at = EXCLUDED.archived_at,
      archive_reason = EXCLUDED.archive_reason,
      revive_requested_by = EXCLUDED.revive_requested_by,
      revive_accepted = EXCLUDED.revive_accepted,
      revive_used = EXCLUDED.revive_used,
      nudge_48h_sent_at = EXCLUDED.nudge_48h_sent_at,
      icebreaker_kind = EXCLUDED.icebreaker_kind,
      icebreaker_ref = EXCLUDED.icebreaker_ref,
      icebreaker_label = EXCLUDED.icebreaker_label,
      icebreaker_media_url = EXCLUDED.icebreaker_media_url,
      blind_mode = EXCLUDED.blind_mode,
      blind_reveal_a = EXCLUDED.blind_reveal_a,
      blind_reveal_b = EXCLUDED.blind_reveal_b,
      message_count = EXCLUDED.message_count,
      human_from_a = EXCLUDED.human_from_a,
      human_from_b = EXCLUDED.human_from_b,
      updated_at = EXCLUDED.updated_at`,
    [
      state.pairKey,
      state.userA,
      state.userB,
      state.lastMessageAt,
      state.lastHumanMessageAt,
      state.archivedAt,
      state.archiveReason,
      state.reviveRequestedBy,
      state.reviveAccepted,
      state.reviveUsed,
      state.nudge48hSentAt,
      state.icebreakerKind,
      state.icebreakerRef,
      state.icebreakerLabel,
      state.icebreakerMediaUrl,
      state.blindMode,
      state.blindRevealA,
      state.blindRevealB,
      state.messageCount,
      state.humanFromA,
      state.humanFromB,
      state.createdAt,
      state.updatedAt,
    ]
  );
  return state;
}

async function pgListForUser(userId: string): Promise<ConversationState[]> {
  const res = await query(
    'SELECT * FROM conversation_states WHERE user_a = $1 OR user_b = $1',
    [userId]
  );
  return res.rows.map(rowToState);
}

export async function getConversationState(userId1: string, userId2: string): Promise<ConversationState> {
  const key = pairKeyFor(userId1, userId2);
  if (usePostgres()) {
    try {
      const existing = await pgGet(key);
      if (existing) return existing;
    } catch {
      /* JSON fallback */
    }
  }
  const all = await readJsonStates();
  return all.find((s) => s.pairKey === key) || emptyState(userId1, userId2);
}

export async function saveConversationState(state: ConversationState): Promise<ConversationState> {
  const next = { ...state, updatedAt: new Date().toISOString() };
  if (usePostgres()) {
    try {
      return await pgUpsert(next);
    } catch {
      /* JSON fallback */
    }
  }
  const all = await readJsonStates();
  const idx = all.findIndex((s) => s.pairKey === next.pairKey);
  if (idx >= 0) all[idx] = next;
  else all.push(next);
  await writeJsonStates(all);
  return next;
}

export async function listConversationStatesForUser(userId: string): Promise<ConversationState[]> {
  if (usePostgres()) {
    try {
      return await pgListForUser(userId);
    } catch {
      /* JSON fallback */
    }
  }
  const all = await readJsonStates();
  return all.filter((s) => s.userA === userId || s.userB === userId);
}

export function otherUserId(state: ConversationState, userId: string): string {
  return state.userA === userId ? state.userB : state.userA;
}

export function hasBackAndForth(state: ConversationState): boolean {
  return state.humanFromA && state.humanFromB;
}

export function photosRevealed(state: ConversationState): boolean {
  if (!state.blindMode) return true;
  return state.blindRevealA && state.blindRevealB && state.messageCount >= BLIND_REVEAL_MESSAGES;
}

export function icebreakerFromState(state: ConversationState): IcebreakerContext | null {
  if (!state.icebreakerKind || !state.icebreakerLabel) return null;
  return {
    kind: state.icebreakerKind,
    ref: state.icebreakerRef || '',
    label: state.icebreakerLabel,
    mediaUrl: state.icebreakerMediaUrl,
  };
}
