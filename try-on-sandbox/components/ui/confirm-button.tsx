"use client";

import { Check } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { buzz, type BuzzKind } from "@/lib/haptic";

export function ConfirmButton({
  children,
  className = "",
  disabled,
  buzzKind = "success",
  haptic = true,
  onClick,
  type = "button",
  marker,
}: {
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  buzzKind?: BuzzKind;
  haptic?: boolean;
  onClick?: ButtonHTMLAttributes<HTMLButtonElement>["onClick"];
  type?: "button" | "submit";
  marker?: string;
}) {
  const [pulse, setPulse] = useState(0);
  const [saved, setSaved] = useState(false);

  return (
    <motion.button
      type={type}
      disabled={disabled}
      className={`relative ${className}`}
      data-suggest-scan={marker === "scan" ? "" : undefined}
      data-suggest-apply={marker === "apply" ? "" : undefined}
      animate={pulse ? { scale: [1, 1.06, 0.98, 1] } : { scale: 1 }}
      transition={{ duration: 0.35 }}
      onClick={(event) => {
        if (disabled) return;
        setPulse((value) => value + 1);
        setSaved(true);
        if (haptic) buzz(buzzKind);
        window.setTimeout(() => setSaved(false), 700);
        onClick?.(event);
      }}
    >
      <span className={saved ? "opacity-0" : "inline-flex items-center gap-1.5"}>{children}</span>
      <AnimatePresence>
        {saved ? (
          <motion.span
            className="absolute inset-0 flex items-center justify-center rounded-[inherit]"
            initial={{ opacity: 0, scale: 0.85, filter: "blur(4px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.85, filter: "blur(4px)" }}
            transition={{ duration: 0.18 }}
            style={{ boxShadow: "0 0 0 3px rgba(16,185,129,0.45), 0 0 18px rgba(244,63,94,0.35)" }}
          >
            <Check size={16} />
          </motion.span>
        ) : null}
      </AnimatePresence>
    </motion.button>
  );
}
