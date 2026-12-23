import { NextResponse } from "next/server";
import { parseCouponEntries } from "@/lib/couponLeaderboard";
import { getTicketsBackendUrl } from "@/lib/ticketsBackend";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    const upstream = await fetch(`${getTicketsBackendUrl()}/coupons/leaderboard/`, {
      cache: "no-store",
      signal: AbortSignal.timeout(55_000),
    });
    const entries = upstream.ok ? parseCouponEntries(await upstream.json()) : null;
    if (!entries) throw new Error(`Coupon backend returned ${upstream.status}`);
    return NextResponse.json({ ok: true, entries }, { headers });
  } catch {
    return NextResponse.json({ ok: false }, { status: 502, headers });
  }
}
