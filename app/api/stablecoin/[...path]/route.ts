import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const CIRCLE_BASE = "https://api.circle.com/v1/stablecoinKits";

const STRIP_HEADERS = new Set([
  "host",
  "connection",
  "keep-alive",
  "transfer-encoding",
  "te",
  "trailer",
  "upgrade",
  "proxy-authorization",
  "proxy-authenticate",
]);

async function proxy(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const segment = path.join("/");
  const search = req.nextUrl.search;
  const target = `${CIRCLE_BASE}/${segment}${search}`;

  const forwarded = new Headers();
  req.headers.forEach((value, key) => {
    if (!STRIP_HEADERS.has(key.toLowerCase())) {
      forwarded.set(key, value);
    }
  });
  forwarded.set("host", "api.circle.com");

  const body = req.method === "GET" || req.method === "HEAD"
    ? undefined
    : await req.arrayBuffer();

  const upstream = await fetch(target, {
    method: req.method,
    headers: forwarded,
    body,
  });

  // Buffer the body: Node.js fetch auto-decodes gzip/deflate, so we must strip
  // content-encoding before forwarding to avoid the browser double-decoding it.
  const responseText = await upstream.text();

  const responseHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    if (!STRIP_HEADERS.has(key.toLowerCase())) {
      responseHeaders.set(key, value);
    }
  });
  responseHeaders.delete("content-encoding");

  return new NextResponse(responseText, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export const GET = proxy;
export const POST = proxy;
