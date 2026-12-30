export type SceneHelpMode = 'study' | 'gym' | 'campus' | 'errands';

const PROMPTS: Record<SceneHelpMode, string[]> = {
  study: [
    'Ask their opinion on the coffee or tea here.',
    'Ask which page or chapter they are on, then offer one useful tip.',
    'Offer to quiz them on three flashcards.',
    'Ask if they want a second opinion on their notes.',
    'Ask what they are studying and share one thing you found hard too.',
    'Offer to watch their bag for two minutes if they need a refill.',
    'Ask which seat is quieter, then thank them for the help.',
    'Ask if this cafe playlist helps them focus.',
    'Offer to explain one idea in plain words if they want.',
    'Ask what snack here is actually good.',
    'Ask if they want a 10-minute study sprint together.',
    'Ask their opinion on the lighting or the table you picked.',
    'Offer a spare pen or charger if they look stuck.',
    'Ask what deadline they are racing and wish them luck.',
    'Ask if they know a better cafe nearby for deep work.',
    'Offer to read one paragraph and tell them if it makes sense.',
    'Ask which subject they would teach a beginner first.',
    'Ask if they want company for a short walk after this session.',
  ],
  gym: [
    'Ask if they want a spot on the next set.',
    'Ask their opinion on your squat or push-up form.',
    'Offer to count their reps for one set.',
    'Ask which machine is free and worth using.',
    'Ask if they want to swap a beginner-friendly alternative.',
    'Offer to hold the bag while they refill water.',
    'Ask how long they rest between sets.',
    'Ask their opinion on the playlist in here.',
    'Offer a simple warm-up they can copy.',
    'Ask if they want a 5-minute stretch together after.',
    'Ask which smoothie or shake they would pick.',
    'Ask if the rack is free after they finish.',
    'Offer to film one set so they can check form.',
    'Ask what they train today and share your plan.',
    'Ask if they know a quieter corner for stretching.',
    'Offer to wipe the bench after you both use it.',
    'Ask their opinion on shoes or grip for this floor.',
    'Ask if they want a walking cooldown around the gym.',
  ],
  campus: [
    'Ask their opinion on the best quiet study spot on campus.',
    'Ask if they know where the next lecture hall is.',
    'Offer directions if they look new here.',
    'Ask which cafe on campus is actually good.',
    'Ask if they want a second opinion on a club or society.',
    'Offer to share notes from a class you both know.',
    'Ask what event is worth going to this week.',
    'Ask if they want company walking to the library.',
    'Ask their opinion on the campus food today.',
    'Offer help finding a printer or charger spot.',
    'Ask which professor or class they would recommend.',
    'Ask if they want a 10-minute coffee between classes.',
    'Ask their opinion on a poster or notice nearby.',
    'Offer to hold a door or carry one bag up the stairs.',
    'Ask what they are studying and share one campus tip.',
    'Ask if they know a free event tonight.',
    'Ask their opinion on the best place to sit outside.',
    'Offer to quiz them before a seminar if they want.',
  ],
  errands: [
    'Ask their opinion on this jacket, shoe, or color.',
    'Ask if this size looks right.',
    'Offer a second opinion on two similar items.',
    'Ask if they know a better stall or shop nearby.',
    'Ask what they would pick for a first-date outfit under a budget.',
    'Offer to hold a basket while they try something on.',
    'Ask if this fabric feels cheap or good.',
    'Ask their opinion on a gift for a friend.',
    'Ask which fruit or snack here is worth buying.',
    'Offer help reaching something on a high shelf.',
    'Ask if they would wear this to a casual night out.',
    'Ask their opinion on the price, honestly.',
    'Ask if they know a quieter checkout.',
    'Offer to take a photo of them in the fitting-room mirror area if they ask.',
    'Ask what they came to find and share what you are looking for.',
    'Ask if this bag is practical or just cute.',
    'Ask their opinion on a simple accessory.',
    'Ask if they want to compare notes on a thrift find.',
  ],
};

export function nextSceneHelpPrompt(mode: SceneHelpMode): string {
  const list = PROMPTS[mode];
  const key = `sceneHelp:${mode}`;
  const last = Number(sessionStorage.getItem(key) || '-1');
  let index = Math.floor(Math.random() * list.length);
  if (list.length > 1 && index === last) index = (index + 1) % list.length;
  sessionStorage.setItem(key, String(index));
  return list[index];
}
