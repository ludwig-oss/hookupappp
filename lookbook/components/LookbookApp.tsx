"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AddGarmentModal } from "@/components/AddGarmentModal";
import { CarouselRow } from "@/components/CarouselRow";
import { Header, type NavLink } from "@/components/Header";
import { SpecklePanel } from "@/components/SpecklePanel";
import { TryOnStage, type Placement } from "@/components/TryOnStage";
import { primeStylistAudio, VerdictModal } from "@/components/VerdictModal";
import { RunwayCanvas } from "@/components/RunwayCanvas";
import { itemsForNav } from "@/lib/catalog";
import { classifyPiece, imageLinks, isShoeTitle, makeGarment } from "@/lib/garments";
import { boardRssUrl } from "@/lib/pinterest";
import { SHUFFLE_LABEL } from "@/lib/brands";
import { mixCandidates, type Mix } from "@/lib/mixLook";
import { editorialLook } from "@/lib/localStylist";
import { scoreLook } from "@/lib/stylist";
import type { Category, Garment, SavedLook, StylistMatch, StylistResult } from "@/lib/types";

const CLOSET_KEY = "lookbook-account-closet";
const CARPET_KEY = "lookbook-red-carpet-looks";

type CarpetLook = {
  id: string;
  topName: string;
  bottomName: string;
  shoeName: string;
  topSrc?: string;
  bottomSrc?: string;
  shoeSrc?: string;
  score: number;
  headline: string;
  critique: string;
  isMatch: boolean;
};

const PLACEMENT: Record<Category, Garment["tryOn"]> = {
  top: { top: "16%", left: "22%", width: "56%" },
  bottom: { top: "34%", left: "28%", width: "44%" },
  shoes: { top: "80%", left: "28%", width: "44%" },
  bag: { top: "40%", left: "64%", width: "24%" },
  accessory: { top: "16%", left: "58%", width: "22%" },
};

type View = "mix" | "tryon" | "closet";

export default function LookbookApp() {
  const [items, setItems] = useState<Garment[]>([]);
  const [nav, setNav] = useState<NavLink>("SPOTLIGHT");
  const [feedIds, setFeedIds] = useState<string[] | null>(null);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [view, setView] = useState<View>("mix");
  const [topId, setTopId] = useState("");
  const [bottomId, setBottomId] = useState("");
  const [shoeId, setShoeId] = useState("");
  const [bagId, setBagId] = useState("");
  const [headId, setHeadId] = useState("");
  const [brand, setBrand] = useState(SHUFFLE_LABEL);
  const [persona, setPersona] = useState("");
  const [taken, setTaken] = useState<Set<string>>(new Set());
  const takenRef = useRef(taken);
  takenRef.current = taken;
  const [stylistNote, setStylistNote] = useState<string | null>(null);
  const [salt, setSalt] = useState(0);
  const [styling, setStyling] = useState(false);
  const [adding, setAdding] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [judging, setJudging] = useState(false);
  const [verdict, setVerdict] = useState<StylistMatch | null>(null);
  const [localBadge, setLocalBadge] = useState("");
  const [cutout, setCutout] = useState(true);
  const [pullPage, setPullPage] = useState(0);
  const [carpetNote, setCarpetNote] = useState("");
  const [saved, setSaved] = useState<SavedLook[]>([]);
  const [closetReady, setClosetReady] = useState(false);
  const [modelSrc, setModelSrc] = useState<string | null>(null);
  const [placements, setPlacements] = useState<Record<string, Placement>>({});
  const spinRef = useRef<number | null>(null);
  const skipNavFetch = useRef(false);
  const lookRef = useRef("");

  useEffect(() => {
    return () => {
      if (spinRef.current) window.clearTimeout(spinRef.current);
    };
  }, []);

  useEffect(() => {
    const raw = window.localStorage.getItem(CLOSET_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as SavedLook[];
        if (Array.isArray(parsed)) setSaved(parsed);
      } catch {
        setSaved([]);
      }
    }
    setClosetReady(true);
  }, []);

  useEffect(() => {
    if (closetReady) window.localStorage.setItem(CLOSET_KEY, JSON.stringify(saved));
  }, [saved, closetReady]);

  useEffect(() => {
    let id = window.localStorage.getItem("lookbook-persona");
    if (!id) {
      id = crypto.randomUUID();
      window.localStorage.setItem("lookbook-persona", id);
    }
    setPersona(id);
  }, []);

  useEffect(() => {
    if (!persona) return;
    fetch(`/api/looks?persona=${encodeURIComponent(persona)}`)
      .then((response) => response.json())
      .then((data: { taken?: string[] }) => {
        if (data.taken) setTaken(new Set(data.taken));
      })
      .catch(() => undefined);
  }, [persona]);

  useEffect(() => {
    let cancel = false;
    if (!persona) return;
    if (skipNavFetch.current) {
      skipNavFetch.current = false;
      setLoadingFeed(false);
      return;
    }
    setLoadingFeed(true);
    const loadPage = async (page: number) => {
      const response = await fetch(`/api/clothes?nav=${encodeURIComponent(nav)}&brand=${encodeURIComponent(brand)}&persona=${encodeURIComponent(persona)}&page=${page}`);
      return (await response.json()) as { items?: Garment[] };
    };
    const absorb = (incoming: Garment[]) => {
      setItems((current) => mergeItems(current, incoming));
      setFeedIds((current) => [...new Set([...(current ?? []), ...incoming.map((item) => item.id)])]);
    };
    void loadPage(0)
      .then(async (data) => {
        if (cancel || !data.items?.length) return;
        const incoming = data.items;
        setItems((current) => mergeItems(current, incoming));
        setFeedIds(incoming.map((item) => item.id));
        const mix = await claimAvailable(incoming, persona);
        if (cancel) return;
        if (mix) {
          setTopId(mix.top.id);
          setBottomId(mix.bottom.id);
          if (mix.shoe) setShoeId(mix.shoe.id);
          if (mix.bag) setBagId(mix.bag.id);
          if (mix.head) setHeadId(mix.head.id);
          return;
        }
        const firstTop = incoming.find((item) => item.category === "top");
        const firstBottom = incoming.find((item) => item.category === "bottom");
        const firstShoe = incoming.find((item) => item.category === "shoes");
        const firstBag = incoming.find((item) => item.category === "bag");
        const firstHead = incoming.find((item) => item.category === "accessory");
        if (firstTop) setTopId((current) => (incoming.some((item) => item.id === current) ? current : firstTop.id));
        if (firstBottom) setBottomId((current) => (incoming.some((item) => item.id === current) ? current : firstBottom.id));
        if (firstShoe) setShoeId((current) => (incoming.some((item) => item.id === current) ? current : firstShoe.id));
        if (firstBag) setBagId((current) => (incoming.some((item) => item.id === current) ? current : firstBag.id));
        if (firstHead) setHeadId((current) => (incoming.some((item) => item.id === current) ? current : firstHead.id));
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancel) setLoadingFeed(false);
        if (cancel) return;
        void (async () => {
          for (const page of [1, 2, 3]) {
            if (cancel) return;
            const more = await loadPage(page).catch(() => null);
            if (cancel || !more?.items?.length) continue;
            absorb(more.items);
          }
        })();
      });
    return () => {
      cancel = true;
    };
  }, [nav, brand, persona]);

  useEffect(() => {
    fetch("/api/stylist-match")
      .then((response) => response.json())
      .then((data: { badge?: string }) => {
        if (data.badge) setLocalBadge(data.badge);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    lookRef.current = `${topId}|${bottomId}|${shoeId}|${bagId}|${headId}`;
    setVerdict(null);
  }, [topId, bottomId, shoeId, bagId, headId]);

  const feed = useMemo(() => {
    const ids = new Set(feedIds ?? itemsForNav(nav, items).map((item) => item.id));
    return items.filter((item) => ids.has(item.id));
  }, [feedIds, items, nav]);

  const top = items.find((item) => item.id === topId);
  const bottomCandidate = items.find((item) => item.id === bottomId);
  const bottom = bottomCandidate && bottomCandidate.category === "bottom" && !isShoeTitle(bottomCandidate.name) ? bottomCandidate : undefined;
  const shoe = items.find((item) => item.id === shoeId);
  const bag = items.find((item) => item.id === bagId);
  const head = items.find((item) => item.id === headId);
  const tops = pin(feed.filter((item) => item.category === "top"), top);
  const bottoms = pin(
    feed.filter((item) => item.category === "bottom" && !isShoeTitle(item.name)),
    bottom && !isShoeTitle(bottom.name) ? bottom : undefined,
  );
  const shoes = pin(feed.filter((item) => item.category === "shoes"), shoe);
  const bags = pin(feed.filter((item) => item.category === "bag"), bag);
  const heads = pin(feed.filter((item) => item.category === "accessory"), head);
  const shoeTab = nav === "SHOES";
  const bagTab = nav === "BAGS";
  const headTab = nav === "ACCESSORIES";
  const clothingNav = nav === "SPOTLIGHT" || nav === "NEW" || nav === "CLOTHING" || nav === "DESIGNERS" || nav === "OCCASIONS" || nav === "SALE";

  const score = scoreLook(top, bottom, shoe);
  const editorial = useMemo(
    () =>
      editorialLook(
        top ? { name: top.name, designer: top.designer } : undefined,
        bottom ? { name: bottom.name, designer: bottom.designer } : undefined,
        shoe ? { name: shoe.name, designer: shoe.designer } : undefined,
        bag ? { name: bag.name, designer: bag.designer } : undefined,
      ),
    [top, bottom, shoe, bag],
  );
  const outfitPct = verdict?.outfit ?? (top && bottom ? editorial.outfit : 0);
  const shoesPct = verdict?.shoes ?? (top && bottom ? editorial.shoes : 0);
  const engineBadge = verdict?.source && verdict.source !== "fallback" ? "" : verdict?.badge || localBadge;
  const setNote = top?.setId && top.setId === bottom?.setId ? `${top.name} and ${bottom.name} belong together.` : null;
  const matched = view === "mix" && Boolean(setNote);
  const note = stylistNote || setNote;
  const best = [...saved].sort((a, b) => b.outfit - a.outfit)[0];

  const chooseTop = (id: string) => {
    setTopId(id);
    setStylistNote(null);
  };
  const chooseBottom = (id: string) => {
    setBottomId(id);
    setStylistNote(null);
  };

  const skipBroken = (id: string, list: Garment[], select: (next: string) => void) => {
    const index = list.findIndex((item) => item.id === id);
    const next = list[(index + 1) % list.length];
    if (next && next.id !== id) select(next.id);
  };
  const missedRef = useRef(new Set<string>());
  const replaceMiss = (id: string) => {
    if (!id || missedRef.current.has(id)) return;
    missedRef.current.add(id);
    const lists = [tops, bottoms, shoes, bags, heads];
    const list = lists.find((group) => group.some((item) => item.id === id));
    const next = list?.find((item) => !missedRef.current.has(item.id));
    if (!next) return;
    if (next.category === "top") setTopId(next.id);
    if (next.category === "bottom") setBottomId(next.id);
    if (next.category === "shoes") setShoeId(next.id);
    if (next.category === "bag") setBagId(next.id);
    if (next.category === "accessory") setHeadId(next.id);
  };

  const wearMix = (mix: Mix) => {
    setTopId(mix.top.id);
    setBottomId(mix.bottom.id);
    if (mix.shoe) setShoeId(mix.shoe.id);
    if (mix.bag) setBagId(mix.bag.id);
    if (mix.head) setHeadId(mix.head.id);
    setStylistNote(null);
    setView("mix");
  };

  const claimAvailable = async (pool: Garment[], personaId: string): Promise<Mix | null> => {
    const options = mixCandidates(pool, takenRef.current, personaId);
    for (const mix of options.slice(0, 12)) {
      const response = await fetch("/api/looks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ persona: personaId, key: mix.key }),
      });
      if (!response.ok) continue;
      takenRef.current = new Set(takenRef.current).add(mix.key);
      setTaken(new Set(takenRef.current));
      return mix;
    }
    return null;
  };

  const shuffle = () => {
    const pool = [...(tops.length ? tops : items.filter((item) => item.category === "top")), ...(bottoms.length ? bottoms : items.filter((item) => item.category === "bottom")), ...shoes, ...bags, ...heads];
    if (!persona || pool.length < 2) return;
    void claimAvailable(pool, persona).then((mix) => {
      if (!mix) {
        setCarpetNote("Every mix here is already styled for someone. Pull a new edit.");
        return;
      }
      wearMix(mix);
    });
  };

  const styleMe = async () => {
    setStyling(true);
    try {
      const response = await fetch("/api/stylist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, salt }),
      });
      const data = (await response.json()) as StylistResult;
      if (data.topId) setTopId(data.topId);
      if (data.bottomId) setBottomId(data.bottomId);
      setStylistNote(data.note || null);
      setSalt((value) => value + 1);
      setNav("SPOTLIGHT");
      setView("mix");
    } catch {
      setStylistNote("The stylist is offline. Shuffle is still on the table.");
    } finally {
      setStyling(false);
    }
  };

  const saveLook = () => {
    if (!top || !bottom) return;
    const look: SavedLook = {
      id: `${top.id}:${bottom.id}:${shoe?.id ?? "none"}`,
      topId: top.id,
      bottomId: bottom.id,
      shoeId: shoe?.id,
      outfit: outfitPct,
      shoes: shoesPct,
      note: verdict?.stylistCritique || score.note,
    };
    setSaved((current) => [look, ...current.filter((item) => item.id !== look.id)].slice(0, 12));
    setView("closet");
  };

  const wearSaved = (look: SavedLook) => {
    setTopId(look.topId);
    setBottomId(look.bottomId);
    setShoeId(look.shoeId ?? "");
    setStylistNote(look.note);
    setView("mix");
    setNav("SPOTLIGHT");
  };

  const addGarment = (draft: { name: string; src: string; category: Category }) => {
    const garment: Garment = {
      id: `custom-${Date.now()}`,
      name: draft.name,
      category: draft.category,
      src: draft.src,
      designer: "Added",
      colors: ["black"],
      volume: "balanced",
      tryOn: PLACEMENT[draft.category],
    };
    setItems((current) => [...current, garment]);
    setFeedIds((current) => [...(current ?? []), garment.id]);
    if (garment.category === "top") setTopId(garment.id);
    if (garment.category === "bottom") setBottomId(garment.id);
    if (garment.category === "shoes") setShoeId(garment.id);
    if (garment.category === "bag") setBagId(garment.id);
    setNav(navForCategory(garment.category));
    setStylistNote(null);
    setAdding(false);
  };

  const applyFeed = (incoming: Garment[]) => {
    if (!incoming.length) return;
    setItems((current) => mergeItems(current, incoming));
    setFeedIds(incoming.map((item) => item.id));
    const firstTop = incoming.find((item) => item.category === "top");
    const firstBottom = incoming.find((item) => item.category === "bottom");
    const firstShoe = incoming.find((item) => item.category === "shoes");
    const firstBag = incoming.find((item) => item.category === "bag");
    if (firstTop) setTopId(firstTop.id);
    if (firstBottom) setBottomId(firstBottom.id);
    if (firstShoe) setShoeId(firstShoe.id);
    if (firstBag) setBagId(firstBag.id);
    const firstHead = incoming.find((item) => item.category === "accessory");
    if (firstHead) setHeadId(firstHead.id);
    setStylistNote(null);
    setView("mix");
    const nextNav = firstBag && !firstTop && !firstBottom && !firstShoe ? "BAGS" : firstShoe && !firstTop && !firstBottom ? "SHOES" : "CLOTHING";
    if (nextNav !== nav) skipNavFetch.current = true;
    setNav(nextNav);
  };

  const importFeed = async (raw: string) => {
    const text = raw.trim();
    if (!text) return "Paste a Pinterest board or image links.";
    const links = imageLinks(text);
    const board = links.find((link) => {
      try {
        boardRssUrl(link);
        return true;
      } catch {
        return false;
      }
    });
    if (board) {
      const response = await fetch(`/api/pinterest?url=${encodeURIComponent(board)}`);
      const data = (await response.json()) as { items?: Garment[]; tops?: Garment[]; bottoms?: Garment[]; shoes?: Garment[]; bags?: Garment[]; error?: string };
      if (!response.ok || !data.items?.length) return data.error || "That board did not import.";
      applyFeed(data.items);
      const shoeCount = data.shoes?.length ?? data.items.filter((item) => item.category === "shoes").length;
      const bagCount = data.bags?.length ?? data.items.filter((item) => item.category === "bag").length;
      return `${data.tops?.length ?? 0} tops, ${data.bottoms?.length ?? 0} bottoms, ${shoeCount} shoes, ${bagCount} bags.`;
    }
    const photos = links.filter((link) => !/pinterest\.com/i.test(link));
    if (photos.length) {
      const imported = photos.flatMap((src) => {
        const category = classifyPiece(src);
        if (!category || category === "accessory") return [];
        return [makeGarment({ src, name: "Imported photo", category, designer: "Web", prefix: "link" })];
      });
      if (!imported.length) return "Those links did not name a top, bottom, shoe, or bag.";
      applyFeed(imported);
      return countPieces(imported);
    }
    const response = await fetch(`/api/clothes?q=${encodeURIComponent(text)}`);
    const data = (await response.json()) as { items?: Garment[]; error?: string };
    if (data.items?.length) {
      applyFeed(data.items);
      return `${data.items.length} photos are in the edit.`;
    }
    return data.error || "Nothing came back. Paste image links or a public board.";
  };

  const addToFeed = (incoming: Garment[]) => {
    setItems((current) => mergeItems(current, incoming));
    setFeedIds((current) => [...new Set([...(current ?? items.map((item) => item.id)), ...incoming.map((item) => item.id)])]);
    const firstTop = incoming.find((item) => item.category === "top");
    const firstBottom = incoming.find((item) => item.category === "bottom");
    const firstShoe = incoming.find((item) => item.category === "shoes");
    const firstBag = incoming.find((item) => item.category === "bag");
    const firstHead = incoming.find((item) => item.category === "accessory");
    if (firstTop) setTopId(firstTop.id);
    if (firstBottom) setBottomId(firstBottom.id);
    if (firstShoe) setShoeId(firstShoe.id);
    if (firstBag) setBagId(firstBag.id);
    if (firstHead) setHeadId(firstHead.id);
    setView("mix");
    if (firstBag && !firstTop && !firstBottom && !firstShoe && nav !== "BAGS") {
      skipNavFetch.current = true;
      setNav("BAGS");
    }
    if (firstHead && !firstTop && !firstBottom && !firstShoe && !firstBag && nav !== "ACCESSORIES") {
      skipNavFetch.current = true;
      setNav("ACCESSORIES");
    }
  };

  const searchPieces = async (text: string) => {
    setLoadingFeed(true);
    try {
      const response = await fetch(`/api/clothes?q=${encodeURIComponent(text)}`);
      const data = (await response.json()) as { items?: Garment[]; error?: string };
      if (!data.items?.length) return data.error || "Nothing came back for that search.";
      addToFeed(data.items);
      return `Added ${countPieces(data.items)}`;
    } finally {
      setLoadingFeed(false);
    }
  };

  const pullLooks = async () => {
    const next = pullPage + 1;
    const response = await fetch(`/api/clothes?nav=${encodeURIComponent(nav)}&brand=${encodeURIComponent(brand)}&persona=${encodeURIComponent(persona)}&page=${next}`);
    const data = (await response.json()) as { items?: Garment[]; error?: string };
    if (!data.items?.length) return data.error || "No new clothes or shoes came back.";
    applyFeed(data.items);
    setPullPage(next);
    return countPieces(data.items);
  };

  const saveCarpet = () => {
    if (!top || !bottom) {
      setCarpetNote("Choose a top and a bottom first.");
      return;
    }
    const look: CarpetLook = {
      id: `${top.id}:${bottom.id}:${shoe?.id ?? "none"}:${Date.now()}`,
      topName: top.name,
      bottomName: bottom.name,
      shoeName: shoe?.name ?? "",
      topSrc: top.src,
      bottomSrc: bottom.src,
      shoeSrc: shoe?.src,
      score: verdict?.score ?? 0,
      headline: verdict?.verdictHeadline ?? "NOT YET JUDGED",
      critique: verdict?.stylistCritique ?? "Judge this look to attach a red-carpet note.",
      isMatch: verdict?.isMatch ?? false,
    };
    const raw = window.localStorage.getItem(CARPET_KEY);
    let current: CarpetLook[] = [];
    try {
      const parsed = raw ? (JSON.parse(raw) as CarpetLook[]) : [];
      current = Array.isArray(parsed) ? parsed : [];
    } catch {
      current = [];
    }
    const next = [look, ...current].slice(0, 24);
    window.localStorage.setItem(CARPET_KEY, JSON.stringify(next));
    setCarpetNote(`Saved. ${next.length} red-carpet looks on this browser.`);
  };

  const dressMe = () => {
    const poolTops = tops.length ? tops : items.filter((item) => item.category === "top");
    const poolBottoms = bottoms.length ? bottoms : items.filter((item) => item.category === "bottom");
    const poolShoes = shoes.length ? shoes : items.filter((item) => item.category === "shoes");
    if (!poolTops.length || !poolBottoms.length || !persona) return;
    if (spinRef.current) window.clearTimeout(spinRef.current);
    setView("mix");
    setSpinning(true);
    setVerdict(null);
    void claimAvailable([...poolTops, ...poolBottoms, ...poolShoes, ...bags, ...heads], persona).then((mix) => {
      const started = performance.now();
      const tick = () => {
        const nextTop = poolTops[Math.floor(Math.random() * poolTops.length)];
        const nextBottom = poolBottoms[Math.floor(Math.random() * poolBottoms.length)];
        const nextShoe = poolShoes.length ? poolShoes[Math.floor(Math.random() * poolShoes.length)] : undefined;
        if (nextTop) setTopId(nextTop.id);
        if (nextBottom) setBottomId(nextBottom.id);
        if (nextShoe) setShoeId(nextShoe.id);
        if (performance.now() - started < 1500) {
          spinRef.current = window.setTimeout(tick, 90);
        } else {
          spinRef.current = null;
          setSpinning(false);
          if (mix) wearMix(mix);
          else setCarpetNote("Every mix here is already styled for someone. Pull a new edit.");
        }
      };
      tick();
    });
  };

  const judgeLook = async () => {
    if (!top || !bottom) {
      setVerdict({
        isMatch: false,
        score: 1,
        verdictHeadline: "NOTHING TO JUDGE",
        stylistCritique: "A carpet look needs a top and a bottom. The rail is empty.",
        stylingTip: "Import a Pinterest board or web photos, then spin again.",
        outfit: 0,
        shoes: 0,
        source: "fallback",
      });
      return;
    }
    const requestKey = `${top.id}|${bottom.id}|${shoe?.id ?? ""}|${bag?.id ?? ""}`;
    setJudging(true);
    primeStylistAudio();
    try {
      const response = await fetch("/api/stylist-match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          top: { name: top.name, src: top.src, designer: top.designer },
          bottom: { name: bottom.name, src: bottom.src, designer: bottom.designer },
          shoe: shoe ? { name: shoe.name, src: shoe.src, designer: shoe.designer } : undefined,
          bag: bag ? { name: bag.name, src: bag.src, designer: bag.designer } : undefined,
        }),
      });
      const data = (await response.json()) as StylistMatch & { error?: string };
      if (lookRef.current !== requestKey) return;
      if (!response.ok) {
        setVerdict({
          isMatch: false,
          score: 1,
          verdictHeadline: "THE DESK WALKED",
          stylistCritique: data.error || "The stylist did not answer.",
          stylingTip: "Try the same pairing again.",
          outfit: outfitPct,
          shoes: shoesPct,
          source: "fallback",
        });
        return;
      }
      setVerdict(data);
    } catch {
      if (lookRef.current !== requestKey) return;
      setVerdict({
        isMatch: false,
        score: 1,
        verdictHeadline: "THE DESK WALKED",
        stylistCritique: "The stylist did not answer.",
        stylingTip: "Try the same pairing again.",
        outfit: outfitPct,
        shoes: shoesPct,
        source: "fallback",
      });
    } finally {
      setJudging(false);
    }
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-white text-black">
      <Header
        active={nav}
        onNavigate={(link) => {
          setNav(link);
          setView("mix");
        }}
        onAdd={() => setAdding(true)}
        onPull={pullLooks}
        pulling={loadingFeed}
        brand={brand}
        onBrand={setBrand}
        onSearch={searchPieces}
      />
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(56px,12vw)_minmax(0,1fr)_minmax(56px,12vw)]">
        <aside className="relative overflow-hidden">
          <SpecklePanel id="left-speckle" />
        </aside>
        <main className="relative flex min-h-0 min-w-0 flex-col bg-white">
          <div className="relative min-h-0 flex-1">
            {view === "mix" ? (
              <div className="grid h-full min-h-0 grid-cols-[minmax(0,1.15fr)_minmax(132px,0.85fr)]">
                <div className="flex min-h-0 flex-col justify-center gap-3 overflow-y-auto px-4 py-3">
                  {loadingFeed ? <p className="text-center font-medium">PULLING THE EDIT</p> : null}
                  {shoeTab || bagTab || headTab ? null : (
                    <>
                      <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(108px,0.72fr)] items-start gap-2">
                        <CarouselRow label="TOPS" items={tops} selectedId={topId} emptyLabel="NO TOPS YET" onSelect={chooseTop} onBroken={(id) => skipBroken(id, tops, chooseTop)} onAdd={() => void pullLooks()} spinning={spinning || judging || Boolean(verdict)} />
                        <CarouselRow label="HEAD" compact items={heads} selectedId={headId} emptyLabel="NO HEADWEAR YET" onSelect={setHeadId} onBroken={(id) => skipBroken(id, heads, setHeadId)} onAdd={() => void pullLooks()} spinning={spinning || judging || Boolean(verdict)} />
                      </div>
                      <CarouselRow label="BOTTOMS" items={bottoms} selectedId={bottomId} emptyLabel="NO BOTTOMS YET" onSelect={chooseBottom} onBroken={(id) => skipBroken(id, bottoms, chooseBottom)} onAdd={() => void pullLooks()} spinning={spinning || judging || Boolean(verdict)} />
                      <CarouselRow label="SHOES" items={shoes} selectedId={shoeId} emptyLabel="NO SHOES YET" onSelect={setShoeId} onBroken={(id) => skipBroken(id, shoes, setShoeId)} onAdd={() => void pullLooks()} spinning={spinning || judging || Boolean(verdict)} />
                    </>
                  )}
                  {shoeTab ? <CarouselRow label="SHOES" items={shoes} selectedId={shoeId} emptyLabel="NO SHOES YET" onSelect={setShoeId} onBroken={(id) => skipBroken(id, shoes, setShoeId)} onAdd={() => void pullLooks()} spinning={spinning || judging || Boolean(verdict)} /> : null}
                  {bagTab ? <CarouselRow label="BAGS" items={bags} selectedId={bagId} emptyLabel="NO BAGS YET" onSelect={setBagId} onBroken={(id) => skipBroken(id, bags, setBagId)} onAdd={() => void pullLooks()} spinning={spinning || judging || Boolean(verdict)} /> : null}
                  {headTab ? <CarouselRow label="HEADWEAR" items={heads} selectedId={headId} emptyLabel="NO HEADWEAR YET" onSelect={setHeadId} onBroken={(id) => skipBroken(id, heads, setHeadId)} onAdd={() => void pullLooks()} spinning={spinning || judging || Boolean(verdict)} /> : null}
                </div>
                <RunwayCanvas top={top} bottom={bottom} shoe={shoe} bag={bag} head={head} cutout={cutout} onCutout={setCutout} onMiss={replaceMiss} />
              </div>
            ) : null}
            {view === "tryon" ? (
              <TryOnStage
                top={top}
                bottom={bottom}
                shoe={shoe}
                modelSrc={modelSrc}
                placements={placements}
                onPlacement={(id, placement) => setPlacements((current) => ({ ...current, [id]: placement }))}
                onReplaceModel={setModelSrc}
              />
            ) : null}
            {view === "closet" ? (
              <ClosetBoard items={items} saved={saved} bestId={best?.id} onWear={wearSaved} />
            ) : null}
            {matched && clothingNav ? (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                <div className="type-title border-[3px] border-black bg-match px-4 py-3 text-white" style={{ transform: "rotate(-12deg)" }}>
                  MATCH
                </div>
              </div>
            ) : null}
          </div>
          {note && view !== "closet" ? (
            <p className="mx-auto mb-3 max-w-xl px-4 text-center">
              <span className="inline-block border border-black bg-white px-3 py-2">{note}</span>
            </p>
          ) : null}
          {carpetNote ? <p className="px-4 pb-2 text-center">{carpetNote}</p> : null}
          {engineBadge || localBadge ? (
            <p className="px-4 pb-2 text-center text-neutral-500">{engineBadge || localBadge}</p>
          ) : null}
          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-black px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={dressMe} disabled={spinning} className="bevel px-3 py-2 disabled:opacity-60">
                {spinning ? "SPINNING" : "DRESS ME"}
              </button>
              <button type="button" onClick={() => void judgeLook()} disabled={judging || spinning} className="bevel px-3 py-2 disabled:opacity-60">
                {judging ? "JUDGING" : "JUDGE THIS LOOK"}
              </button>
              <button type="button" onClick={saveCarpet} className="bevel px-3 py-2">
                SAVE RED CARPET LOOK
              </button>
              <button type="button" onClick={shuffle} className="bg-black px-3 py-2 font-medium text-white">
                SHUFFLE
              </button>
              <button type="button" onClick={() => void styleMe()} disabled={styling} className="bg-black px-3 py-2 font-medium text-white disabled:opacity-60">
                {styling ? "STYLING" : "STYLE ME"}
              </button>
              <button type="button" onClick={saveLook} className="border border-black px-3 py-2 font-medium">
                SAVE
              </button>
            </div>
            <button type="button" onClick={() => setNav("SHOES")} className="text-left font-medium leading-5">
              OUTFIT {outfitPct}%
              <br />
              SHOES {shoesPct}%
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setView((current) => (current === "closet" ? "mix" : "closet"))} className="border border-black px-3 py-2 font-medium">
                {view === "closet" ? "MIX" : "CLOSET"}
              </button>
              <button type="button" onClick={() => setView((current) => (current === "tryon" ? "mix" : "tryon"))} className="bg-black px-3 py-2 font-medium text-white">
                {view === "tryon" ? "MIX" : "TRY ON"}
              </button>
            </div>
          </footer>
          {adding ? <AddGarmentModal onClose={() => setAdding(false)} onAdd={addGarment} /> : null}
          {verdict ? <VerdictModal verdict={verdict} onClose={() => setVerdict(null)} /> : null}
        </main>
        <aside className="relative overflow-hidden">
          <SpecklePanel id="right-speckle" />
        </aside>
      </div>
    </div>
  );
}

function ClosetBoard({
  items,
  saved,
  bestId,
  onWear,
}: {
  items: Garment[];
  saved: SavedLook[];
  bestId?: string;
  onWear: (look: SavedLook) => void;
}) {
  if (!saved.length) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-8 text-center">
        <p className="type-title">YOUR CLOSET IS EMPTY</p>
        <p className="mt-3 max-w-sm">Save a look from the floor. It stays with this account on this browser, and the higher percentage is the one a stylist would send out.</p>
      </div>
    );
  }
  const best = saved.find((look) => look.id === bestId);
  return (
    <div className="h-full overflow-y-auto px-4 py-4">
      {best ? (
        <p className="mb-4 text-center">
          This closet’s strongest look is {best.outfit}%. That is the one I would send a client out in.
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        {saved.map((look) => {
          const top = items.find((item) => item.id === look.topId);
          const bottom = items.find((item) => item.id === look.bottomId);
          return (
            <button key={look.id} type="button" onClick={() => onWear(look)} className="border border-black p-3 text-left">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium">OUTFIT {look.outfit}% · SHOES {look.shoes}%</p>
                {look.id === bestId ? <span className="bg-match px-2 py-1 font-medium text-white">PICK</span> : null}
              </div>
              <p className="type-title mt-2">{top?.name ?? "Top"} / {bottom?.name ?? "Bottom"}</p>
              <p className="mt-2 text-neutral-600">{look.note}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function pin(list: Garment[], current?: Garment): Garment[] {
  if (!current || !list.length) return list;
  if (list.some((item) => item.id === current.id)) return list;
  if (list.length && list[0]?.category !== current.category) return list;
  return [current, ...list];
}

function mergeItems(current: Garment[], incoming: Garment[]): Garment[] {
  const map = new Map(current.map((item) => [item.id, item]));
  for (const item of incoming) map.set(item.id, { ...map.get(item.id), ...item });
  return [...map.values()];
}

function countPieces(items: Garment[]): string {
  const tops = items.filter((item) => item.category === "top").length;
  const bottoms = items.filter((item) => item.category === "bottom").length;
  const shoes = items.filter((item) => item.category === "shoes").length;
  const bags = items.filter((item) => item.category === "bag").length;
  return `${tops} tops, ${bottoms} bottoms, ${shoes} shoes, ${bags} bags.`;
}

function navForCategory(category: Category): NavLink {
  if (category === "shoes") return "SHOES";
  if (category === "bag") return "BAGS";
  if (category === "accessory") return "ACCESSORIES";
  return "SPOTLIGHT";
}
