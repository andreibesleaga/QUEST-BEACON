// BEACON — Next.js App-Router delegator for the origin-root sustainability declaration (FR-14/ADR-020).
// TRIVIAL: forward to the tested dispatcher. A declaration is the operator's own text and is sent
// unchanged; every other answer (404, 500) is a JSON envelope; 304 has no body.
import { getHttpDepsAsync, handleHttp } from '@/adapters/channels/http/http-dispatcher.js';

export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const res = await handleHttp(
    { method: 'GET', path: url.pathname, headers: Object.fromEntries(req.headers) },
    await getHttpDepsAsync(),
  );
  const body =
    res.body === null ? null : typeof res.body === 'string' ? res.body : JSON.stringify(res.body);
  return new Response(body, { status: res.status, headers: res.headers });
}
