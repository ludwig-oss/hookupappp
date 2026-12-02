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
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <h1 className="font-semibold">LOOKBOOK FASHION</h1>
        <div className="flex flex-wrap items-center gap-3">
          <div ref={brandBox} className="relative">
            <label className="flex items-center gap-2 font-medium">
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
                className="w-44 border border-black bg-white px-3 py-2 font-medium outline-none focus:outline focus:outline-1 focus:outline-match"
              />
            </label>
            {open ? (
              <ul className="absolute right-0 z-30 mt-1 max-h-52 w-56 overflow-y-auto border border-black bg-white text-left" role="listbox">
                <li>
                  <button type="button" onClick={() => chooseBrand(SHUFFLE_LABEL)} className="block w-full px-3 py-2 text-left font-medium hover:bg-black hover:text-white">
                    {SHUFFLE_LABEL}
                  </button>
                </li>
                {matches.map((name) => (
                  <li key={name}>
                    <button type="button" onClick={() => chooseBrand(name)} className="block w-full px-3 py-2 text-left hover:bg-black hover:text-white">
                      {name}
                    </button>
                  </li>
                ))}
                {matches.length === 0 ? <li className="px-3 py-2">No house by that name</li> : null}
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
            className="font-medium text-match disabled:opacity-60"
          >
            {pulling ? "FETCHING" : "FETCH NEW DESIGNER DROP"}
          </button>
          <button type="button" onClick={onAdd} className="font-medium">
            + ADD GARMENT URL
          </button>
        </div>
      </div>
      {status ? <p className="px-4 pb-3">{status}</p> : null}
      <nav className="nav-scroll flex gap-4 overflow-x-auto bg-black px-4 py-3" aria-label="Shop">
        {LINKS.map((link) => (
          <button
            key={link}
            type="button"
            onClick={() => onNavigate(link)}
            className={`shrink-0 font-medium ${active === link ? "text-match" : "text-white"}`}
          >
            {link}
          </button>
        ))}
      </nav>
    </header>
  );
}
