import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { HAIR_STYLE_GUIDES } from '../data/aiHairGuides.js';
import { FASHION_STYLE_GUIDES } from '../data/aiFashionGuides.js';
import { creditGuideSessionPayment, splitSessionPayment } from '../models/guideWallet.js';

export const DROP_PRICE_EUR = 9;
export const FREE_DROP_TRIES = 2;

export type DropKind = 'hair' | 'outfit';

export interface DropPiece {
  id: string;
  month: string;
  kind: DropKind;
  name: string;
  guideId: string;
  guideName: string;
  image: string | null;
  note: string;
  createdAt: string;
}

export interface DropAccess {
  userId: string;
  month: string;
  tries: number;
  paid: boolean;
}

interface Store {
  pieces: DropPiece[];
  access: DropAccess[];
}

const dataDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../data');
const storePath = path.join(dataDir, 'style-drops.json');

export function monthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function daysLeftInMonth(date = new Date()) {
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return end - date.getDate();
}

function seed(month: string): DropPiece[] {
  const now = new Date().toISOString();
  return [
    {
      id: `${month}-kayra-crown`,
      month,
      kind: 'hair',
      name: 'Kayra crown drop',
      guideId: 'kayra-theodore',
      guideName: 'Kayra Theodore',
      image: '/hair/priority/radial-crown.jpg',
      note: 'This month’s hair reveal.',
      createdAt: now,
    },
    {
      id: `${month}-guido-spike`,
      month,
      kind: 'hair',
      name: 'Guido spike drop',
      guideId: 'guido-palau',
      guideName: 'Guido Palau',
      image: '/hair/priority/spike-headdress.jpg',
      note: 'This month’s hair reveal.',
      createdAt: now,
    },
    {
      id: `${month}-wisdom-column`,
      month,
      kind: 'outfit',
      name: 'Wisdom column look',
      guideId: 'wisdom-kaye',
      guideName: 'Wisdom Kaye',
      image: null,
      note: 'Long column coat, sharp trouser, one metal shoe.',
      createdAt: now,
    },
    {
      id: `${month}-ford-evening`,
      month,
      kind: 'outfit',
      name: 'Ford evening suit',
      guideId: 'tom-ford',
      guideName: 'Tom Ford',
      image: null,
      note: 'Black evening suit, open collar, polished oxford.',
      createdAt: now,
    },
  ];
}

async function readStore(): Promise<Store> {
  try {
    const parsed = JSON.parse(await readFile(storePath, 'utf-8')) as Store;
    return { pieces: parsed.pieces || [], access: parsed.access || [] };
  } catch {
    return { pieces: [], access: [] };
  }
}

async function writeStore(store: Store) {
  await mkdir(dataDir, { recursive: true });
  await writeFile(storePath, JSON.stringify(store, null, 2));
}

function withSeed(store: Store, month: string) {
  const have = new Set(store.pieces.filter((item) => item.month === month).map((item) => item.id));
  for (const piece of seed(month)) {
    if (!have.has(piece.id)) store.pieces.push(piece);
  }
}

export async function getMonthDrop(userId: string) {
  const month = monthKey();
  const store = await readStore();
  withSeed(store, month);
  await writeStore(store);
  const access = store.access.find((item) => item.userId === userId && item.month === month) || {
    userId,
    month,
    tries: 0,
    paid: false,
  };
  const pieces = store.pieces.filter((item) => item.month === month);
  return {
    month,
    daysLeft: daysLeftInMonth(),
    priceEur: DROP_PRICE_EUR,
    freeTries: FREE_DROP_TRIES,
    triesUsed: access.tries,
    triesLeft: access.paid ? FREE_DROP_TRIES : Math.max(0, FREE_DROP_TRIES - access.tries),
    paid: access.paid,
    guideSharePercent: 80,
    appSharePercent: 20,
    pieces,
    reminders: remindersFor(pieces, month),
  };
}

function remindersFor(pieces: DropPiece[], month: string) {
  const daysLeft = daysLeftInMonth();
  const hairIds = new Set(pieces.filter((item) => item.kind === 'hair').map((item) => item.guideId));
  const outfitIds = new Set(pieces.filter((item) => item.kind === 'outfit').map((item) => item.guideId));
  const hairDue = HAIR_STYLE_GUIDES.filter((guide) => !hairIds.has(guide.id)).map((guide) => guide.name);
  const outfitDue = FASHION_STYLE_GUIDES.filter((guide) => !outfitIds.has(guide.id)).map((guide) => guide.name);
  return {
    month,
    daysLeft,
    hairDue,
    outfitDue,
    message: `Hair guides and outfit guides have ${daysLeft} day${daysLeft === 1 ? '' : 's'} left to file this month’s drop. Guides keep 80%. The app keeps 20%.`,
  };
}

export async function tryDropPiece(userId: string, pieceId: string) {
  const month = monthKey();
  const store = await readStore();
  withSeed(store, month);
  const piece = store.pieces.find((item) => item.id === pieceId && item.month === month);
  if (!piece) return null;
  let access = store.access.find((item) => item.userId === userId && item.month === month);
  if (!access) {
    access = { userId, month, tries: 0, paid: false };
    store.access.push(access);
  }
  if (!access.paid && access.tries >= FREE_DROP_TRIES) {
    await writeStore(store);
    return { allowed: false, piece, triesUsed: access.tries, paid: false, priceEur: DROP_PRICE_EUR };
  }
  if (!access.paid) access.tries += 1;
  await writeStore(store);
  return {
    allowed: true,
    piece,
    triesUsed: access.tries,
    paid: access.paid,
    priceEur: DROP_PRICE_EUR,
    triesLeft: access.paid ? FREE_DROP_TRIES : Math.max(0, FREE_DROP_TRIES - access.tries),
  };
}

export async function unlockDrop(userId: string) {
  const month = monthKey();
  const store = await readStore();
  withSeed(store, month);
  let access = store.access.find((item) => item.userId === userId && item.month === month);
  if (!access) {
    access = { userId, month, tries: FREE_DROP_TRIES, paid: false };
    store.access.push(access);
  }
  if (!access.paid) {
    access.paid = true;
    const guides = [...new Set(store.pieces.filter((item) => item.month === month).map((item) => item.guideId))];
    const each = Math.round((DROP_PRICE_EUR / Math.max(1, guides.length)) * 100) / 100;
    const shares: Array<{ guideId: string; guideEur: number; appEur: number }> = [];
    for (const guideId of guides) {
      const split = await creditGuideSessionPayment({
        guideUserId: `guide:${guideId}`,
        grossEur: each,
        bookingId: `${month}:${userId}`,
        paymentMethod: 'stripe',
      });
      shares.push({ guideId, guideEur: split.guideShare, appEur: split.platformFee });
    }
    await writeStore(store);
    const total = splitSessionPayment(DROP_PRICE_EUR);
    return { paid: true, priceEur: DROP_PRICE_EUR, guideShareEur: total.guideShare, appShareEur: total.platformFee, shares };
  }
  await writeStore(store);
  return { paid: true, priceEur: DROP_PRICE_EUR, guideShareEur: 0, appShareEur: 0, shares: [] };
}

export async function submitDropPiece(input: { kind: DropKind; name: string; guideId: string; image?: string; note?: string }) {
  const roster = input.kind === 'hair' ? HAIR_STYLE_GUIDES : FASHION_STYLE_GUIDES;
  const guide = roster.find((item) => item.id === input.guideId);
  if (!guide) return { error: input.kind === 'hair' ? 'Pick a hair guide.' : 'Pick an outfit guide.' };
  const name = input.name.trim();
  if (name.length < 2) return { error: 'Name the piece.' };
  const month = monthKey();
  const store = await readStore();
  const piece: DropPiece = {
    id: `${month}-${guide.id}-${Date.now()}`,
    month,
    kind: input.kind,
    name,
    guideId: guide.id,
    guideName: guide.name,
    image: input.image?.trim() || null,
    note: input.note?.trim() || 'Filed before the month ended.',
    createdAt: new Date().toISOString(),
  };
  store.pieces.push(piece);
  await writeStore(store);
  return { piece, reminders: remindersFor(store.pieces.filter((item) => item.month === month), month) };
}
