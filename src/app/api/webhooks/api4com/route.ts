import { timingSafeEqual } from "node:crypto";

const bodyLimit = 65536;

function authorized(provided: string, secret: string) {
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const secret = process.env.API4COM_WEBHOOK_SECRET;
  const worker = process.env.API4COM_WORKER_URL;
  if (!secret || !worker) return new Response(null, { status: 503 });

  const key = new URL(request.url).searchParams.get("key") ?? "";
  if (!authorized(key, secret)) return new Response(null, { status: 401 });
  if (Number(request.headers.get("content-length") ?? 0) > bodyLimit) {
    return new Response(null, { status: 413 });
  }

  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > bodyLimit) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      chunks.push(Buffer.from(value));
    }
  } catch {
    return new Response(null, { status: 400 });
  } finally {
    reader.releaseLock();
  }

  try {
    const upstream = await fetch(new URL("/webhooks/api4com", worker), {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Api4com-Key": secret },
      body: Buffer.concat(chunks).toString("utf8"),
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (upstream.status === 200) return new Response(null, { status: 200 });
    if (upstream.status === 400) return new Response(null, { status: 400 });
  } catch {
    // The provider retries when the worker could not acknowledge the event.
  }
  return new Response(null, { status: 503 });
}
