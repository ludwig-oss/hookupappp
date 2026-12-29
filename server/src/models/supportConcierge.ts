import { readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';
import type { ConciergeAction } from '../data/appKnowledgeBase.js';

export type ReviewSentiment = 'loving' | 'okay' | 'needs_work';
export type MilestoneType = 'chat' | 'date_invite' | 'recap';

export interface ReviewGateState {
  userId: string;
  lastPromptAt: string | null;
  storeReviewSubmitted: boolean;
  lastSentiment: ReviewSentiment | null;
  updatedAt: string;
}

export interface SupportChatMessage {
  id: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  actions: ConciergeAction[];
  escalate: boolean;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  category: 'safety' | 'billing' | 'general';
  priority: 'priority' | 'normal';
  summary: string;
  status: 'open' | 'closed';
  createdAt: string;
}

export interface AppFeedback {
  id: string;
  userId: string;
  sentiment: ReviewSentiment;
  body: string;
  source: string;
  createdAt: string;
}

const DATA = join(process.cwd(), 'server', 'data');
const GATE_PATH = join(DATA, 'review-gate.json');
const CHAT_PATH = join(DATA, 'support-chat.json');
const TICKET_PATH = join(DATA, 'support-tickets.json');
const FEEDBACK_PATH = join(DATA, 'app-feedback.json');

async function readJson<T>(path: string): Promise<T[]> {
  try {
    const raw = await readFile(path, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function newId(): string {
  return `${Date.now()}${Math.floor(Math.random() * 1000)}`;
}

export async function getReviewGateState(userId: string): Promise<ReviewGateState> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM review_gate_states WHERE user_id = $1', [userId]);
    const row = res.rows[0];
    if (!row) {
      return { userId, lastPromptAt: null, storeReviewSubmitted: false, lastSentiment: null, updatedAt: new Date().toISOString() };
    }
    return {
      userId,
      lastPromptAt: row.last_prompt_at ? new Date(row.last_prompt_at).toISOString() : null,
      storeReviewSubmitted: Boolean(row.store_review_submitted),
      lastSentiment: (row.last_sentiment as ReviewSentiment) || null,
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
    };
  }
  const rows = await readJson<ReviewGateState>(GATE_PATH);
  return rows.find((r) => r.userId === userId) || {
    userId,
    lastPromptAt: null,
    storeReviewSubmitted: false,
    lastSentiment: null,
    updatedAt: new Date().toISOString(),
  };
}

export async function saveReviewGateState(state: ReviewGateState): Promise<void> {
  const next = { ...state, updatedAt: new Date().toISOString() };
  if (usePostgres()) {
    await query(
      `INSERT INTO review_gate_states (user_id, last_prompt_at, store_review_submitted, last_sentiment, updated_at)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (user_id) DO UPDATE SET
         last_prompt_at = EXCLUDED.last_prompt_at,
         store_review_submitted = EXCLUDED.store_review_submitted,
         last_sentiment = EXCLUDED.last_sentiment,
         updated_at = EXCLUDED.updated_at`,
      [next.userId, next.lastPromptAt, next.storeReviewSubmitted, next.lastSentiment, next.updatedAt]
    );
    return;
  }
  const rows = await readJson<ReviewGateState>(GATE_PATH);
  const idx = rows.findIndex((r) => r.userId === next.userId);
  if (idx >= 0) rows[idx] = next;
  else rows.push(next);
  await writeJsonFile(GATE_PATH, rows);
}

export async function listSupportChat(userId: string): Promise<SupportChatMessage[]> {
  if (usePostgres()) {
    const res = await query(
      'SELECT * FROM support_chat_messages WHERE user_id = $1 ORDER BY created_at ASC LIMIT 80',
      [userId]
    );
    return res.rows.map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      role: row.role === 'assistant' ? 'assistant' : 'user',
      content: String(row.content || ''),
      actions: Array.isArray(row.actions)
        ? row.actions
        : typeof row.actions === 'string'
          ? (() => {
              try {
                const parsed = JSON.parse(row.actions);
                return Array.isArray(parsed) ? parsed : [];
              } catch {
                return [];
              }
            })()
          : [],
      escalate: Boolean(row.escalate),
      createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    }));
  }
  const rows = await readJson<SupportChatMessage>(CHAT_PATH);
  return rows.filter((m) => m.userId === userId).slice(-80);
}

export async function appendSupportChat(message: Omit<SupportChatMessage, 'id' | 'createdAt'>): Promise<SupportChatMessage> {
  const saved: SupportChatMessage = {
    ...message,
    id: newId(),
    createdAt: new Date().toISOString(),
  };
  if (usePostgres()) {
    await query(
      `INSERT INTO support_chat_messages (id, user_id, role, content, actions, escalate, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [saved.id, saved.userId, saved.role, saved.content, JSON.stringify(saved.actions || []), saved.escalate, saved.createdAt]
    );
    return saved;
  }
  const rows = await readJson<SupportChatMessage>(CHAT_PATH);
  rows.push(saved);
  await writeJsonFile(CHAT_PATH, rows);
  return saved;
}

export async function createSupportTicket(input: Omit<SupportTicket, 'id' | 'createdAt' | 'status'>): Promise<SupportTicket> {
  const ticket: SupportTicket = {
    ...input,
    id: newId(),
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  if (usePostgres()) {
    await query(
      `INSERT INTO support_tickets (id, user_id, category, priority, summary, status, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [ticket.id, ticket.userId, ticket.category, ticket.priority, ticket.summary, ticket.status, ticket.createdAt]
    );
    return ticket;
  }
  const rows = await readJson<SupportTicket>(TICKET_PATH);
  rows.push(ticket);
  await writeJsonFile(TICKET_PATH, rows);
  return ticket;
}

export async function listSupportTickets(): Promise<SupportTicket[]> {
  if (usePostgres()) {
    const res = await query('SELECT * FROM support_tickets ORDER BY created_at DESC LIMIT 200');
    return res.rows.map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      category: row.category,
      priority: row.priority,
      summary: String(row.summary),
      status: row.status,
      createdAt: new Date(row.created_at).toISOString(),
    }));
  }
  return (await readJson<SupportTicket>(TICKET_PATH)).slice().reverse();
}

export async function createAppFeedback(input: Omit<AppFeedback, 'id' | 'createdAt'>): Promise<AppFeedback> {
  const row: AppFeedback = { ...input, id: newId(), createdAt: new Date().toISOString() };
  if (usePostgres()) {
    await query(
      `INSERT INTO app_feedback (id, user_id, sentiment, body, source, created_at)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [row.id, row.userId, row.sentiment, row.body, row.source, row.createdAt]
    );
    return row;
  }
  const rows = await readJson<AppFeedback>(FEEDBACK_PATH);
  rows.push(row);
  await writeJsonFile(FEEDBACK_PATH, rows);
  return row;
}
