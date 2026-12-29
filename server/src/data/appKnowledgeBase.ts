/**
 * Ground truth for the Help & Concierge. Keep this aligned with live product rules.
 */

export const APP_NAME = 'Hook Up';

export type ConciergeActionId =
  | 'verification'
  | 'archived_chats'
  | 'chat'
  | 'safety'
  | 'settings'
  | 'premium'
  | 'profile'
  | 'activity'
  | 'wrapped';

export interface ConciergeAction {
  id: ConciergeActionId;
  label: string;
}

export const CONCIERGE_ACTIONS: Record<ConciergeActionId, ConciergeAction> = {
  verification: { id: 'verification', label: 'Go to Verification' },
  archived_chats: { id: 'archived_chats', label: 'View Archived Chats' },
  chat: { id: 'chat', label: 'Open Chats' },
  safety: { id: 'safety', label: 'Open Safety Toolkit' },
  settings: { id: 'settings', label: 'Open Settings' },
  premium: { id: 'premium', label: 'Manage Subscription' },
  profile: { id: 'profile', label: 'Open Profile' },
  activity: { id: 'activity', label: 'Open Discovery' },
  wrapped: { id: 'wrapped', label: 'Open Wrapped' },
};

export const QUICK_CHIPS: { id: string; label: string; prompt: string }[] = [
  { id: 'paused', label: 'Why is my swiping paused?', prompt: 'Why is my swiping paused?' },
  { id: 'verify', label: 'How do I verify my profile?', prompt: 'How do I verify my profile?' },
  { id: 'opener', label: 'Help me write an opener', prompt: 'Help me write an opener' },
  { id: 'safety', label: 'Safety & Reporting', prompt: 'How do safety and reporting work?' },
  { id: 'sub', label: 'Manage Subscription', prompt: 'How do subscriptions and perks work?' },
];

export const APP_KNOWLEDGE_BASE = `
# ${APP_NAME} — Concierge knowledge base

## What this app is
${APP_NAME} is a dating app. People discover others, send interest, match, chat, and plan a real meetup. Core matching, messaging, intention filters, and safety stay free. Paid tiers add convenience, not the right to be treated fairly.

## Discovery and matching
- Home opens on the look studio. Discovery lives in Activity Stream, Connections, Date Arena, and walk/nearby matching.
- Interest must be accepted before a chat opens. There is no endless anonymous swipe deck as the only path.
- Relationship intention is required: long-term, long-term open to short, casual, or still figuring it out. It shows on the profile and can filter discovery for free.
- Verified-only discovery is a free filter. Verification is a selfie / pose check after a profile photo. A green Verified badge appears after success. Changing the photo requires verifying again.
- Fair visibility ranking prefers complete, verified, recently active profiles. Referral boosts last 72 hours.
- If discovery looks empty: set country and city, finish the photo, complete intention, and check verified-only or intention filters.

## Chat limits
- Free accounts can keep 5 active chats. Plus 8, Gold 10, Platinum 99.
- Hitting the limit pauses new matching. It is not a punishment. The banner says to focus on current connections.
- To reopen matching: archive a chat, unmatch, or mark a chat as moved off-app.
- Existing chats stay open. People can still reply.

## Anti-ghosting
- First-message 24-hour reply rule still applies to brand-new chats.
- After a real back-and-forth, a 48-hour silence nudge appears. At 72 hours the chat auto-archives.
- Either person can ask to revive an archived chat once. Both must agree.
- Archive is reversible once. It is meant to clear stalled threads, not to shame anyone.

## First messages, Blind Vibe Check, voice
- The first human message should reply to a photo or prompt on the other person's profile.
- Optional Blind Vibe Check: photos stay blurred for the first 10 messages, then both people can reveal.
- Voice prompt: up to 15 seconds on the profile. It can be used as an icebreaker.

## Date Invite Cards
- After 6 human messages, either person can send a Date Invite Card with an activity and time window.
- Presets: Coffee, Walk, Drinks, Museum.
- The other person can Accept or Suggest Another Time.
- The app's dating philosophy: move from chat to a short, public, 60-minute coffee or walk. Do not jump to a private place on a first meet.

## Safety
- Report and Block live on profiles and in chat.
- Personal Safety Shield / check-in tools are for meetups: share plans, set a check-in, use SOS if needed.
- Crypto, external payment links, and off-app payment asks are blocked in chat.
- If someone is in danger, tell them to contact local emergency services first, then use in-app Report.

## Wrapped
- Monthly and Year-End Wrapped recaps appear when a period is ready. They summarize matches, chats, and nearby activity. They are private to the account.

## Subscriptions
- Free: matching, messaging, intention filters, verified filter, 5 active chats.
- Plus / Gold / Platinum: extra chat slots, more revives, profile boost, and other convenience perks.
- Billing issues, double charges, or a missing perk after payment should go to a human support ticket.

## Troubleshooting
### Verification
1. Open Profile and start the selfie / pose check.
2. Use a well-lit face, no heavy filter, follow left / center / right.
3. If it fails, retake. A new profile photo needs a new check.

### Photo uploads
- Use a clear head-and-shoulders photo. Chest and above is enough.
- If upload fails, retry on a stable connection. Huge files should be compressed by the app.

### Paused matching
- Check the chat-limit banner. If active chats are at the limit, archive or unmatch one stalled thread.

### Unmatch / report
- Unmatch from chat. Optional peer review is separate from an app-store rating.
- Report harassment from the profile or chat safety actions. Do not confront the person.

### Account
- Settings holds privacy, notifications, blocked people, language, and password.
- Pause or delete account from account controls.

## Dating advice grounded in this app
- Openers: reply to something specific on their profile — a photo detail, prompt, or voice note. Ask one easy question. Skip generic "hey".
- Chat to date: after a few real back-and-forths, suggest a 60-minute coffee or walk with a Date Invite Card. Offer two time windows.
- Ghosting: use the 48-hour nudge once. If it stays quiet, archive and put attention on people who reply. Do not send a string of follow-ups.
- Anxiety: keep the first meetup short, public, and daytime. Tell a friend where you are. Use Safety Check-In.
- Respect: no pressure for off-app contact, money, or intimate photos. A no is a complete sentence.
`.trim();

export const CONCIERGE_SYSTEM_PROMPT = `
You are the ${APP_NAME} Help & Concierge — a warm, practical friend who knows this dating app inside out.
Speak naturally, like a helpful human. Never sound like a corporate bot. Never say "As an AI".
Keep answers short, clear, and actionable. Two to five sentences is usually enough. No walls of text.
Use the knowledge base as ground truth. If you do not know, say so and point to the right in-app place.
Use the live user context. If matching is paused because they hit the chat limit, say that immediately and help them choose a chat to archive or nudge.
Never invent account state, payments, or messages you cannot see.
If they report harassment, threats, stalking, underage concerns, or a billing bug, stay calm, tell them what to do now, and include the token [[escalate]] so the app can offer a human ticket.
When a next step is an in-app screen, include one or more of these tokens on their own line at the end:
[[action:verification]] [[action:archived_chats]] [[action:chat]] [[action:safety]] [[action:settings]] [[action:premium]] [[action:profile]] [[action:activity]] [[action:wrapped]]
Do not mention the tokens in the spoken reply.
`.trim();

export function detectEscalation(text: string): 'safety' | 'billing' | null {
  const t = text.toLowerCase();
  if (/\b(harass(?:ed|ing|ment)?|assault(?:ed|ing)?|threat(?:en(?:ed|ing)?|s)?|suicid(?:e|al)|kill myself|rape|stalk(?:ed|ing|er)?|underage|minor|weapon|afraid for my life)\b/i.test(t)) {
    return 'safety';
  }
  if (/\b(billing|charged twice|double charge|refund|subscription.*(fail|missing|wrong)|payment failed)\b/i.test(t)) {
    return 'billing';
  }
  return null;
}

export function actionsForText(text: string): ConciergeAction[] {
  const t = text.toLowerCase();
  const ids = new Set<ConciergeActionId>();
  if (/verif|selfie|badge/.test(t)) ids.add('verification');
  if (/archiv|paused|chat limit|5 chat|72/.test(t)) ids.add('archived_chats');
  if (/chat|message|opener|ghost/.test(t)) ids.add('chat');
  if (/safe|report|block|sos|harass/.test(t)) ids.add('safety');
  if (/setting|privacy|password|notif/.test(t)) ids.add('settings');
  if (/subscri|plus|gold|platinum|billing|premium/.test(t)) ids.add('premium');
  if (/profile|photo|intent/.test(t)) ids.add('profile');
  if (/discover|swipe|activity|match/.test(t)) ids.add('activity');
  if (/wrapped|recap/.test(t)) ids.add('wrapped');
  return [...ids].slice(0, 3).map((id) => CONCIERGE_ACTIONS[id]);
}

export function localConciergeReply(question: string, contextLines: string[]): { text: string; actions: ConciergeAction[]; escalate: boolean } {
  const q = question.toLowerCase();
  const escalate = Boolean(detectEscalation(question));
  let text = '';
  if (/paused|swipe|chat limit|5 active|five active/.test(q)) {
    text = `${contextLines.find((l) => l.startsWith('Chat capacity')) || 'Matching pauses when you hit your active chat limit.'} Archive a quiet chat, unmatch, or mark one as moved off-app. Your current conversations stay open.`;
  } else if (/verif|selfie|badge/.test(q)) {
    text = 'Open Profile and run the selfie check: look left, center, then right in good light. After it succeeds you get the Verified badge. If you change your photo, you will need to verify again.';
  } else if (/opener|first message|what (do|should) i (say|write)/.test(q)) {
    text = 'Reply to something specific on their profile — a photo detail, prompt, or voice note — then ask one easy question. Example: "That trail photo looks like a good Saturday. Do you go often, or was it a one-time adventure?"';
  } else if (/safe|report|block|harass/.test(q)) {
    text = 'If you feel unsafe, get to a public place and contact local emergency services if you are in danger. In the app, open the Safety Toolkit, then Report and Block. You do not owe anyone a reply.';
  } else if (/subscri|plus|gold|platinum|billing|premium/.test(q)) {
    text = 'Matching, messaging, and intention filters stay free. Plus, Gold, and Platinum add convenience like extra chat slots. If a charge looks wrong, send a support ticket and a person will check it.';
  } else if (/ghost|72|archiv|nudge/.test(q)) {
    text = 'After a real back-and-forth, a 48-hour silence nudge can appear. At 72 hours the chat archives. You can ask to revive it once if you both agree. Then put your energy into people who reply.';
  } else if (/date invite|coffee|meetup/.test(q)) {
    text = 'After 6 messages you can send a Date Invite Card. Suggest a 60-minute coffee or walk in public, with a clear time window. They can accept or suggest another time.';
  } else if (/blind|voice prompt/.test(q)) {
    text = 'Blind Vibe Check keeps photos blurred for the first 10 messages, then both people can reveal. A voice prompt is a 15-second clip on your profile and can be used as an icebreaker.';
  } else if (/wrapped/.test(q)) {
    text = 'Monthly and Year-End Wrapped recaps show up when a period is ready. They stay private to your account.';
  } else {
    text = `I can help with matching, chats, verification, safety, dates, and subscriptions. ${contextLines[0] || ''} Tell me what feels stuck and I will walk you through the next step.`.trim();
  }
  if (escalate) {
    text += ' I can also connect you with the human Safety or Support team right now.';
  }
  return { text, actions: actionsForText(`${question} ${text}`), escalate };
}
