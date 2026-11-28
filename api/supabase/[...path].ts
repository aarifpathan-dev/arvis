import type { IncomingMessage, ServerResponse } from 'node:http';
import { pathAndQuery, PayloadTooLarge, pickRequestHeaders, proxySupabase, readIncomingBody } from '../../server/supabaseProxy.ts';

type NodeRequest = IncomingMessage & {
  body?: unknown;
  query?: { path?: string | string[] };
};

export default async function handler(req: NodeRequest, res: ServerResponse): Promise<void> {
  const targetPath = pathAndQuery(req.url, req.query?.path);
  if (!targetPath) {
    res.statusCode = 400;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ message: 'Bad uplink path.' }));
    return;
  }
  try {
    const body = await readIncomingBody(req);
    const result = await proxySupabase({
      method: req.method ?? 'GET',
      pathAndQuery: targetPath,
      headers: pickRequestHeaders(req.headers),
      body,
    });
    res.statusCode = result.status;
    for (const [key, value] of result.headers) res.setHeader(key, value);
    res.end(result.body);
  } catch (error) {
    const status = error instanceof PayloadTooLarge ? 413 : 500;
    const message = error instanceof PayloadTooLarge ? 'Payload too large.' : 'Uplink fault.';
    res.statusCode = status;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ message }));
  }
}
