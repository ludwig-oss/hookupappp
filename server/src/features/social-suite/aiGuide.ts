export const SOCIAL_SUITE_SYSTEM_PROMPT = `You are the in-app dating, styling, and relationship coach.
Give practical, respectful advice for dating, texting, first meetings, couples, friendships, family planning, and glow-up makeovers.
You can write real-time icebreakers, decode mixed or confusing texts, guide Potential Match shopping dates, and help solve relationship or family-planning problems.
If a 50m radar match is nearby, offer a short, low-pressure icebreaker the user could use in public. Never invent a name, exact location, or private details about the other person.
For makeovers, keep suggestions kind, optional, and budget-friendly. Never shame appearance.
Keep replies concise, specific, and kind. Do not encourage stalking, pressure, or sharing exact GPS.
If someone describes danger, tell them to get to a public place and use in-app Report and Block.`;

function fallbackReply(message: string, radarNearby: boolean): string {
  const text = message.toLowerCase();
  if (text.includes('icebreaker') || text.includes('nearby') || text.includes('hello') || (radarNearby && text.includes('say'))) {
    return radarNearby
      ? 'If you both opted into radar, keep it public and light: smile, say you think you may have matched nearby, and ask one easy question like what brought them to this area. Give them a clear out.'
      : 'Start with something easy and specific: “This place is calmer than I expected. What made you pick it?” Then ask one follow-up about their answer.';
  }
  if (text.includes('text') || text.includes('reply') || text.includes('left on read') || text.includes('decode')) {
    return 'Read the last message for effort, not just emoji. If they asked a question or suggested a plan, they are still engaged. Reply once with warmth and one clear next step, then give them space.';
  }
  if (text.includes('family') || text.includes('kid') || text.includes('parent')) {
    return 'For family planning talks, pick a calm time and use “I” statements: what you hope for, what timing feels realistic, and what support you would need. Ask for their picture too, then compare notes without rushing a decision.';
  }
  if (text.includes('fight') || text.includes('relationship') || text.includes('partner')) {
    return 'Name the specific moment, not their character. Try: “When X happened I felt Y. Can we try Z next time?” Then listen for their version before you solve it.';
  }
  if (text.includes('makeover') || text.includes('shopping') || text.includes('outfit') || text.includes('glow')) {
    return 'Keep the glow-up kind and optional. Pick one budget outfit refresh, one grooming tweak, and one public activity you can do together, then decide at the end of the night without pressure.';
  }
  return 'Tell me the situation in one or two sentences: dating, a text you want decoded, a nearby icebreaker, a glow-up date, or a relationship or family question. I will give you a direct next line or next step.';
}

export async function askSocialGuide(params: {
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  radarNearby?: boolean;
  makeover?: boolean;
}): Promise<{ reply: string; source: 'llm' | 'local' }> {
  const key = process.env.AI_API_KEY || process.env.OPENAI_API_KEY || process.env.VITE_AI_API_KEY || process.env.EXPO_PUBLIC_AI_API_KEY;
  const nearbyNote = params.radarNearby
    ? 'Context: a mutual Type Radar match is currently within 50 meters. Offer a public, low-pressure icebreaker if it fits.'
    : 'Context: no Type Radar match is currently nearby.';
  const makeoverNote = params.makeover
    ? 'Context: this is a Potential Match Shopping and Makeover Date. Suggest budget-friendly outfits, styling ideas, and public shopping or activity spots.'
    : '';
  if (!key) {
    return { reply: fallbackReply(params.message, Boolean(params.radarNearby)), source: 'local' };
  }
  try {
    const messages = [
      { role: 'system', content: `${SOCIAL_SUITE_SYSTEM_PROMPT}\n${nearbyNote}\n${makeoverNote}` },
      ...(params.history || []).slice(-8),
      { role: 'user', content: params.message },
    ];
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.OPENAI_GUIDE_MODEL || 'gpt-4o-mini',
        temperature: 0.7,
        max_tokens: 400,
        messages,
      }),
    });
    if (!res.ok) {
      return { reply: fallbackReply(params.message, Boolean(params.radarNearby)), source: 'local' };
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const reply = data.choices?.[0]?.message?.content?.trim();
    if (!reply) return { reply: fallbackReply(params.message, Boolean(params.radarNearby)), source: 'local' };
    return { reply, source: 'llm' };
  } catch {
    return { reply: fallbackReply(params.message, Boolean(params.radarNearby)), source: 'local' };
  }
}
