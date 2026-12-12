import { Request, Response } from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import { getUserById, type User } from '../models/user.js';
import { getConversation } from '../models/chat.js';
import {
  cooldownRemaining,
  insertPrompt,
  latestPrompt,
  listQuestions,
  saveAnswers,
  type ChatPrompt,
} from '../models/chatPrompts.js';
import { parseMatchId, toPublicCard, writeHostQuestion } from '../services/buttonHost.js';

function publicPrompt(prompt: ChatPrompt, actorId: string) {
  const mineIsA = actorId === prompt.userAId;
  return {
    id: prompt.id,
    matchId: prompt.matchId,
    question: prompt.question,
    category: prompt.category,
    youAnswered: mineIsA ? prompt.userAAnswered : prompt.userBAnswered,
    theyAnswered: mineIsA ? prompt.userBAnswered : prompt.userAAnswered,
    createdAt: prompt.createdAt,
  };
}

async function refreshAnswers(prompt: ChatPrompt): Promise<ChatPrompt> {
  const messages = await getConversation(prompt.userAId, prompt.userBId);
  const after = new Date(prompt.createdAt).getTime();
  const counts = (userId: string) =>
    messages.some((message) => {
      if (message.fromUserId !== userId) return false;
      const at = new Date(message.createdAt).getTime();
      const text = String(message.content || '');
      return at > after && text.length > 0 && !text.startsWith('data:');
    });
  const next = {
    ...prompt,
    userAAnswered: prompt.userAAnswered || counts(prompt.userAId),
    userBAnswered: prompt.userBAnswered || counts(prompt.userBId),
  };
  if (next.userAAnswered !== prompt.userAAnswered || next.userBAnswered !== prompt.userBAnswered) {
    await saveAnswers(next);
  }
  return next;
}

async function loadPair(
  actorId: string,
  matchId: string
): Promise<
  | { error: string; status: 403 | 404 }
  | { pair: { userA: string; userB: string; otherId: string }; me: User; them: User }
> {
  const pair = parseMatchId(matchId, actorId);
  if (!pair) return { error: 'Chat not found', status: 404 as const };
  const [me, them] = await Promise.all([getUserById(actorId), getUserById(pair.otherId)]);
  if (!me || !them) return { error: 'Chat not found', status: 404 as const };
  const blocked =
    (me.blockedUsers || []).includes(them.id) || (them.blockedUsers || []).includes(me.id);
  if (blocked) return { error: 'You cannot open The Button for this chat.', status: 403 as const };
  return { pair, me, them };
}

export async function getIcebreaker(req: Request, res: Response) {
  try {
    const actorId = (req as AuthRequest).userId;
    if (!actorId) return res.status(401).json({ error: 'Unauthorized' });
    const loaded = await loadPair(actorId, String(req.params.matchId || ''));
    if ('error' in loaded) return res.status(loaded.status).json({ error: loaded.error });
    const current = await latestPrompt(loaded.pair.userA + '~' + loaded.pair.userB);
    const prompt = current ? await refreshAnswers(current) : null;
    return res.json({ prompt: prompt ? publicPrompt(prompt, actorId) : null });
  } catch (error) {
    console.error('Get icebreaker error:', error);
    return res.status(500).json({ error: 'Could not load The Button' });
  }
}

export async function createIcebreaker(req: Request, res: Response) {
  try {
    const actorId = (req as AuthRequest).userId;
    if (!actorId) return res.status(401).json({ error: 'Unauthorized' });
    const loaded = await loadPair(actorId, String(req.params.matchId || ''));
    if ('error' in loaded) return res.status(loaded.status).json({ error: loaded.error });
    const matchId = `${loaded.pair.userA}~${loaded.pair.userB}`;
    const current = await latestPrompt(matchId);
    const wait = cooldownRemaining(current);
    if (wait > 0 && current) {
      const prompt = await refreshAnswers(current);
      return res.status(429).json({
        error: 'The Button is still on this question. Give it a moment.',
        retryAfterSeconds: Math.ceil(wait / 1000),
        prompt: publicPrompt(prompt, actorId),
      });
    }

    const messages = await getConversation(loaded.pair.userA, loaded.pair.userB);
    const recentLines = messages
      .filter((message) => !String(message.content || '').startsWith('data:'))
      .slice(-8)
      .map((message) => {
        const who = message.fromUserId === loaded.me.id ? loaded.me.name : loaded.them.name;
        return `${who}: ${String(message.content || '').slice(0, 180)}`;
      });
    const question = await writeHostQuestion({
      a: toPublicCard(loaded.me),
      b: toPublicCard(loaded.them),
      recentLines,
      previousQuestions: await listQuestions(matchId),
    });
    const created = await insertPrompt({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      matchId,
      userAId: loaded.pair.userA,
      userBId: loaded.pair.userB,
      question: question.question,
      category: question.category,
      userAAnswered: false,
      userBAnswered: false,
      createdBy: actorId,
      createdAt: new Date().toISOString(),
    });
    return res.json({ prompt: publicPrompt(created, actorId) });
  } catch (error) {
    console.error('Create icebreaker error:', error);
    return res.status(500).json({ error: 'Could not ask The Button' });
  }
}
