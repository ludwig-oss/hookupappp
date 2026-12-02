"use client";

import { useEffect, useState } from "react";

/**
 * Drop a photo at public/model-base.png and this figure steps aside.
 * The try-on garments stay positioned against the same frame.
 */
export function FashionModel({ src }: { src?: string | null }) {
  const [photo, setPhoto] = useState(true);

  useEffect(() => {
    if (src) return;
    const image = new Image();
    image.onload = () => setPhoto(true);
    image.onerror = () => setPhoto(false);
    image.src = "/model-base.png";
  }, [src]);

  if (src || photo) {
    return (
      <img
        src={src || "/model-base.png"}
        alt="Editorial model"
        className="h-full w-full object-contain object-bottom"
      />
    );
  }

  return <EditorialFigure />;
}

const leftLeg =
  "M156 348 C150 460 146 560 156 650 C164 740 156 830 164 888 L146 916 L198 922 L200 888 C196 810 188 730 184 650 C180 560 188 460 200 360 Z";
const rightLeg =
  "M204 360 C216 460 222 560 216 650 C212 730 204 810 200 888 L202 922 L254 916 L236 888 C244 830 236 740 244 650 C252 560 250 460 244 348 Z";

function EditorialFigure() {
  return (
    <svg viewBox="0 0 400 980" className="h-full w-full" role="img" aria-label="Editorial fashion model">
      <defs>
        <linearGradient id="hairGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f6e6b8" />
          <stop offset="48%" stopColor="#e2c27a" />
          <stop offset="100%" stopColor="#b4873c" />
        </linearGradient>
        <linearGradient id="skinGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#e7b08e" />
          <stop offset="40%" stopColor="#f7d3b6" />
          <stop offset="100%" stopColor="#e8b496" />
        </linearGradient>
        <linearGradient id="sockShade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#e4e4e4" />
          <stop offset="40%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#d5d5d5" />
        </linearGradient>
        <clipPath id="sockZone">
          <rect x="0" y="615" width="400" height="320" />
        </clipPath>
      </defs>

      <ellipse cx="200" cy="948" rx="72" ry="7" fill="#ececec" />

      <path fill="url(#hairGrad)" d="M168 118 C150 150 142 210 156 270 C164 250 166 200 176 160 C160 170 152 140 168 118 Z" />
      <path fill="url(#hairGrad)" d="M236 112 C262 150 270 220 252 286 C244 250 246 190 232 150 C250 160 258 130 236 112 Z" />

      <path d={leftLeg} fill="url(#skinGrad)" />
      <path d={rightLeg} fill="url(#skinGrad)" />
      <g clipPath="url(#sockZone)">
        <path d={leftLeg} fill="url(#sockShade)" stroke="#c8c8c8" strokeWidth="1.4" />
        <path d={rightLeg} fill="url(#sockShade)" stroke="#c8c8c8" strokeWidth="1.4" />
      </g>
      <path d="M152 622 C168 608 190 610 198 626" fill="none" stroke="#f7f7f7" strokeWidth="10" strokeLinecap="round" />
      <path d="M150 628 C168 614 192 616 200 632" fill="none" stroke="#d0d0d0" strokeWidth="2" />
      <path d="M206 624 C224 610 246 612 252 628" fill="none" stroke="#f7f7f7" strokeWidth="10" strokeLinecap="round" />
      <path d="M204 630 C224 616 248 618 254 634" fill="none" stroke="#d0d0d0" strokeWidth="2" />

      <path fill="url(#skinGrad)" d="M160 168 C156 230 158 300 166 400 H238 C246 300 246 230 240 168 C214 184 184 184 160 168 Z" />
      <path
        fill="#111"
        d="M150 408 C174 396 198 404 208 412 C226 398 250 406 258 424 L248 478 C228 462 214 468 200 462 C184 470 168 462 154 478 Z"
      />
      <path d="M170 418 H234" stroke="#2a2a2a" strokeWidth="2" />
      <path
        fill="#fbfbfb"
        stroke="#111"
        strokeWidth="1.7"
        d="M154 176 C176 196 214 198 248 178 L256 196 L250 252 L200 266 L152 252 L146 196 Z"
      />
      <path d="M158 188 C180 202 214 202 242 190" fill="none" stroke="#111" strokeWidth="1.4" />

      <path
        fill="url(#skinGrad)"
        d="M154 176 C132 210 118 270 122 340 C126 390 116 420 108 436 C126 442 136 418 134 384 C138 320 150 250 172 198 Z"
      />
      <ellipse cx="112" cy="442" rx="9" ry="12" fill="url(#skinGrad)" />
      <path
        fill="url(#skinGrad)"
        d="M248 174 C272 210 286 270 280 342 C276 392 288 420 298 434 C280 440 270 416 272 382 C266 318 252 248 230 196 Z"
      />
      <ellipse cx="292" cy="440" rx="9" ry="12" fill="url(#skinGrad)" />

      <path fill="url(#skinGrad)" d="M182 132 H220 L216 172 H186 Z" />
      <ellipse cx="201" cy="92" rx="33" ry="40" fill="url(#skinGrad)" />

      <path
        fill="url(#hairGrad)"
        d="M166 96 C166 48 186 34 206 36 C234 40 252 68 246 100 C242 72 226 60 206 60 C184 60 172 76 176 102 C170 100 166 98 166 96 Z"
      />
      <path fill="url(#hairGrad)" d="M168 88 C162 120 166 150 160 186 C172 150 174 120 184 96 Z" />
      <path fill="url(#hairGrad)" d="M232 84 C244 120 240 156 250 194 C236 156 234 120 222 92 Z" />

      <path d="M176 78 C186 74 194 74 204 80" fill="none" stroke="#3a2a22" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M208 80 C218 74 228 76 236 82" fill="none" stroke="#3a2a22" strokeWidth="1.5" strokeLinecap="round" />
      <ellipse cx="186" cy="96" rx="3.4" ry="2.1" fill="#241c18" />
      <ellipse cx="220" cy="96" rx="3.4" ry="2.1" fill="#241c18" />
      <path d="M200 102 L197 114" fill="none" stroke="#c48b78" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M192 124 H214" fill="none" stroke="#9a4548" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="168" cy="104" r="3" fill="none" stroke="#c6a15e" strokeWidth="1.4" />
      <circle cx="236" cy="104" r="3" fill="none" stroke="#c6a15e" strokeWidth="1.4" />
    </svg>
  );
}
