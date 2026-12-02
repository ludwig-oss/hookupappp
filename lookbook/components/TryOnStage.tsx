import type { Garment } from "@/lib/types";
import { FashionModel } from "@/components/FashionModel";

export function TryOnStage({ top, bottom }: { top?: Garment; bottom?: Garment }) {
  return (
    <div className="flex h-full items-end justify-center px-3 pb-16 pt-24">
      <div className="relative h-[88%] max-w-full" style={{ aspectRatio: "400 / 980" }}>
        <FashionModel />
        {bottom ? <LayeredGarment garment={bottom} /> : null}
        {top ? <LayeredGarment garment={top} /> : null}
      </div>
    </div>
  );
}

function LayeredGarment({ garment }: { garment: Garment }) {
  return (
    <img
      src={garment.src}
      alt=""
      draggable={false}
      className="pointer-events-none absolute h-auto max-w-none mix-blend-multiply"
      style={{
        top: garment.tryOn.top,
        left: garment.tryOn.left,
        width: garment.tryOn.width,
      }}
    />
  );
}
