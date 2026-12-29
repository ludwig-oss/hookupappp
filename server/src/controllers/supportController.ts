import type { Request, Response } from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import { getUserById } from '../models/user.js';
import { getChatCapacity } from '../models/connectionMechanics.js';
import { hasBackAndForth, listConversationStatesForUser } from '../models/conversationState.js';
import { getConversation } from '../models/chat.js';
import { getUserTier } from '../models/premium.js';
import {
  APP_KNOWLEDGE_BASE,
  CONCIERGE_ACTIONS,
  CONCIERGE_SYSTEM_PROMPT,
  QUICK_CHIPS,
  actionsForText,
  detectEscalation,
  localConciergeReply,
  type ConciergeAction,
  type ConciergeActionId,
} from '../data/appKnowledgeBase.js';
import {
  appendSupportChat,
  createAppFeedback,
  createSupportTicket,
  getReviewGateState,
  listSupportChat,
  saveReviewGateState,
  type MilestoneType,
  type ReviewSentiment,
} from '../models/supportConcierge.js';

const COOLDOWN_MS = 60 * 24 * 60 * 60 * 1000;

function userIdOf(req: Request): string {
  return String((req as AuthRequest).userId || '');
}

function parseActions(text: string): { clean: string; actions: ConciergeAction[]; escalate: boolean } {
  const actions: ConciergeAction[] = [];
  let escalate = text.includes('[[escalate]]');
  const clean = text
    .replace(/\[\[escalate\]\]/g, '')
    .replace(/\[\[action:([a-z_]+)\]\]/g, (_m, id: string) => {
      const action = CONCIERGE_ACTIONS[id as ConciergeActionId];
      if (action && !actions.some((a) => a.id === action.id)) actions.push(action);
      return '';
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { clean, actions, escalate };
}

async function liveContext(userId: string): Promise<string[]> {
  const [user, capacity, tier, states] = await Promise.all([
    getUserById(userId),
    getChatCapacity(userId),
    getUserTier(userId),
    listConversationStatesForUser(userId),
  ]);
  const archived = states.filter((s) => s.archivedAt).length;
  const verified = Boolean(user?.isVerified || user?.photoVerifiedAt);
  return [
    `Chat capacity: ${capacity.activeCount}/${capacity.limit} active chats. Matching paused: ${capacity.paused ? 'yes' : 'no'}.`,
    `Verified: ${verified ? 'yes' : 'no'}. Relationship intention: ${user?.relationshipIntent || 'missing'}.`,
    `Plan: ${tier}. Archived chats: ${archived}. Profile setup complete: ${user?.profileSetupComplete ? 'yes' : 'no'}.`,
  ];
}

async function milestoneReady(userId: string, type: MilestoneType): Promise<boolean> {
  const user = await getUserById(userId);
  if (!user?.profileSetupComplete) return false;
  if (type === 'wrapped') return true;
  const states = await listConversationStatesForUser(userId);
  if (type === 'chat') {
    return states.some((s) => hasBackAndForth(s) && (s.messageCount || 0) >= 4);
  }
  for (const state of states) {
    const other = state.userA === userId ? state.userB : state.userA;
    const messages = await getConversation(userId, other);
    if (messages.some((m) => m.kind === 'date_invite' && (m.payload?.status === 'accepted' || m.payload?.action === 'accept'))) {
      return true;
    }
  }
  return false;
}

export async function getReviewGateStatus(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const state = await getReviewGateState(userId);
    res.json({
      storeReviewSubmitted: state.storeReviewSubmitted,
      lastPromptAt: state.lastPromptAt,
      storeUrls: {
        ios: process.env.APP_STORE_URL || '',
        android: process.env.PLAY_STORE_URL || '',
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not load review status' });
  }
}

export async function postReviewMilestone(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const type = String(req.body?.type || '') as MilestoneType;
    if (!['chat', 'date_invite', 'wrapped'].includes(type)) {
      return res.status(400).json({ error: 'Unknown milestone' });
    }
    const state = await getReviewGateState(userId);
    if (state.storeReviewSubmitted) return res.json({ show: false, reason: 'already_reviewed' });
    if (state.lastPromptAt && Date.now() - new Date(state.lastPromptAt).getTime() < COOLDOWN_MS) {
      return res.json({ show: false, reason: 'cooldown' });
    }
    const ready = await milestoneReady(userId, type);
    if (!ready) return res.json({ show: false, reason: 'not_ready' });
    await saveReviewGateState({ ...state, lastPromptAt: new Date().toISOString() });
    res.json({ show: true, appName: 'Hook Up' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not check review gate' });
  }
}

export async function postReviewSentiment(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const sentiment = String(req.body?.sentiment || '') as ReviewSentiment;
    if (!['loving', 'okay', 'needs_work'].includes(sentiment)) {
      return res.status(400).json({ error: 'Pick a sentiment' });
    }
    const state = await getReviewGateState(userId);
    await saveReviewGateState({ ...state, lastSentiment: sentiment });
    if (sentiment === 'loving') {
      return res.json({
        path: 'store',
        storeUrls: {
          ios: process.env.APP_STORE_URL || '',
          android: process.env.PLAY_STORE_URL || '',
        },
      });
    }
    const note = String(req.body?.note || '').trim();
    if (note) {
      await createAppFeedback({ userId, sentiment, body: note.slice(0, 2000), source: 'review_gate' });
    }
    res.json({
      path: 'support',
      preload: note || (sentiment === 'needs_work' ? 'The app needs work. Here is what went wrong:' : 'The app is okay, but something could be better:'),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not save sentiment' });
  }
}

export async function postStoreReviewDone(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const state = await getReviewGateState(userId);
    await saveReviewGateState({ ...state, storeReviewSubmitted: true, lastSentiment: 'loving' });
    res.json({ ok: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not save review state' });
  }
}

export async function postAppFeedback(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const sentiment = (String(req.body?.sentiment || 'needs_work') as ReviewSentiment);
    const body = String(req.body?.body || '').trim();
    if (!body) return res.status(400).json({ error: 'Write a short note' });
    const saved = await createAppFeedback({
      userId,
      sentiment: ['loving', 'okay', 'needs_work'].includes(sentiment) ? sentiment : 'needs_work',
      body: body.slice(0, 2000),
      source: String(req.body?.source || 'support'),
    });
    res.json({ feedback: saved });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not save feedback' });
  }
}

export async function getSupportHistory(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const [messages, context] = await Promise.all([listSupportChat(userId), liveContext(userId)]);
    res.json({ messages, chips: QUICK_CHIPS, context });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not load support chat' });
  }
}

export async function postSupportTicket(req: Request, res: Response) {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const summary = String(req.body?.summary || '').trim();
    if (!summary) return res.status(400).json({ error: 'Tell us what happened' });
    const detected = detectEscalation(summary);
    const category = detected || (req.body?.category === 'billing' ? 'billing' : req.body?.category === 'safety' ? 'safety' : 'general');
    const ticket = await createSupportTicket({
      userId,
      category,
      priority: category === 'general' ? 'normal' : 'priority',
      summary: summary.slice(0, 2000),
    });
    res.json({ ticket });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Could not create ticket' });
  }
}

async function streamOpenAi(messages: { role: string; content: string }[], onToken: (text: string) => void): Promise<string | null> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.OPENAI_SUPPORT_MODEL || process.env.OPENAI_GUIDE_MODEL || 'gpt-4o-mini',
      temperature: 0.6,
      max_tokens: 420,
      stream: true,
      messages,
    }),
  });
  if (!res.ok || !res.body) return null;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n');
    buffer = parts.pop() || '';
    for (const line of parts) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const data = trimmed.slice(5).trim();
      if (data === '[DONE]') continue;
      try {
        const json = JSON.parse(data) as { choices?: { delta?: { content?: string } }[] };
        const token = json.choices?.[0]?.delta?.content || '';
        if (token) {
          full += token;
          onToken(token);
        }
      } catch {
        /* ignore malformed chunks */
      }
    }
  }
  return full.trim() || null;
}

export async function postSupportChat(req: Request, res: Response) {
  const userId = userIdOf(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const text = String(req.body?.message || '').trim();
  if (!text) return res.status(400).json({ error: 'Type a message' });

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const send = (payload: unknown) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    await appendSupportChat({ userId, role: 'user', content: text.slice(0, 2000), actions: [], escalate: false });
    const [history, context] = await Promise.all([listSupportChat(userId), liveContext(userId)]);
    const prior = history.slice(-12).map((m) => ({ role: m.role, content: m.content }));
    const detected = detectEscalation(text);
    if (detected) {
      await createSupportTicket({
        userId,
        category: detected,
        priority: 'priority',
        summary: text.slice(0, 2000),
      });
    }

    let raw = '';
    const streamed = await streamOpenAi(
      [
        { role: 'system', content: `${CONCIERGE_SYSTEM_PROMPT}\n\nKNOWLEDGE BASE:\n${APP_KNOWLEDGE_BASE}\n\nLIVE USER CONTEXT:\n${context.join('\n')}` },
        ...prior,
      ],
      (token) => {
        raw += token;
        send({ type: 'token', text: token });
      }
    );

    if (!streamed) {
      const local = localConciergeReply(text, context);
      raw = local.text;
      send({ type: 'token', text: local.text });
    }

    const parsed = parseActions(raw);
    const actions = parsed.actions.length ? parsed.actions : actionsForText(`${text} ${parsed.clean}`);
    const escalate = parsed.escalate || Boolean(detected);
    const saved = await appendSupportChat({
      userId,
      role: 'assistant',
      content: parsed.clean || raw,
      actions,
      escalate,
    });
    send({ type: 'meta', message: saved, actions, escalate, ticketLogged: Boolean(detected) });
    send({ type: 'done' });
    res.end();
  } catch (error: any) {
    send({ type: 'error', error: error.message || 'Support chat failed' });
    res.end();
  }
}
