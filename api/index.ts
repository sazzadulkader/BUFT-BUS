import type { IncomingMessage, ServerResponse } from 'http';
import {
  fetchSingleBongoIotLinkWithDiag,
  getBongoIotLiveSnapshot,
  isAllowedBongoIotQuickviewUrl,
} from '../src/server/bongoIotService.ts';

type ReqWithBody = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
};

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: ReqWithBody): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export default async function handler(req: ReqWithBody, res: ServerResponse): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();
  const parsedUrl = new URL(req.url || '/', 'http://localhost');
  const pathname = parsedUrl.pathname;

  if (pathname === '/api/health') {
    sendJson(res, 200, { ok: true, time: new Date().toISOString() });
    return;
  }

  if (pathname === '/api/fleet/live' && method === 'GET') {
    try {
      const snapshot = await getBongoIotLiveSnapshot(false);
      sendJson(res, 200, { ok: true, source: 'bongoiot', ...snapshot });
    } catch (err: unknown) {
      sendJson(res, 502, {
        ok: false,
        source: 'bongoiot',
        vehicles: [],
        totalConfigured: 25,
        syncedAt: null,
        error: err instanceof Error ? err.message : 'Failed to fetch BongoIoT live feed',
      });
    }
    return;
  }

  if (pathname === '/api/fleet/live/refresh' && method === 'POST') {
    try {
      const snapshot = await getBongoIotLiveSnapshot(true);
      sendJson(res, 200, { ok: true, source: 'bongoiot', ...snapshot });
    } catch (err: unknown) {
      sendJson(res, 502, {
        ok: false,
        source: 'bongoiot',
        vehicles: [],
        totalConfigured: 25,
        syncedAt: null,
        error: err instanceof Error ? err.message : 'Failed to refresh BongoIoT live feed',
      });
    }
    return;
  }

  if (pathname === '/api/bongoiot-sync') {
    if (method !== 'GET' && method !== 'POST') {
      sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      return;
    }
    const body = method === 'POST' ? await readJsonBody(req) : {};
    const trackingUrl = typeof body.trackingUrl === 'string' ? body.trackingUrl.trim().slice(0, 400) : '';
    const busId = typeof body.busId === 'string' ? body.busId.trim().slice(0, 40) : '';

    if (method === 'POST' && trackingUrl && isAllowedBongoIotQuickviewUrl(trackingUrl)) {
      const { vehicle, diagnostic } = await fetchSingleBongoIotLinkWithDiag(busId || 'custom', trackingUrl);
      sendJson(res, 200, {
        ok: Boolean(vehicle),
        source: 'bongoiot',
        vehicles: vehicle ? [vehicle] : [],
        diagnostics: [diagnostic],
        totalConfigured: 25,
        syncedAt: new Date().toISOString(),
        fromCache: false,
      });
      return;
    }

    const force = method === 'POST' || parsedUrl.searchParams.get('refresh') === '1';
    try {
      const snapshot = await getBongoIotLiveSnapshot(force);
      sendJson(res, 200, { ok: true, source: 'bongoiot', ...snapshot });
    } catch (err: unknown) {
      sendJson(res, 502, {
        ok: false,
        source: 'bongoiot',
        vehicles: [],
        totalConfigured: 25,
        syncedAt: null,
        error: err instanceof Error ? err.message : 'Failed to sync BongoIoT feed',
      });
    }
    return;
  }

  sendJson(res, 404, { ok: false, error: 'Not found' });
}
