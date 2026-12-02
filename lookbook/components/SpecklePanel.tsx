export function SpecklePanel({ id }: { id: string }) {
  const dust = `${id}-dust`;
  const chip = `${id}-chip`;
  const tile = `${id}-tile`;

  return (
    <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <filter id={dust} x="0" y="0" width="220" height="220" filterUnits="userSpaceOnUse">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="noise" />
          <feColorMatrix
            in="noise"
            type="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 48 -28"
          />
        </filter>
        <filter id={chip} x="0" y="0" width="220" height="220" filterUnits="userSpaceOnUse">
          <feTurbulence type="turbulence" baseFrequency="0.28" numOctaves="3" seed="8" result="noise" />
          <feColorMatrix
            in="noise"
            type="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 36 -24"
          />
        </filter>
        <pattern id={tile} width="220" height="220" patternUnits="userSpaceOnUse">
          <rect width="220" height="220" fill="#070707" />
          <rect width="220" height="220" fill="#c8c8c8" filter={`url(#${chip})`} />
          <rect width="220" height="220" fill="#f4f4f4" filter={`url(#${dust})`} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${tile})`} />
    </svg>
  );
}
