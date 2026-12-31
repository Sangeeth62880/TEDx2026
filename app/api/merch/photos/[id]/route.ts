import { isPhotoId } from "@/lib/merch";
import { getTicketsBackendUrl, readBackend } from "@/lib/ticketsBackend";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** A product photo from the dashboard. Its address never shows another picture, so it is kept for good once read. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const missing = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (!isPhotoId(id)) return missing(404);
  try {
    const upstream = await readBackend(`${getTicketsBackendUrl()}/merch/photos/${id}.webp`, { cache: "no-store" });
    if (!upstream.ok) return missing(upstream.status === 404 ? 404 : 502);
    return new Response(upstream.body, {
      headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable" },
    });
  } catch {
    return missing(502);
  }
}
