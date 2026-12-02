import { NextResponse } from "next/server";
import { claimLook, takenLooks } from "@/lib/lookLedger";

export async function GET(request: Request) {
  const persona = new URL(request.url).searchParams.get("persona")?.trim() ?? "";
  const looks = takenLooks();
  const mine = Object.entries(looks)
    .filter(([, owner]) => owner === persona)
    .map(([key]) => key);
  return NextResponse.json({ taken: Object.keys(looks), mine });
}

export async function POST(request: Request) {
  let body: { persona?: unknown; key?: unknown };
  try {
    body = (await request.json()) as { persona?: unknown; key?: unknown };
  } catch {
    return NextResponse.json({ error: "Send the persona and the look." }, { status: 400 });
  }
  const persona = typeof body.persona === "string" ? body.persona : "";
  const key = typeof body.key === "string" ? body.key : "";
  if (!claimLook(persona, key)) {
    return NextResponse.json({ error: "That outfit is already styled for someone else." }, { status: 409 });
  }
  return NextResponse.json({ ok: true, key });
}
