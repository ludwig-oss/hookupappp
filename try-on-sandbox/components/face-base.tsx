"use client";

import { AnimatePresence, motion } from "framer-motion";

const fade = { duration: 0.4, ease: "easeInOut" as const };

export function FaceBase({
  originalSrc,
  variationSrc,
  holdOriginal,
  retouchSrc,
  retouchOpacity = 0,
}: {
  originalSrc: string | null;
  variationSrc: string | null;
  holdOriginal: boolean;
  retouchSrc?: string | null;
  retouchOpacity?: number;
}) {
  if (!originalSrc) return null;
  const blend = holdOriginal ? 0 : retouchOpacity;

  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      <img src={originalSrc} alt="Your look" draggable={false} className="absolute inset-0 h-full w-full object-contain object-center" />
      <AnimatePresence>
        {variationSrc ? (
          <motion.img
            key={variationSrc}
            src={variationSrc}
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full object-contain object-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: holdOriginal ? 0 : 1 }}
            exit={{ opacity: 0 }}
            transition={fade}
          />
        ) : null}
      </AnimatePresence>
      {retouchSrc ? (
        <img
          src={retouchSrc}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full object-contain object-center transition-opacity duration-300 ease-in-out"
          style={{ opacity: blend }}
        />
      ) : null}
    </div>
  );
}
