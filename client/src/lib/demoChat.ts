import type { Conversation, Message } from '../api/chat';
import { DEMO_PROFILES } from '../features/social-suite/demoCatalog';

const STORE_KEY = 'demo-chats-v1';

interface DemoChatStore {
  conversations: Conversation[];
  messages: Record<string, Message[]>;
}

export function isDemoChatId(id: string | null | undefined): boolean {
  return Boolean(id && id.startsWith('demo-'));
}

export function demoChatName(id: string): string {
  return DEMO_PROFILES.find((profile) => profile.id === id)?.name || 'Demo person';
}

function emptyStore(): DemoChatStore {
  return { conversations: [], messages: {} };
}

function readStore(): DemoChatStore {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(STORE_KEY) || '') as DemoChatStore;
    if (!parsed || !Array.isArray(parsed.conversations) || !parsed.messages) return emptyStore();
    return parsed;
  } catch {
    return emptyStore();
  }
}

function writeStore(store: DemoChatStore) {
  sessionStorage.setItem(STORE_KEY, JSON.stringify(store));
}

function makeMessage(fromUserId: string, toUserId: string, content: string): Message {
  return {
    id: `demo-msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    fromUserId,
    toUserId,
    content,
    createdAt: new Date().toISOString(),
    read: true,
  };
}

export function listDemoConversations(): Conversation[] {
  return readStore().conversations;
}

export function getDemoMessages(otherUserId: string): Message[] {
  return readStore().messages[otherUserId] || [];
}

export function openDemoChat(otherUserId: string, myUserId: string, opener?: string): Conversation {
  const store = readStore();
  const existing = store.conversations.find((row) => row.userId === otherUserId);
  if (existing) return existing;
  const first = makeMessage(
    otherUserId,
    myUserId,
    opener || `Hey, it's ${demoChatName(otherUserId)}. Glad we matched — this chat is session only.`
  );
  const conversation: Conversation = {
    userId: otherUserId,
    name: demoChatName(otherUserId),
    profilePicture: null,
    lastMessage: first,
    unreadCount: 1,
    intent: 'serious',
  };
  store.conversations = [conversation, ...store.conversations];
  store.messages[otherUserId] = [first];
  writeStore(store);
  return conversation;
}

export function sendDemoMessage(otherUserId: string, myUserId: string, content: string): Message {
  const store = readStore();
  if (!store.conversations.some((row) => row.userId === otherUserId)) {
    openDemoChat(otherUserId, myUserId);
    return sendDemoMessage(otherUserId, myUserId, content);
  }
  const mine = makeMessage(myUserId, otherUserId, content);
  const reply = makeMessage(
    otherUserId,
    myUserId,
    'Got it. Tell me more — this demo chat stays in this session.'
  );
  const thread = [...(store.messages[otherUserId] || []), mine, reply];
  store.messages[otherUserId] = thread;
  store.conversations = store.conversations.map((row) =>
    row.userId === otherUserId ? { ...row, lastMessage: reply, unreadCount: 0 } : row
  );
  writeStore(store);
  return mine;
}

export function markDemoChatRead(otherUserId: string) {
  const store = readStore();
  store.conversations = store.conversations.map((row) =>
    row.userId === otherUserId ? { ...row, unreadCount: 0 } : row
  );
  writeStore(store);
}
