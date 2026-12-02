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
  importOpen,
  onImportOpen,
  onImport,
  onPull,
  pulling,
  brand,
  onBrand,
}: {
  active: NavLink;
  onNavigate: (link: NavLink) => void;
  onAdd: () => void;
  importOpen: boolean;
  onImportOpen: (open: boolean) => void;
  onImport: (value: string) => Promise<string>;
  onPull: () => Promise<string>;
  pulling: boolean;
  brand: string;
  onBrand: (brand: string) => void;
}) {
  const [value, setValue] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setStatus("");
    try {
      setStatus(await onImport(value));
      setValue("");
    } catch {
      setStatus("The import did not answer.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <header className="shrink-0 bg-white">
      <div className="flex items-end justify-between gap-4 px-5 py-4 sm:px-7">
        <h1 className="font-display text-[34px] font-bold leading-none tracking-[0.18em] sm:text-[42px]">LOOKBOOK</h1>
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
          <button type="button" onClick={() => onImportOpen(!importOpen)} className="text-[10px] font-semibold tracking-[0.16em]">
            IMPORT PINTEREST / WEB
          </button>
          <button type="button" onClick={onAdd} className="text-[10px] font-semibold tracking-[0.16em]">
            + ADD GARMENT URL
          </button>
        </div>
      </div>
      {status && !importOpen ? <p className="px-5 pb-2 text-[11px] leading-5 sm:px-7">{status}</p> : null}
      {importOpen ? (
        <form
          className="flex flex-wrap items-center gap-2 border-t border-black px-5 py-3 sm:px-7"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <textarea
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Pinterest board URL, or image links"
            aria-label="Pinterest board or image links"
            rows={2}
            className="min-w-0 flex-1 resize-none border border-black px-3 py-2 text-sm outline-none"
          />
          <button type="submit" disabled={busy} className="bg-black px-4 py-2 text-[11px] font-semibold tracking-[0.16em] text-white disabled:opacity-60">
            {busy ? "IMPORTING" : "IMPORT"}
          </button>
          {status ? <p className="w-full text-[11px] leading-5 tracking-wide">{status}</p> : null}
        </form>
      ) : null}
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
