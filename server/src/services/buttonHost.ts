/**
 * The Button — one shared question for both people in a chat.
 * The model only sees public profile lines. It cannot call tools or send messages.
 */
import { callOpenAiChat } from './llmChat.js';

export type IcebreakerCategory = 'playful' | 'deep' | 'debate';

export type PublicProfileCard = {
  name: string;
  bio: string;
  interests: string[];
  city: string;
  occupation: string;
  education: string;
};

export type HostQuestion = {
  question: string;
  category: IcebreakerCategory;
};

const CATEGORIES: IcebreakerCategory[] = ['playful', 'deep', 'debate'];
const GENERIC = /how was your week|what do you do for work|how's your week|how is your week/i;

export function canonicalMatchId(userA: string, userB: string): string | null {
  if (!isSafeId(userA) || !isSafeId(userB) || userA === userB) return null;
  const [left, right] = [userA, userB].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return `${left}~${right}`;
}

export function parseMatchId(matchId: string, actorId: string): { userA: string; userB: string; otherId: string } | null {
  const raw = decodeURIComponent(matchId || '').trim();
  const parts = raw.split('~');
  if (parts.length !== 2) return null;
  const [userA, userB] = parts;
  if (canonicalMatchId(userA, userB) !== raw) return null;
  if (actorId !== userA && actorId !== userB) return null;
  return { userA, userB, otherId: actorId === userA ? userB : userA };
}

function isSafeId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,80}$/.test(id);
}

export function parseHostQuestion(raw: string): HostQuestion | null {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object') return null;
  const record = data as { question?: unknown; category?: unknown };
  const category = record.category;
  if (category !== 'playful' && category !== 'deep' && category !== 'debate') return null;
  const question = String(record.question || '').replace(/\s+/g, ' ').trim();
  if (question.length < 12 || question.length > 280) return null;
  if (GENERIC.test(question)) return null;
  if ((question.match(/[.?!]/g) || []).length > 3) return null;
  return { question, category };
}

function clip(value: unknown, max: number): string {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

export function toPublicCard(user: {
  name?: string | null;
  bio?: string | null;
  interests?: string[] | null;
  city?: string | null;
  occupation?: string | null;
  education?: string | null;
}): PublicProfileCard {
  return {
    name: clip(user.name, 40) || 'Someone',
    bio: clip(user.bio, 400),
    interests: (user.interests || []).map((item) => clip(item, 40)).filter(Boolean).slice(0, 8),
    city: clip(user.city, 60),
    occupation: clip(user.occupation, 60),
    education: clip(user.education, 60),
  };
}

function detail(card: PublicProfileCard): string {
  const raw =
    card.interests[0] ||
    card.bio.split(/[.!?]/)[0]?.trim() ||
    card.city ||
    card.occupation ||
    'their own weird rule for a good day';
  return raw.slice(0, 48);
}

export function fallbackQuestion(a: PublicProfileCard, b: PublicProfileCard, previous: string[]): HostQuestion {
  const used = new Set(previous.map((q) => q.toLowerCase()));
  const options: HostQuestion[] = [
    {
      category: 'playful',
      question: `${a.name} is about ${detail(a)}, and ${b.name} is about ${detail(b)}. What’s the one shared disaster you’d both laugh about later?`,
    },
    {
      category: 'debate',
      question: `${a.name} would pack ${detail(a)}. ${b.name} would pack ${detail(b)}. Who gets the deciding vote when you only have one plan?`,
    },
    {
      category: 'deep',
      question: `Between ${detail(a)} and ${detail(b)}, which one of you is easier to disappoint — and what would actually fix it?`,
    },
  ];
  return options.find((item) => !used.has(item.question.toLowerCase()) && item.question.length <= 280) || options[0];
}

export async function writeHostQuestion(input: {
  a: PublicProfileCard;
  b: PublicProfileCard;
  recentLines: string[];
  previousQuestions: string[];
}): Promise<HostQuestion> {
  const fallback = fallbackQuestion(input.a, input.b, input.previousQuestions);
  const llm = await callOpenAiChat({
    model: process.env.OPENAI_GUIDE_MODEL || 'gpt-4o-mini',
    temperature: 0.8,
    max_tokens: 180,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content: `You are The Button, the host of a two-person dating chat. Write ONE question both people will answer in the chat.
Rules:
- 1 or 2 sentences. Under 280 characters.
- Never ask "How was your week?" or "What do you do for work?"
- Use a specific detail from EACH person (bio, interest, city, or a past answer).
- Mix a playful dilemma, a hot take, or a real vulnerability.
- Do not mention that you are an AI. Do not give advice. Do not invent private facts.
Return JSON only: {"question":"...","category":"playful"|"deep"|"debate"}`,
      },
      {
        role: 'user',
        content: JSON.stringify({
          personA: input.a,
          personB: input.b,
          recentChat: input.recentLines.slice(-8),
          alreadyAsked: input.previousQuestions.slice(-6),
        }),
      },
    ],
  });
  if (!llm) return fallback;
  return parseHostQuestion(llm) || fallback;
}

export { CATEGORIES };
