// Netlify glue: the shared price store (Netlify Blobs) and the request/response wrapper.
import { getStore } from '@netlify/blobs';
import type { KV, Res } from './core';

export function blobsKV(): KV {
  const s = getStore({ name: 'prices', consistency: 'strong' });
  return {
    async get(key) {
      const r = await s.getWithMetadata(key, { type: 'json' });
      return r ? { data: r.data, etag: r.etag } : null;
    },
    async set(key, data, etag) {
      const opts = etag === null ? { onlyIfNew: true } : typeof etag === 'string' ? { onlyIfMatch: etag } : {};
      return (await s.setJSON(key, data, opts)).modified;
    },
  };
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

// POST only, small JSON bodies only. conn identifies the connection for the daily caps.
export async function serve(req: Request, ip: string | undefined, run: (body: any, conn: string) => Promise<Res>) {
  if (req.method !== 'POST') return json(405, { error: 'POST only' });
  const text = await req.text();
  if (text.length > 32000) return json(413, { error: 'too big' });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json(400, { error: 'bad json' });
  }
  const conn = ip ?? req.headers.get('x-nf-client-connection-ip') ?? 'unknown';
  try {
    const r = await run(body, conn);
    return json(r.status, r.body);
  } catch {
    return json(500, { error: 'server error' });
  }
}
