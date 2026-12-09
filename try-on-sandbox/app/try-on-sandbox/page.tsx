import { redirect } from "next/navigation";

export default async function TryOnSandboxPage({
  searchParams,
}: {
  searchParams: Promise<{ photo?: string }>;
}) {
  const params = await searchParams;
  const photo = params.photo ? `?photo=${encodeURIComponent(params.photo)}` : "";
  redirect(`/${photo}`);
}
