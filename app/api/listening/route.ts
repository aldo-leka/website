import { getListeningCard } from "@/lib/listening-server";
import { DEFAULT_LOCALE, intlLocale, resolveLocale } from "@/lib/locales";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const locale = resolveLocale(new URL(request.url).searchParams.get("lang")) ?? DEFAULT_LOCALE;
  return Response.json(
    { card: await getListeningCard(intlLocale(locale)) },
    { headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" } },
  );
}
