import { NextResponse } from "next/server";
import { readFreshCatalogue } from "@/lib/merchData";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** The merch on sale as it is now. One answer serves everybody for a few seconds, so a crowd is one request. */
export async function GET() {
  const products = await readFreshCatalogue();
  return products
    ? NextResponse.json({ products }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=10" } })
    : NextResponse.json({ error: "The merch could not be read." }, { status: 502, headers: { "Cache-Control": "no-store" } });
}
