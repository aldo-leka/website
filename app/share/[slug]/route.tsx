import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { sitePages, socialImagePath, type PageKey } from "@/lib/site-pages";

export const dynamic = "force-static";

export function generateStaticParams() {
  return (Object.keys(sitePages) as PageKey[]).flatMap((key) => [
    { slug: socialImagePath(key).split("/").pop()! },
    // Links that were shared before keep their picture.
    { slug: key },
    { slug: `${key}-v2.png` },
    ...(key.startsWith("steady-rounds") ? [{ slug: `${key}-v3.png` }] : []),
  ]);
}

const labels: Record<PageKey, [string, string]> = {
  stats: ["Site stats.", "Visits, countries & a little curiosity"],
  home: ["Aldo Leka.", "Apps for real life"],
  about: ["About Aldo", "The person behind the apps"],
  "count-my-shift": ["Count My Shift", "Tip Tracker · For iPhone"],
  "count-my-shift-privacy": ["Privacy", "Count My Shift"],
  "count-my-shift-support": ["Support", "Count My Shift"],
  "steady-rounds": ["Steady Rounds", "Boxing Timer · For iPhone"],
  "steady-rounds-privacy": ["Privacy", "Steady Rounds"],
  "steady-rounds-support": ["Support", "Steady Rounds"],
  jobalbum: ["JobAlbum", "Timestamp Camera · For iPhone"],
  "jobalbum-privacy": ["Privacy", "JobAlbum"],
  "jobalbum-support": ["Support", "JobAlbum"],
  "night-show": ["Night Show", "Party Games · For iPhone"],
  "night-show-privacy": ["Privacy", "Night Show"],
  "night-show-support": ["Support", "Night Show"],
  armrest: ["Armrest", "TV Remote · For iPhone and iPad"],
  "armrest-privacy": ["Privacy", "Armrest"],
  "armrest-support": ["Support", "Armrest"],
  quill: ["Quill", "Calorie & Macro Diary · For iPhone"],
  "quill-privacy": ["Privacy", "Quill"],
  "quill-terms": ["Terms of use", "Quill"],
  "quill-support": ["Support", "Quill"],
  "edgar-reader": ["Edgar Reader", "SEC 10-K Filings · For iPhone and iPad"],
  "edgar-reader-privacy": ["Privacy", "Edgar Reader"],
  "edgar-reader-terms": ["Terms of sale", "Edgar Reader Sync"],
  "edgar-reader-support": ["Support", "Edgar Reader"],
};

/** The app a page belongs to: its icon is in the picture. */
const APPS = ["count-my-shift", "steady-rounds", "jobalbum", "night-show", "armrest", "edgar-reader", "quill"];

const file = (path: string) => readFile(join(process.cwd(), path));
const picture = async (path: string, type: string) => `data:image/${type};base64,${(await file(path)).toString("base64")}`;

/** One sheet of the site's glass (docs/look.md, "Shared links"), with the app's icon and name on it. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const versioned = /-v[234]\.png$/.test(slug);
  const key = versioned ? slug.slice(0, -7) : slug;
  if (!Object.hasOwn(sitePages, key))
    return new Response("Not found", { status: 404 });

  const [title, subtitle] = labels[key as PageKey];
  const app = APPS.find((name) => key.startsWith(name));
  const [glass, icon, bold, medium] = await Promise.all([
    picture("app/share/files/glass.jpg", "jpeg"),
    app ? picture(`public/apps/${app}/icon.png`, "png") : null,
    file("app/share/files/dm-sans-780.ttf"),
    file("app/share/files/dm-sans-500.ttf"),
  ]);
  const shadow = "0 16px 34px rgba(42, 34, 24, 0.2)";

  // Essential content stays in the middle 630px: a square thumbnail must
  // remain recognizable instead of clipping a landscape block of tiny text.
  const image = new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", fontFamily: "DM Sans", fontWeight: 500, color: "#202126" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={glass} alt="" width="1200" height="630" style={{ position: "absolute", top: 0, left: 0 }} />
      <div
        style={{
          position: "absolute",
          left: 300,
          top: 45,
          width: 600,
          height: 540,
          transform: "rotate(-1.1deg)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {icon ? (
          // ImageResponse renders this embedded asset without a network request.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={icon} alt="" width="226" height="226" style={{ borderRadius: 51, boxShadow: shadow }} />
        ) : (
          <div style={{ display: "flex", borderRadius: 60, boxShadow: shadow }}>
            <svg width="226" height="226" viewBox="0 0 64 64">
              <rect width="64" height="64" rx="17" fill="#fffdf8" />
              <path d="M14 47 27 17h9l13 30H38l-2-6H25l-2 6Zm14-14h5l-2.5-8Z" fill="#202126" />
              <circle cx="50" cy="49" r="5" fill="#ff8f9c" />
            </svg>
          </div>
        )}
        <div
          style={{
            display: "flex",
            marginTop: 26,
            padding: "0 8px 8px",
            fontSize: 70,
            fontWeight: 800,
            letterSpacing: "-0.055em",
            lineHeight: 1.15,
            // The light runs through the name, as it does through the headlines on the site.
            backgroundImage: "linear-gradient(100deg, #202126 22%, #5b3fb8 48%, #1d6aa9 62%, #14775a 74%, #a55a12 86%, #b92d5e 98%)",
            backgroundClip: "text",
            color: "transparent",
          }}
        >
          {title}
        </div>
        <svg width="200" height="14" viewBox="0 0 200 14">
          <path d="M3 9C48 4 130 2 197 4c1 2 0 4-2 4C130 8 60 10 5 13c-3 0-4-3-2-4Z" fill="#ff8f9c" />
        </svg>
        <div style={{ display: "flex", marginTop: 18, fontSize: 28, letterSpacing: "-0.02em", color: "#3c3d44" }}>{subtitle}</div>
        <div style={{ display: "flex", marginTop: 16, fontSize: 22, letterSpacing: "-0.01em", color: "#50525d" }}>aldoleka.com</div>
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "DM Sans", data: bold, weight: 800 },
        { name: "DM Sans", data: medium, weight: 500 },
      ],
    },
  );
  // Chat apps skip a preview that is too heavy: 256 colours are enough for it.
  const light = await sharp(await image.arrayBuffer()).png({ palette: true, colours: 256, dither: 0.8, effort: 9, compressionLevel: 9 }).toBuffer();
  return new Response(new Uint8Array(light), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": versioned
        ? "public, max-age=31536000, immutable"
        : "public, max-age=3600, must-revalidate",
    },
  });
}
