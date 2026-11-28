import type { IncomingMessage, ServerResponse } from 'node:http';
import { pathAndQuery, PayloadTooLarge, pickRequestHeaders, proxySupabase, readIncomingBody, writeProxyResult } from '../server/supabaseProxy.ts';

type NodeRequest = IncomingMessage & { body?: unknown };

export default async function handler(req: NodeRequest, res: ServerResponse): Promise<void> {
  await serveSupabase(req, res);
}

export async function serveSupabase(req: NodeRequest, res: ServerResponse): Promise<void> {
  const targetPath = pathAndQuery(req.url, queryPath(req));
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
    writeProxyResult(res, result);
  } catch (error) {
    const status = error instanceof PayloadTooLarge ? 413 : 500;
    const message = error instanceof PayloadTooLarge ? 'Payload too large.' : 'Uplink fault.';
    res.statusCode = status;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ message }));
  }
}

function queryPath(req: NodeRequest): string | string[] | undefined {
  const query = (req as NodeRequest & { query?: { path?: string | string[] } }).query;
  return query?.path;
}
