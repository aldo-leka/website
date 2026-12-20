import { createReadStream } from "node:fs";
import { open } from "node:fs/promises";
import { Readable } from "node:stream";
import { resolveRadioFile } from "@/lib/radio-server";

export const dynamic = "force-dynamic";

const MAX_BUFFERED_BYTES = 16 * 1024 * 1024;

function parseByteRange(rangeHeader: string, totalSize: number): { start: number; end: number } | null {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return null;
  const [, rawStart, rawEnd] = match;
  if (rawStart === "" && rawEnd === "") return null;

  let start = 0;
  let end = totalSize - 1;

  if (rawStart === "") {
    const suffix = Number.parseInt(rawEnd, 10);
    if (!Number.isFinite(suffix) || suffix <= 0) return null;
    start = Math.max(0, totalSize - suffix);
  } else {
    start = Number.parseInt(rawStart, 10);
    if (!Number.isFinite(start) || start < 0 || start >= totalSize) return null;
    if (rawEnd !== "") {
      const parsedEnd = Number.parseInt(rawEnd, 10);
      if (!Number.isFinite(parsedEnd) || parsedEnd < start) return null;
      end = Math.min(parsedEnd, totalSize - 1);
    }
  }

  return { start, end };
}

async function readSlice(fullPath: string, start: number, length: number): Promise<Uint8Array> {
  const fh = await open(fullPath, "r");
  try {
    const buf = Buffer.allocUnsafe(length);
    let offset = 0;
    while (offset < length) {
      const { bytesRead } = await fh.read(buf, offset, length - offset, start + offset);
      if (bytesRead === 0) break;
      offset += bytesRead;
    }
    return new Uint8Array(buf.buffer, buf.byteOffset, offset);
  } finally {
    await fh.close();
  }
}

async function handle(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
  headOnly: boolean,
) {
  const { path: segments } = await context.params;
  const resolved = await resolveRadioFile(segments);
  if (!resolved) {
    return new Response("Not found", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const baseHeaders: Record<string, string> = {
    "Content-Type": resolved.contentType,
    "Cache-Control": resolved.cacheControl,
    "Accept-Ranges": "bytes",
    "ETag": resolved.etag,
    "X-Content-Type-Options": "nosniff",
  };

  const rangeHeader = request.headers.get("range");
  if (rangeHeader && resolved.size > 0) {
    const parsed = parseByteRange(rangeHeader, resolved.size);
    if (!parsed) {
      return new Response(null, {
        status: 416,
        headers: {
          ...baseHeaders,
          "Content-Range": `bytes */${resolved.size}`,
        },
      });
    }
    const { start, end } = parsed;
    const chunkSize = end - start + 1;
    const headers = {
      ...baseHeaders,
      "Content-Length": String(chunkSize),
      "Content-Range": `bytes ${start}-${end}/${resolved.size}`,
    };
    if (headOnly) {
      return new Response(null, { status: 206, headers });
    }
    // Buffer <=16MB slices so Next.js/Caddy/Cloudflare preserve Content-Length and never chunk-encode Range audio.
    if (chunkSize <= MAX_BUFFERED_BYTES) {
      const data = await readSlice(resolved.fullPath, start, chunkSize);
      return new Response(data as BodyInit, { status: 206, headers });
    }
    const stream = createReadStream(resolved.fullPath, { start, end });
    return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, {
      status: 206,
      headers,
    });
  }

  const headers = {
    ...baseHeaders,
    "Content-Length": String(resolved.size),
  };
  if (headOnly) {
    return new Response(null, { status: 200, headers });
  }
  if (resolved.size <= MAX_BUFFERED_BYTES) {
    const data = await readSlice(resolved.fullPath, 0, resolved.size);
    return new Response(data as BodyInit, { status: 200, headers });
  }
  const stream = createReadStream(resolved.fullPath);
  return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, {
    status: 200,
    headers,
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  return handle(request, context, false);
}

export async function HEAD(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  return handle(request, context, true);
}
