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
}: {
  active: NavLink;
  onNavigate: (link: NavLink) => void;
  onAdd: () => void;
}) {
  return (
    <header className="shrink-0 bg-white">
      <div className="flex items-end justify-between gap-4 px-5 py-4 sm:px-7">
        <h1 className="font-display text-[34px] font-bold leading-none tracking-[0.18em] sm:text-[42px]">
          LOOKBOOK
        </h1>
        <button type="button" onClick={onAdd} className="mb-1 shrink-0 text-[10px] font-semibold tracking-[0.16em]">
          + ADD GARMENT URL
        </button>
      </div>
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
