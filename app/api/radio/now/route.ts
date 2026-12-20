import { getRadioNow } from "@/lib/radio-server";

export const dynamic = "force-dynamic";

export async function GET() {
  const now = await getRadioNow();
  if (!now) {
    return Response.json(
      { error: "Radio playlist unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }
  return Response.json(now, {
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
