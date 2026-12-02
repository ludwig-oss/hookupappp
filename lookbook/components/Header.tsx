"use client";

import { useEffect, useRef, useState } from "react";
import { BRANDS, SHUFFLE_LABEL } from "@/lib/brands";

const LINKS = [
  "SPOTLIGHT",
  "NEW",
  "CLOTHING",
  "SHOES",
  "BAGS",
  "ACCESSORIES",
  "DESIGNERS",
  "OCCASIONS",
  "SALE",
] as const;

export type NavLink = (typeof LINKS)[number];

export function Header({
  active,
  onNavigate,
  onAdd,
  onPull,
  pulling,
  brand,
  onBrand,
}: {
  active: NavLink;
  onNavigate: (link: NavLink) => void;
  onAdd: () => void;
  onPull: () => Promise<string>;
  pulling: boolean;
  brand: string;
  onBrand: (brand: string) => void;
}) {
  const [status, setStatus] = useState("");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const brandBox = useRef<HTMLDivElement>(null);
  const matches = BRANDS.filter((name) => name.toLowerCase().includes(query.trim().toLowerCase()));
  const showingShuffle = /^all\b/i.test(brand);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!brandBox.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [open]);

  const chooseBrand = (name: string) => {
    onBrand(name);
    setQuery("");
    setOpen(false);
  };

  return (
    <header className="shrink-0 bg-white">
      <div className="flex items-end justify-between gap-4 px-5 py-4 sm:px-7">
        <h1 className="font-display text-[28px] font-bold leading-none tracking-[0.14em] sm:text-[36px]">LOOKBOOK FASHION</h1>
        <div className="mb-1 flex shrink-0 items-center gap-4">
          <div ref={brandBox} className="relative">
            <label className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.16em]">
              BRAND
              <input
                value={open ? query : showingShuffle ? "" : brand}
                placeholder={showingShuffle ? SHUFFLE_LABEL : "Search a house"}
                aria-label="Filter by brand"
                onFocus={() => {
                  setQuery("");
                  setOpen(true);
                }}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setOpen(true);
                }}
                className="w-44 border border-black bg-white px-2 py-1 text-[10px] font-semibold tracking-[0.06em] outline-none"
              />
            </label>
            {open ? (
              <ul className="absolute right-0 z-30 mt-1 max-h-52 w-56 overflow-y-auto border border-black bg-white text-left" role="listbox">
                <li>
                  <button type="button" onClick={() => chooseBrand(SHUFFLE_LABEL)} className="block w-full px-2 py-1.5 text-left text-[10px] font-semibold tracking-[0.08em] hover:bg-black hover:text-white">
                    {SHUFFLE_LABEL}
                  </button>
                </li>
                {matches.map((name) => (
                  <li key={name}>
                    <button type="button" onClick={() => chooseBrand(name)} className="block w-full px-2 py-1.5 text-left text-[10px] tracking-[0.08em] hover:bg-black hover:text-white">
                      {name}
                    </button>
                  </li>
                ))}
                {matches.length === 0 ? <li className="px-2 py-2 text-[10px] tracking-[0.08em]">No house by that name</li> : null}
              </ul>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => {
              void onPull()
                .then((message) => setStatus(message))
                .catch(() => setStatus("The new batch did not arrive."));
            }}
            disabled={pulling}
            className="text-[10px] font-semibold tracking-[0.14em] disabled:opacity-60"
          >
            {pulling ? "FETCHING" : "FETCH NEW DESIGNER DROP"}
          </button>
          <button type="button" onClick={onAdd} className="text-[10px] font-semibold tracking-[0.16em]">
            + ADD GARMENT URL
          </button>
        </div>
      </div>
      {status ? <p className="px-5 pb-2 text-[11px] leading-5 sm:px-7">{status}</p> : null}
      <nav className="nav-scroll flex gap-7 overflow-x-auto bg-black px-5 py-3 sm:gap-9 sm:px-7" aria-label="Shop">
        {LINKS.map((link) => (
          <button
            key={link}
            type="button"
            onClick={() => onNavigate(link)}
            className={`shrink-0 text-[11px] font-medium tracking-[0.22em] text-white ${
              active === link ? "underline decoration-white decoration-1 underline-offset-[6px]" : ""
            }`}
          >
            {link}
          </button>
        ))}
      </nav>
    </header>
  );
}
