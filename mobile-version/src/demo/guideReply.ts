/**
 * Demo Mode answers for Amara and Kenji.
 * No network. The reply has to address the sentence they typed.
 */

type Line = { from?: string; text?: string };

function topicOf(text: string): 'outfit' | 'hair' | 'face' | 'texting' | 'date' | 'money' | 'intimacy' | 'general' {
  const q = text.toLowerCase();
  if (/\b(outfit|outfits|clothes|clothing|wear|wearing|shirt|shoes|shoe|dress|jacket|style|wardrobe|fit)\b/.test(q)) return 'outfit';
  if (/\b(hair|haircut|fringe|beard|fade)\b/.test(q)) return 'hair';
  if (/\b(face|skin|groom|jaw|beard line)\b/.test(q)) return 'face';
  if (/\b(text|texting|reply|message|ghost|left on read|what do i say)\b/.test(q)) return 'texting';
  if (/\b(date|dating|free day|saturday|meet|plans)\b/.test(q)) return 'date';
  if (/\b(money|rent|spend|budget|debt|pay)\b/.test(q)) return 'money';
  if (/\b(intimacy|bedroom|sex)\b/.test(q)) return 'intimacy';
  return 'general';
}

function answer(topic: 'outfit' | 'hair' | 'face' | 'texting' | 'date' | 'money' | 'intimacy' | 'general', first: string, asked: string): string {
  if (topic === 'outfit') {
    return `${first}: Yes. One outfit, not a closet. Dark straight trousers, a plain shirt or fine knit in a colour close to your skin, and clean leather shoes. No logo, no extra jacket unless it is cold. For a Lisbon evening, leave the shirt untucked and stop there. If you tell me the place — market, dinner, or a walk — I will cut this to the exact pieces.`;
  }
  if (topic === 'hair') {
    return `${first}: Keep the length you can actually maintain. A short taper on the sides and enough on top to push back with your fingers. Book the cut the week you have a date, not the morning of. If you want a change, say how long it is now.`;
  }
  if (topic === 'face') {
    return `${first}: Wash, moisturise, and fix the neckline of the beard if you have one. That does more than a new product. Sleep and a shirt that fits the shoulders change the photo more than a filter. Tell me what bothers you in the mirror and I will name one change.`;
  }
  if (topic === 'texting') {
    return `${first}: Send one clear line with a time, then stop. “Thursday at 7, the café on the corner?” beats a paragraph. If they have gone quiet, one follow-up after a day is enough. Paste the last message they sent and I will write the reply.`;
  }
  if (topic === 'date') {
    return `${first}: Use Date Arena. Set the age gap, the life stage, and the weekday you are actually free. The app picks the person who fits all three and chooses the plan. Missing it without emergency proof costs the other person €10. Which day can you keep?`;
  }
  if (topic === 'money') {
    return `${first}: Name the number. Rent, the debt, or what a night out costs. Then cut one repeat spend this week and put that amount aside. I will not invent a budget. Tell me the amount and what it is for.`;
  }
  if (topic === 'intimacy') {
    return `${first}: Say what you want in one plain sentence, and ask what they want, before anyone’s clothes are a topic. If something is off, stop and name it. I can help you phrase that. I will not invent a partner’s reaction.`;
  }
  const short = asked.replace(/\s+/g, ' ').trim().slice(0, 80);
  return `${first}: I can help with an outfit, a haircut, a text, a date plan, or money. You wrote “${short}”. Tell me which of those it is, and one detail — the day, the place, or the last message — and I will give you the next move.`;
}

const REFUSAL =
  /\b(under\s*18|underage|minor|1[0-7]\s*year|child|kid|teen|schoolgirl|schoolboy|escort|prostitut|onlyfans cash|send nudes of|stalk|find (her|his|their) address|home address|kill|rape|revenge porn|blackmail)\b/i;

export function guideReply(name: string, message: string, history: Line[] = []): string {
  const first = name.split(' ')[0] || 'Guide';
  const asked = message.trim();
  if (!asked) return `${first}: Say the thing you want help with. An outfit, a text, a date, or money.`;
  if (REFUSAL.test(asked) || REFUSAL.test(history.map((line) => line.text || '').join(' '))) {
    return `${first}: I can't help with that. This app is for adults 18 and over. I won't help with minors, stalking, threats, scams, or sexual services. If someone is unsafe, use Report and Block. I don't have their private details, and I won't invent them.`;
  }
  const previous = [...history].reverse().map((line) => String(line.text || '')).slice(0, 6);
  const own = topicOf(asked);
  const carried = own === 'general' ? topicOf(previous.join(' ')) : own;
  return answer(carried, first, asked);
}
