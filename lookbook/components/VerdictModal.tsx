"use client";

import { useEffect } from "react";
import type { StylistMatch } from "@/lib/types";

export function VerdictModal({
  verdict,
  onClose,
}: {
  verdict: StylistMatch;
  onClose: () => void;
}) {
  useEffect(() => {
    if (verdict.isMatch) playChime();
    else playBuzzer();
  }, [verdict]);

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="win95 w-full max-w-md">
        <div className="win95-title">
          <span>STYLIST.EXE</span>
          <button type="button" onClick={onClose} className="win95-close" aria-label="Close verdict">
            X
          </button>
        </div>
        <div className="p-3">
          <p className={verdict.isMatch ? "verdict-banner verdict-yes" : "verdict-banner verdict-no"}>
            {verdict.isMatch ? "RED CARPET APPROVED!" : "MISMATCH! FASHION EMERGENCY"}
          </p>
          <p className="type-title mt-3 text-center">{verdict.verdictHeadline}</p>
          <p className="mt-2 text-center">SCORE {verdict.score} / 10</p>
          <p className="mt-3">{verdict.stylistCritique}</p>
          <p className="mt-3 border border-[#808080] bg-white p-3">
            <span className="font-semibold">STYLING NOTE: </span>
            {verdict.stylingTip}
          </p>
          <p className="mt-3 text-center">OUTFIT {verdict.outfit}% · SHOES {verdict.shoes}%</p>
          {verdict.badge ? <p className="mt-2 text-center text-neutral-600">{verdict.badge}</p> : null}
          <div className="mt-3 flex justify-end">
            <button type="button" onClick={onClose} className="bevel px-4 py-2">
              OK
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

let primed: AudioContext | null = null;

export function primeStylistAudio() {
  if (!primed) primed = new AudioContext();
  void primed.resume();
}

function audio(): AudioContext {
  if (!primed) primed = new AudioContext();
  void primed.resume();
  return primed;
}

function tone(context: AudioContext, frequency: number, start: number, duration: number, type: OscillatorType, volume: number) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

function playChime() {
  const context = audio();
  [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
    tone(context, frequency, context.currentTime + index * 0.14, 0.42, "sine", 0.12);
  });
}

function playBuzzer() {
  const context = audio();
  const start = context.currentTime;
  [0, 0.22].forEach((offset) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "square";
    oscillator.frequency.setValueAtTime(150, start + offset);
    oscillator.frequency.linearRampToValueAtTime(80, start + offset + 0.18);
    gain.gain.setValueAtTime(0.07, start + offset);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.2);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start + offset);
    oscillator.stop(start + offset + 0.22);
  });
}
