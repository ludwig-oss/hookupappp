/**
 * Narrow tools an AI guide is allowed to call.
 * Tools always run as the signed-in user. They never use the system/admin database role.
 * Mutating tools return confirmationRequired until the user sends confirmed: true.
 */
import { getDbContext } from '../db/context.js';
import { getConversation } from '../models/chat.js';
import { getUserById } from '../models/user.js';

export type ToolEffect = 'read' | 'mutate';

export type ToolResult =
  | { ok: true; data: unknown }
  | { ok: false; error: string; status: number; confirmationRequired?: boolean };

type ToolArgs = Record<string, unknown>;

type ToolSpec = {
  effect: ToolEffect;
  parse: (raw: unknown) => { ok: true; args: ToolArgs } | { ok: false; error: string };
  run: (actorId: string, args: ToolArgs) => Promise<unknown>;
};

function asObject(raw: unknown): ToolArgs | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  return raw as ToolArgs;
}

function stringField(args: ToolArgs, key: string, max: number): string | null {
  const value = args[key];
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) return null;
  return trimmed;
}

const TOOLS: Record<string, ToolSpec> = {
  read_my_profile: {
    effect: 'read',
    parse: (raw) => {
      const args = asObject(raw) ?? {};
      if ('userId' in args) return { ok: false, error: 'userId is not accepted' };
      return { ok: true, args };
    },
    run: async (actorId) => {
      const user = await getUserById(actorId);
      if (!user) return null;
      return {
        id: user.id,
        name: user.name,
        username: user.username,
        city: user.city ?? null,
      };
    },
  },
  read_my_conversation: {
    effect: 'read',
    parse: (raw) => {
      const args = asObject(raw);
      if (!args) return { ok: false, error: 'Arguments must be an object' };
      const otherUserId = stringField(args, 'otherUserId', 80);
      if (!otherUserId) return { ok: false, error: 'otherUserId is required' };
      if ('userId' in args) return { ok: false, error: 'userId is not accepted' };
      return { ok: true, args: { otherUserId } };
    },
    run: async (actorId, args) => {
      const otherUserId = String(args.otherUserId);
      const messages = await getConversation(actorId, otherUserId);
      return messages.slice(-24).map((message) => ({
        from: message.fromUserId === actorId ? 'me' : 'them',
        text: String(message.content || '').slice(0, 400),
      }));
    },
  },
};

export function listAgentTools(): Array<{ name: string; effect: ToolEffect }> {
  return Object.entries(TOOLS).map(([name, spec]) => ({ name, effect: spec.effect }));
}

export async function executeAgentTool(params: {
  actorId: string;
  name: string;
  args: unknown;
  confirmed?: boolean;
}): Promise<ToolResult> {
  const ctx = getDbContext();
  if (!ctx || ctx.mode !== 'user' || ctx.userId !== params.actorId) {
    return { ok: false, status: 403, error: 'Tools must run as the signed-in user' };
  }
  const spec = TOOLS[params.name];
  if (!spec) return { ok: false, status: 404, error: 'Unknown tool' };
  if (spec.effect === 'mutate' && params.confirmed !== true) {
    return {
      ok: false,
      status: 400,
      error: 'Confirm this action before it runs',
      confirmationRequired: true,
    };
  }
  const parsed = spec.parse(params.args);
  if (!parsed.ok) return { ok: false, status: 400, error: parsed.error };
  const data = await spec.run(params.actorId, parsed.args);
  return { ok: true, data };
}

export type ParsedGuideChat = {
  guideId: string;
  message: string;
  history: Array<{ from: 'me' | 'guide'; text: string }>;
};

/** Strict argument check for guide chat. Rejects extra identity fields. */
export function parseGuideChatBody(body: unknown): { ok: true; value: ParsedGuideChat } | { ok: false; error: string } {
  const args = asObject(body);
  if (!args) return { ok: false, error: 'Invalid body' };
  const guideId = stringField(args, 'guideId', 64);
  if (!guideId || !/^[a-z0-9-]+$/i.test(guideId)) return { ok: false, error: 'guideId is required' };
  const message = typeof args.message === 'string' ? args.message : '';
  if (!message.trim() || message.length > 1200) return { ok: false, error: 'Message must be 1–1200 characters' };
  const historyRaw = Array.isArray(args.history) ? args.history.slice(-14) : [];
  const history: ParsedGuideChat['history'] = [];
  for (const entry of historyRaw) {
    const row = asObject(entry);
    if (!row) continue;
    const from = row.from === 'guide' ? 'guide' : row.from === 'me' ? 'me' : null;
    const text = typeof row.text === 'string' ? row.text.slice(0, 800) : '';
    if (!from || !text) continue;
    history.push({ from, text });
  }
  return { ok: true, value: { guideId, message, history } };
}

/** Drop model output that tries to invoke a tool or claim an action already happened. */
export function stripModelActions(reply: string): string {
  const trimmed = reply.trim();
  if (trimmed.startsWith('{') && /"(tool|function|action|name)"\s*:/.test(trimmed)) {
    return 'I can talk this through, but I can’t do that from chat. Use the button in the app if you want it done.';
  }
  return reply;
}
