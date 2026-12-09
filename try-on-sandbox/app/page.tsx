import type { Metadata } from "next";
import { TryOnSandbox } from "@/components/try-on-sandbox";

export const metadata: Metadata = {
  title: "Date look",
};

export default function Home() {
  return <TryOnSandbox />;
}
