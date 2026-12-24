import { readCurrentCover } from "@/lib/listening-server";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ file: string }> }) {
  const cover = await readCurrentCover((await context.params).file);
  if (!cover) {
    return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  return new Response(cover, {
    headers: {
      "Content-Type": "image/jpeg",
      // Private: a shared cache would keep serving covers of songs that are no longer on the card.
      "Cache-Control": "private, max-age=3600, no-transform",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
