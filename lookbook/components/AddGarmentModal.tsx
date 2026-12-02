"use client";

import { useState } from "react";
import type { Category, SearchHit } from "@/lib/types";

const CATEGORIES: { id: Category; label: string }[] = [
  { id: "top", label: "TOP" },
  { id: "bottom", label: "BOTTOM" },
  { id: "shoes", label: "SHOES" },
  { id: "bag", label: "BAG" },
  { id: "accessory", label: "ACCESSORY" },
];

export function AddGarmentModal({
  onClose,
  onAdd,
}: {
  onClose: () => void;
  onAdd: (garment: { name: string; src: string; category: Category }) => void;
}) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState<Category>("top");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [status, setStatus] = useState("");
  const [searching, setSearching] = useState(false);

  const paste = () => {
    const src = url.trim();
    if (!/^https?:\/\//i.test(src)) {
      setStatus("Paste a full image link, starting with http.");
      return;
    }
    onAdd({
      name: name.trim() || "Pasted garment",
      src,
      category,
    });
  };

  const search = async () => {
    const q = query.trim();
    if (!q) {
      setStatus("Type a garment to search.");
      return;
    }
    setSearching(true);
    setStatus("");
    try {
      const response = await fetch(`/api/clothes?q=${encodeURIComponent(q)}`);
      const data = (await response.json()) as { results?: SearchHit[]; error?: string };
      setHits(data.results ?? []);
      setStatus(data.error || (data.results?.length ? "" : "No product images came back."));
    } catch {
      setStatus("The search did not answer. Paste a link instead.");
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-white/80 p-4">
      <div className="max-h-full w-full max-w-xl overflow-y-auto border border-black bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <h2>ADD GARMENT</h2>
          <button type="button" onClick={onClose} className="font-medium">
            CLOSE
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {CATEGORIES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setCategory(item.id)}
              className={`border border-black px-3 py-2 font-medium ${category === item.id ? "bg-match text-white" : "bg-white"}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <label className="mt-4 block font-medium">IMAGE URL</label>
        <input
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://"
          className="mt-2 w-full border border-black px-3 py-2 outline-none focus:outline focus:outline-1 focus:outline-match"
        />
        <label className="mt-3 block font-medium">NAME</label>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Optional"
          className="mt-2 w-full border border-black px-3 py-2 outline-none focus:outline focus:outline-1 focus:outline-match"
        />
        <button type="button" onClick={paste} className="mt-3 bg-black px-4 py-2 font-medium text-white">
          ADD TO CAROUSEL
        </button>

        <div className="my-4 h-px bg-black" />

        <label className="block font-medium">SEARCH THE WEB</label>
        <div className="mt-2 flex gap-2">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void search();
            }}
            placeholder="prada shirt"
            className="min-w-0 flex-1 border border-black px-3 py-2 outline-none focus:outline focus:outline-1 focus:outline-match"
          />
          <button type="button" onClick={() => void search()} className="bg-black px-4 py-2 font-medium text-white">
            {searching ? "..." : "SEARCH"}
          </button>
        </div>
        {status ? <p className="mt-3">{status}</p> : null}
        {hits.length ? (
          <div className="mt-4 grid grid-cols-3 gap-2">
            {hits.map((hit) => (
              <button
                key={hit.image}
                type="button"
                onClick={() =>
                  onAdd({
                    name: name.trim() || hit.title,
                    src: hit.image,
                    category,
                  })
                }
                className="border border-black bg-white p-1 text-left"
              >
                <img src={hit.image} alt="" className="h-24 w-full object-contain mix-blend-multiply" />
                <span className="mt-2 block truncate">{hit.title.toUpperCase()}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
