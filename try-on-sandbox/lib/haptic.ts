export type BuzzKind = "success" | "like";

/** Short buzz. Silent on browsers that do not expose vibration. */
export function buzz(kind: BuzzKind = "success") {
  try {
    if (kind === "like") navigator.vibrate?.([10, 30, 15]);
    else navigator.vibrate?.(15);
  } catch {
    /* ignore */
  }
}
