"use client";

import { useMemo, useState } from "react";
import { AddGarmentModal } from "@/components/AddGarmentModal";
import { CarouselRow } from "@/components/CarouselRow";
import { Header, type NavLink } from "@/components/Header";
import { SpecklePanel } from "@/components/SpecklePanel";
import { TryOnStage } from "@/components/TryOnStage";
import type { Category, Garment, StylistResult, WardrobeFile } from "@/lib/types";

const PLACEMENT: Record<Category, Garment["tryOn"]> = {
  top: { top: "15%", left: "18%", width: "64%" },
  bottom: { top: "29%", left: "26%", width: "48%" },
  shoes: { top: "78%", left: "28%", width: "44%" },
  bag: { top: "42%", left: "64%", width: "22%" },
  accessory: { top: "16%", left: "62%", width: "16%" },
};

export default function LookbookApp({ wardrobe }: { wardrobe: WardrobeFile }) {
  const [items, setItems] = useState<Garment[]>(wardrobe.items);
  const [nav, setNav] = useState<NavLink>("SPOTLIGHT");
  const [view, setView] = useState<"mix" | "tryon">("mix");
  const [topId, setTopId] = useState("plaid-blazer");
  const [bottomId, setBottomId] = useState("plaid-skirt");
  const [sideId, setSideId] = useState("");
  const [stylistNote, setStylistNote] = useState<string | null>(null);
  const [salt, setSalt] = useState(0);
  const [styling, setStyling] = useState(false);
  const [adding, setAdding] = useState(false);

  const visible = useMemo(() => items.filter((item) => matchesNav(item, nav)), [items, nav]);
  const tops = visible.filter((item) => item.category === "top");
  const bottoms = visible.filter((item) => item.category === "bottom");
  const singles = visible.filter((item) => item.category !== "top" && item.category !== "bottom");
  const clothingNav = nav !== "SHOES" && nav !== "BAGS" && nav !== "ACCESSORIES";

  const top = items.find((item) => item.id === topId);
  const bottom = items.find((item) => item.id === bottomId);
  const matched = Boolean(top?.setId && top.setId === bottom?.setId);
  const matchNote = matched && top?.setId ? wardrobe.sets[top.setId]?.note : null;
  const note = stylistNote || matchNote;

  const chooseTop = (id: string) => {
    setTopId(id);
    setStylistNote(null);
  };
  const chooseBottom = (id: string) => {
    setBottomId(id);
    setStylistNote(null);
  };

  const shuffle = () => {
    const poolTops = tops.length ? tops : items.filter((item) => item.category === "top");
    const poolBottoms = bottoms.length ? bottoms : items.filter((item) => item.category === "bottom");
    if (!poolTops.length || !poolBottoms.length) return;
    let nextTop = poolTops[Math.floor(Math.random() * poolTops.length)]!;
    let nextBottom = poolBottoms[Math.floor(Math.random() * poolBottoms.length)]!;
    if (poolTops.length > 1 && nextTop.id === topId && nextBottom.id === bottomId) {
      nextTop = poolTops[(poolTops.findIndex((item) => item.id === topId) + 1) % poolTops.length]!;
    }
    setTopId(nextTop.id);
    setBottomId(nextBottom.id);
    setStylistNote(null);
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
    } catch {
      setStylistNote("The stylist is offline. Shuffle is still on the table.");
    } finally {
      setStyling(false);
    }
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
    if (garment.category === "top") setTopId(garment.id);
    if (garment.category === "bottom") setBottomId(garment.id);
    if (garment.category !== "top" && garment.category !== "bottom") setSideId(garment.id);
    setNav(navForCategory(garment.category));
    setStylistNote(null);
    setAdding(false);
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-white text-black">
      <Header active={nav} onNavigate={setNav} onAdd={() => setAdding(true)} />
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(72px,14vw)_minmax(0,1fr)_minmax(72px,14vw)]">
        <aside className="relative overflow-hidden">
          <SpecklePanel id="left-speckle" />
        </aside>
        <main className="relative min-w-0 bg-white">
          {note ? (
            <div className="pointer-events-none absolute left-1/2 top-3 z-30 w-[min(34rem,70%)] -translate-x-1/2 border border-black bg-white px-4 py-2 text-center text-[11px] leading-5 tracking-[0.04em]">
              {note}
            </div>
          ) : null}
          {view === "mix" ? (
            <div className={`flex h-full flex-col justify-center gap-4 px-2 pb-20 pt-14 ${clothingNav ? "" : ""}`}>
              {clothingNav ? (
                <>
                  <CarouselRow
                    label="TOPS"
                    items={tops}
                    selectedId={topId}
                    emptyLabel={emptyCopy(nav, "TOPS")}
                    onSelect={chooseTop}
                    onAdd={() => setAdding(true)}
                  />
                  <CarouselRow
                    label="BOTTOMS"
                    items={bottoms}
                    selectedId={bottomId}
                    emptyLabel={emptyCopy(nav, "BOTTOMS")}
                    onSelect={chooseBottom}
                    onAdd={() => setAdding(true)}
                  />
                </>
              ) : (
                <CarouselRow
                  label={nav}
                  items={singles}
                  selectedId={sideId}
                  emptyLabel={emptyCopy(nav, nav)}
                  onSelect={setSideId}
                  onAdd={() => setAdding(true)}
                />
              )}
            </div>
          ) : (
            <TryOnStage top={top} bottom={bottom} />
          )}
          {matched ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
              <div className="border-[3px] border-black bg-[#B967D3] px-8 py-3 font-display text-5xl font-bold tracking-[0.18em] text-white shadow-none sm:px-12 sm:text-6xl" style={{ transform: "rotate(-12deg)" }}>
                MATCH
              </div>
            </div>
          ) : null}
          <div className="absolute bottom-4 left-4 z-30 flex items-center gap-2">
            <button type="button" onClick={shuffle} className="bg-black px-4 py-3 text-[12px] font-semibold tracking-[0.22em] text-white">
              SHUFFLE
            </button>
            <button
              type="button"
              onClick={() => void styleMe()}
              disabled={styling}
              className="bg-black px-3 py-2 text-[10px] font-semibold tracking-[0.18em] text-white disabled:opacity-60"
            >
              {styling ? "STYLING" : "STYLE ME"}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setView((current) => (current === "mix" ? "tryon" : "mix"))}
            className="absolute bottom-4 right-4 z-30 bg-black px-4 py-3 text-[12px] font-semibold tracking-[0.22em] text-white"
          >
            {view === "tryon" ? "CLOSET" : "TRY ON"}
          </button>
          {adding ? <AddGarmentModal onClose={() => setAdding(false)} onAdd={addGarment} /> : null}
        </main>
        <aside className="relative overflow-hidden">
          <SpecklePanel id="right-speckle" />
        </aside>
      </div>
    </div>
  );
}

function matchesNav(item: Garment, nav: NavLink): boolean {
  if (nav === "NEW") return Boolean(item.newest);
  if (nav === "SALE") return Boolean(item.sale);
  if (nav === "SHOES") return item.category === "shoes";
  if (nav === "BAGS") return item.category === "bag";
  if (nav === "ACCESSORIES") return item.category === "accessory";
  return item.category === "top" || item.category === "bottom";
}

function navForCategory(category: Category): NavLink {
  if (category === "shoes") return "SHOES";
  if (category === "bag") return "BAGS";
  if (category === "accessory") return "ACCESSORIES";
  return "SPOTLIGHT";
}

function emptyCopy(nav: NavLink, row: string): string {
  if (nav === "SALE") return "NOTHING IS MARKED DOWN";
  if (nav === "SHOES" || nav === "BAGS" || nav === "ACCESSORIES") return `NO ${nav} IN THE CLOSET`;
  return `NO ${row} IN THIS EDIT`;
}
