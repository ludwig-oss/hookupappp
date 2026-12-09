export function SkeletonCard({ label }: { label?: string }) {
  return (
    <div className="absolute inset-0 z-10 animate-pulse bg-[#F3ECEA]" aria-busy="true" aria-label={label || "Loading"}>
      <div className="mx-auto mt-[22%] h-[38%] w-[42%] rounded-full bg-white/80" />
      <div className="mx-auto mt-6 h-3 w-2/3 rounded-full bg-white/80" />
      <div className="mx-auto mt-2 h-3 w-1/2 rounded-full bg-white/70" />
    </div>
  );
}

export function SkeletonBars() {
  return (
    <span className="inline-flex items-center gap-1" aria-hidden>
      <span className="h-2 w-6 animate-pulse rounded-full bg-[#F3ECEA]" />
      <span className="h-2 w-4 animate-pulse rounded-full bg-[#F3ECEA]" />
    </span>
  );
}
