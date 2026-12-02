import LookbookApp from "@/components/LookbookApp";
import wardrobe from "@/data/wardrobe.json";
import type { WardrobeFile } from "@/lib/types";

export default function HomePage() {
  return <LookbookApp wardrobe={wardrobe as WardrobeFile} />;
}
