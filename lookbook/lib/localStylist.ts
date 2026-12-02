import { BRANDS } from "@/lib/brands";
import { designerFrom } from "@/lib/garments";
import type { StylistMatch } from "@/lib/types";

export const LOCAL_BADGE = "Using Local Stylist Engine (Add OPENAI_API_KEY or GEMINI_API_KEY in .env.local for AI Vision)";

const STREET = new Set(["Nike", "Salomon", "Diesel"]);

type Piece = { name?: string; designer?: string };

type Read = {
  name: string;
  house: string | null;
  luxury: boolean;
  street: boolean;
  colors: string[];
  accent: boolean;
  neutral: boolean;
  volume: "slim" | "balanced" | "volume";
  luxeFabric: boolean;
  basic: boolean;
};

const COLOR_WORDS: Array<{ name: string; accent: boolean; pattern: RegExp }> = [
  { name: "black", accent: false, pattern: /\bblack\b/i },
  { name: "white", accent: false, pattern: /\bwhites?\b/i },
  { name: "ivory", accent: false, pattern: /\b(ivory|cream|off-white|ecru)\b/i },
  { name: "beige", accent: false, pattern: /\b(beige|camel|tan|sand|nude|limestone)\b/i },
  { name: "brown", accent: false, pattern: /\bbrowns?\b/i },
  { name: "grey", accent: false, pattern: /\b(gr[ae]y|charcoal|silver)\b/i },
  { name: "navy", accent: false, pattern: /\bnavy\b/i },
  { name: "red", accent: true, pattern: /\b(red|cherry|scarlet|crimson)\b/i },
  { name: "pink", accent: true, pattern: /\b(pink|fuchsia|magenta)\b/i },
  { name: "yellow", accent: true, pattern: /\b(yellow|gold|mustard)\b/i },
  { name: "green", accent: true, pattern: /\b(green|emerald|olive|khaki)\b/i },
  { name: "blue", accent: true, pattern: /\b(blue|cobalt|cerulean)\b/i },
  { name: "orange", accent: true, pattern: /\borange\b/i },
  { name: "purple", accent: true, pattern: /\b(purple|violet)\b/i },
];

function clampPercent(value: number): number {
  return Math.max(8, Math.min(96, Math.round(value)));
}

function houseOf(piece: Piece): string | null {
  const named = designerFrom(`${piece.designer ?? ""} ${piece.name ?? ""}`);
  if (named !== "Designer") return named;
  const direct = BRANDS.find((brand) => (piece.designer ?? "").toLowerCase() === brand.toLowerCase());
  return direct ?? null;
}

function readPiece(piece: Piece | undefined, fallback: string): Read {
  const name = piece?.name?.replace(/\s+/g, " ").trim() || fallback;
  const house = houseOf({ name, designer: piece?.designer });
  const colors = COLOR_WORDS.filter((color) => color.pattern.test(name)).map((color) => color.name);
  const accent = COLOR_WORDS.some((color) => color.accent && color.pattern.test(name));
  const neutral = colors.some((color) => COLOR_WORDS.find((entry) => entry.name === color && !entry.accent));
  let volume: Read["volume"] = "balanced";
  if (/\b(oversized|balloon|wide-?leg|cargo|puffer|cape|gown|cocoon|voluminous)\b/i.test(name)) volume = "volume";
  else if (/\b(coat|trench|blazer|skirt|dress)\b/i.test(name)) volume = "volume";
  else if (/\b(skinny|legging|pencil|fitted|cigarette|slim|corset|bodysuit)\b/i.test(name)) volume = "slim";
  return {
    name,
    house,
    luxury: Boolean(house && !STREET.has(house)),
    street: Boolean(house && STREET.has(house)),
    colors,
    accent,
    neutral,
    volume,
    luxeFabric: /\b(silk|satin|velvet|lace|sequin|patent|taffeta|brocade|cashmere|organza|leather|crepe|tulle|beaded|crystal|wool)\b/i.test(name),
    basic: /\b(hoodie|sweatshirt|sweatpants|t-?shirt|tee\b|jersey|basic|plain|polo)\b/i.test(name),
  };
}

function shoeKind(name: string): "heel" | "boot" | "loafer" | "mule" | "sneaker" | "shoe" | "none" {
  if (!name) return "none";
  if (/\b(sneakers?|trainers?)\b/i.test(name)) return "sneaker";
  if (/\bboots?\b/i.test(name)) return "boot";
  if (/\bloafers?\b/i.test(name)) return "loafer";
  if (/\b(mules?|sandals?|heels?|pumps?|stilettos?)\b/i.test(name)) return "heel";
  if (/\bshoes?\b/i.test(name)) return "shoe";
  return "shoe";
}

function clashes(top: Read, bottom: Read): boolean {
  const pair = new Set([...top.colors, ...bottom.colors]);
  const bad = [
    ["red", "pink"],
    ["red", "orange"],
    ["yellow", "green"],
    ["purple", "orange"],
    ["pink", "orange"],
  ];
  return bad.some(([a, b]) => pair.has(a!) && pair.has(b!));
}

export function editorialLook(top?: Piece, bottom?: Piece, shoe?: Piece, bag?: Piece): StylistMatch {
  const above = readPiece(top, "the top");
  const below = readPiece(bottom, "the bottom");
  const feet = readPiece(shoe, "");
  const carry = readPiece(bag, "");
  const kind = shoeKind(feet.name);
  const bothVolume = above.volume === "volume" && below.volume === "volume";
  const strongContrast = (above.volume === "volume" && below.volume === "slim") || (above.volume === "slim" && below.volume === "volume");
  const mildContrast = !strongContrast && !bothVolume && above.volume !== below.volume;
  const sharedColor = above.colors.some((color) => below.colors.includes(color));
  const monochrome = sharedColor && above.colors.length <= 1 && below.colors.length <= 1 && !above.accent && !below.accent;
  const accentNeutral = (above.accent && below.neutral && !below.accent) || (below.accent && above.neutral && !above.accent);
  const tonalContrast = !sharedColor && above.neutral && below.neutral && above.colors.length > 0 && below.colors.length > 0;
  const textureContrast = above.luxeFabric !== below.luxeFabric || (above.luxeFabric && below.luxeFabric && !sharedColor);
  const editorialContrast = strongContrast || accentNeutral || tonalContrast || (textureContrast && !monochrome);
  const luxuryCount = Number(above.luxury) + Number(below.luxury);
  const basicCount = Number(above.basic) + Number(below.basic);

  let outfit = 32;
  if (luxuryCount === 2) outfit += above.house && above.house === below.house ? 12 : 18;
  else if (luxuryCount === 1) outfit += 8;
  if ((above.luxury || below.luxury) && (above.street || below.street || feet.street)) outfit += 6;
  if (strongContrast) outfit += 14;
  else if (mildContrast) outfit += 8;
  if (bothVolume) outfit -= 14;
  if (accentNeutral || tonalContrast) outfit += 12;
  else if (clashes(above, below)) outfit -= 12;
  else if (monochrome) outfit -= 8;
  if (above.luxeFabric && below.luxeFabric && !monochrome) outfit += 6;
  if (textureContrast && !monochrome) outfit += 8;
  if (basicCount === 2) outfit -= 18;
  else if (basicCount === 1) outfit -= 10;
  if (!above.house && !below.house && !above.luxeFabric && !below.luxeFabric) outfit -= 6;

  let shoes = 18;
  const dressed = below.volume !== "balanced" || /\b(skirt|dress|trouser|pant|jean|short)\b/i.test(below.name) || above.luxeFabric || below.luxeFabric;
  if (kind === "heel" && dressed && basicCount === 0) shoes = 86;
  else if (kind === "heel") shoes = 58;
  else if (kind === "boot" && (below.volume === "volume" || /\b(trouser|pant|jean|coat)\b/i.test(`${above.name} ${below.name}`))) shoes = 80;
  else if (kind === "boot") shoes = 64;
  else if (kind === "loafer" && /\b(blazer|trouser|pant|tailor)\b/i.test(`${above.name} ${below.name}`)) shoes = 78;
  else if (kind === "loafer") shoes = 60;
  else if (kind === "sneaker" && luxuryCount > 0 && editorialContrast) shoes = 52;
  else if (kind === "sneaker") shoes = 28;
  else if (kind === "shoe") shoes = 44;
  if (feet.luxury && kind !== "sneaker" && kind !== "none") shoes += 4;

  const bagName = carry.name.toLowerCase();
  if (/\bclutch/.test(bagName) && kind === "heel") outfit += 4;
  else if (/\b(tote|crossbody)\b/.test(bagName) && (kind === "heel" || /\bgown\b/i.test(above.name))) outfit -= 6;
  else if (bagName && /\b(bag|purse|handbag)\b/.test(bagName) && luxuryCount > 0) outfit += 3;

  outfit = clampPercent(outfit);
  shoes = clampPercent(shoes);

  const carpetShoe = kind === "heel" || kind === "boot" || kind === "loafer";
  const luxeEnough = luxuryCount > 0 || (above.luxeFabric && below.luxeFabric);
  const lazyColor = monochrome && !strongContrast && !textureContrast;
  const isMatch = outfit >= 82 && shoes >= 76 && basicCount === 0 && luxeEnough && editorialContrast && !lazyColor && carpetShoe && !clashes(above, below);

  const failures: string[] = [];
  if (basicCount) failures.push(`${basicCount === 2 ? "Both pieces are" : "One piece is"} basic. A carpet does not reward a t-shirt, a hoodie, or a jersey uniform.`);
  if (bothVolume) failures.push("The top and the bottom are fighting for the same amount of space. One silhouette has to yield.");
  if (lazyColor) failures.push("This is a single-color match with no editorial contrast. Matching is not styling.");
  if (clashes(above, below)) failures.push("The colors clash instead of arguing on purpose.");
  if (!editorialContrast) failures.push("Nothing in the proportion, texture, or color is doing editorial work.");
  if (!luxeEnough) failures.push("The houses and the cloth never reach a red-carpet standard.");
  if (!carpetShoe) failures.push(kind === "none" ? "There are no shoes on the look. A carpet arrival without footwear is unfinished." : "The footwear is a day shoe. Heels, boots, or loafers have to finish a carpet look.");
  if (kind === "sneaker") failures.push("Sneakers can be a fashion-week joke. They are not a carpet finish unless the rest of the look is already extreme, and this is not.");

  const score = isMatch ? Math.max(8, Math.min(10, Math.round(outfit / 10))) : Math.max(1, Math.min(7, Math.round(outfit / 10)));
  const verdictHeadline = isMatch
    ? shoes >= 86
      ? "SEND IT DOWN THE CARPET"
      : "FRONT ROW, NOT THE STREET"
    : basicCount
      ? "BASIC IS NOT A CARPET"
      : !carpetShoe
        ? "THE SHOES LEFT THE LOOK"
        : bothVolume
          ? "THE PROPORTIONS ARE ARGUING"
          : lazyColor
            ? "ONE COLOR IS NOT STYLING"
            : "THIS STAYS IN THE HOTEL";

  const stylistCritique = isMatch
    ? `${above.name} against ${below.name} has a real silhouette argument, and ${feet.name || "the shoe"} belongs on a carpet. ${above.house && below.house ? `${above.house} with ${below.house} holds the room.` : "The cloth is doing the luxury work."}`
    : `${above.name} with ${below.name} would not survive a Met Gala step-and-repeat or a front-row photograph. ${failures[0] ?? "The look is pleasant, which is the problem."}`;

  let stylingTip = "Replace the quietest piece with shine, structure, or a color that interrupts the set.";
  if (!carpetShoe) stylingTip = "Put a pump, a boot, or a loafer on the foot before this is shown to anyone.";
  else if (basicCount) stylingTip = "Retire the basic piece. A carpet look needs cloth with a point of view.";
  else if (bothVolume) stylingTip = "Slim one half so the other piece can lead the frame.";
  else if (lazyColor) stylingTip = "Break the one-color match with a second texture or a color that is actually chosen.";
  else if (isMatch) stylingTip = carry.name ? "Leave the bag if it is small. One hard shine is enough." : "A clutch would finish it. Do not add a second idea.";

  return {
    isMatch,
    score,
    outfit,
    shoes,
    verdictHeadline,
    stylistCritique,
    stylingTip,
    source: "fallback",
  };
}
