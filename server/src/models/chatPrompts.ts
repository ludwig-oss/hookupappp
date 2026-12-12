import { readFile } from 'fs/promises';
import { join } from 'path';
import { query, usePostgres } from '../db/index.js';
import { writeJsonFile } from '../utils/writeJsonFile.js';
import type { IcebreakerCategory } from '../services/buttonHost.js';

export type ChatPrompt = {
  id: string;
  matchId: string;
  userAId: string;
  userBId: string;
  question: string;
  category: IcebreakerCategory;
  userAAnswered: boolean;
  userBAnswered: boolean;
  createdBy: string;
  createdAt: string;
};

const JSON_PATH = join(process.cwd(), 'server', 'data', 'chat-prompts.json');
const COOLDOWN_MS = 45_000;

type Row = {
  id: string;
  match_id: string;
  user_a_id: string;
  user_b_id: string;
  question_text: string;
  category: IcebreakerCategory;
  user_a_answered: boolean;
  user_b_answered: boolean;
  created_by: string;
  created_at: Date | string;
};

function fromRow(row: Row): ChatPrompt {
  return {
    id: row.id,
    matchId: row.match_id,
    userAId: row.user_a_id,
    userBId: row.user_b_id,
    question: row.question_text,
    category: row.category,
    userAAnswered: Boolean(row.user_a_answered),
    userBAnswered: Boolean(row.user_b_answered),
    createdBy: row.created_by,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

async function readJson(): Promise<ChatPrompt[]> {
  try {
    const raw = JSON.parse(await readFile(JSON_PATH, 'utf8')) as ChatPrompt[];
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export async function latestPrompt(matchId: string): Promise<ChatPrompt | null> {
  if (usePostgres()) {
    const res = await query<Row>(
      `SELECT * FROM chat_prompts WHERE match_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [matchId]
    );
    return res.rows[0] ? fromRow(res.rows[0]) : null;
  }
  const rows = (await readJson()).filter((row) => row.matchId === matchId);
  rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return rows[0] || null;
}

export async function listQuestions(matchId: string): Promise<string[]> {
  if (usePostgres()) {
    const res = await query<{ question_text: string }>(
      `SELECT question_text FROM chat_prompts WHERE match_id = $1 ORDER BY created_at DESC LIMIT 6`,
      [matchId]
    );
    return res.rows.map((row) => row.question_text);
  }
  return (await readJson())
    .filter((row) => row.matchId === matchId)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .slice(0, 6)
    .map((row) => row.question);
}

export function cooldownRemaining(prompt: ChatPrompt | null): number {
  if (!prompt) return 0;
  const elapsed = Date.now() - new Date(prompt.createdAt).getTime();
  return Math.max(0, COOLDOWN_MS - elapsed);
}

export async function insertPrompt(prompt: ChatPrompt): Promise<ChatPrompt> {
  if (usePostgres()) {
    await query(
      `INSERT INTO chat_prompts (
        id, match_id, user_a_id, user_b_id, question_text, category,
        user_a_answered, user_b_answered, created_by, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        prompt.id,
        prompt.matchId,
        prompt.userAId,
        prompt.userBId,
        prompt.question,
        prompt.category,
        prompt.userAAnswered,
        prompt.userBAnswered,
        prompt.createdBy,
        prompt.createdAt,
      ]
    );
    return prompt;
  }
  const rows = await readJson();
  rows.push(prompt);
  await writeJsonFile(JSON_PATH, rows);
  return prompt;
}

export async function saveAnswers(prompt: ChatPrompt): Promise<void> {
  if (usePostgres()) {
    await query(
      `UPDATE chat_prompts
       SET user_a_answered = $2, user_b_answered = $3
       WHERE id = $1 AND match_id = $4`,
      [prompt.id, prompt.userAAnswered, prompt.userBAnswered, prompt.matchId]
    );
    return;
  }
  const rows = await readJson();
  const idx = rows.findIndex((row) => row.id === prompt.id && row.matchId === prompt.matchId);
  if (idx >= 0) {
    rows[idx] = prompt;
    await writeJsonFile(JSON_PATH, rows);
  }
}
