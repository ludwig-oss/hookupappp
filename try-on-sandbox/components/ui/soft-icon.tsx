"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";

const swap = {
  initial: { opacity: 0, scale: 0.85, filter: "blur(4px)" },
  animate: { opacity: 1, scale: 1, filter: "blur(0px)" },
  exit: { opacity: 0, scale: 0.85, filter: "blur(4px)" },
};

export function SoftIcon({ id, children, className = "" }: { id: string; children: ReactNode; className?: string }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={id}
        className={`inline-flex items-center justify-center ${className}`}
        initial={swap.initial}
        animate={swap.animate}
        exit={swap.exit}
        transition={{ duration: 0.18 }}
      >
        {children}
      </motion.span>
    </AnimatePresence>
  );
}
