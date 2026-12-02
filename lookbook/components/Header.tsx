"use client";

import { useState } from "react";
import { BRANDS } from "@/lib/brands";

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

  return (
    <header className="shrink-0 bg-white">
      <div className="flex items-end justify-between gap-4 px-5 py-4 sm:px-7">
        <h1 className="font-display text-[28px] font-bold leading-none tracking-[0.14em] sm:text-[36px]">LOOKBOOK FASHION</h1>
        <div className="mb-1 flex shrink-0 items-center gap-4">
          <label className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.16em]">
            BRAND
            <select
              value={brand}
              onChange={(event) => onBrand(event.target.value)}
              aria-label="Filter by brand"
              className="max-w-[9.5rem] border border-black bg-white px-2 py-1 text-[10px] font-semibold tracking-[0.08em]"
            >
              <option value="All Brands">All Brands</option>
              {BRANDS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => {
              void onPull()
                .then((message) => setStatus(message))
                .catch(() => setStatus("The new batch did not arrive."));
            }}
            disabled={pulling}
            className="text-[10px] font-semibold tracking-[0.16em] disabled:opacity-60"
          >
            {pulling ? "PULLING" : "PULL NEW LOOKS"}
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
