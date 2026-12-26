import { NextResponse } from "next/server";
import { readFreshSite } from "@/lib/siteData";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** The event and its tickets as they are now. One answer serves everybody for a few seconds, so a crowd is one request. */
export async function GET() {
  const site = await readFreshSite();
  return site
    ? NextResponse.json({ site }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=10" } })
    : NextResponse.json({ error: "The event details could not be read." }, { status: 502, headers: { "Cache-Control": "no-store" } });
}
