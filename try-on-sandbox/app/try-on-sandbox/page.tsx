import type { Metadata } from "next";
import { TryOnSandbox } from "@/components/try-on-sandbox";

export const metadata: Metadata = {
  title: "Virtual Try-On Sandbox",
};

export default function TryOnSandboxPage() {
  return <TryOnSandbox />;
}
