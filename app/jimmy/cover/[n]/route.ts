import { getListeningCard } from "@/lib/listening-server";
import { readEarlierCover } from "../../covers";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ n: string }> }) {
  const { n } = await context.params;
  const cover = /^\d$/.test(n) ? await readEarlierCover(Number(n), (await getListeningCard("en"))?.videoId ?? null) : null;
  if (!cover) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(cover, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  });
}
