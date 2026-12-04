// vite/claimRelayPlugin.ts
import type { IncomingMessage, ServerResponse } from 'node:http';
import { networkInterfaces } from 'node:os';
import type { Plugin, ResolvedConfig } from 'vite';

export interface RelayOrderLine {
  quantity: number;
  itemName: string;
}

export interface RelayOrderSnapshot {
  code: string;
  lines: RelayOrderLine[];
}

export type ClaimOutcome =
  | { status: 'claimed'; order: RelayOrderSnapshot }
  | { status: 'already_claimed'; order: RelayOrderSnapshot }
  | { status: 'not_serving'; code: string };

const ORDER_CODE_RE = /^[A-Z0-9-]{4,16}$/;
const VIRTUAL_ADAPTER_RE =
  /vethernet|wsl|docker|vmware|virtualbox|vbox|hyper-v|tailscale|zerotier|loopback|nordlynx|wireguard|hamachi/i;
const PREFERRED_ADAPTER_RE = /wi-?fi|wireless|wlan|ethernet|en0|en1/i;

export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export interface NetworkCandidate {
  name: string;
  address: string;
}

function scoreCandidate(candidate: NetworkCandidate): number {
  let score = 0;
  if (candidate.address.startsWith('192.168.')) score += 30;
  else if (candidate.address.startsWith('10.')) score += 20;
  else if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(candidate.address)) score += 10;

  if (PREFERRED_ADAPTER_RE.test(candidate.name)) score += 25;
  if (VIRTUAL_ADAPTER_RE.test(candidate.name)) score -= 50;
  return score;
}

export function pickBestLanIps(
  candidates?: NetworkCandidate[],
): string[] {
  const list: NetworkCandidate[] = [];

  if (candidates) {
    list.push(...candidates);
  } else {
    const nets = networkInterfaces();
    for (const [name, entries] of Object.entries(nets)) {
      if (!entries) continue;
      for (const entry of entries) {
        if (entry.family === 'IPv4' && !entry.internal) {
          list.push({ name, address: entry.address });
        }
      }
    }
  }

  return [...list]
    .sort((a, b) => scoreCandidate(b) - scoreCandidate(a))
    .map((item) => item.address);
}

export function createClaimRelayStore() {
  let activeOrder: RelayOrderSnapshot | null = null;
  const claimedOrders = new Map<string, RelayOrderSnapshot>();

  return {
    getActiveOrder(): RelayOrderSnapshot | null {
      return activeOrder;
    },

    setServing(order: RelayOrderSnapshot | null): void {
      if (!order) {
        activeOrder = null;
        return;
      }

      const normalizedCode = order.code.trim().toUpperCase();
      if (!ORDER_CODE_RE.test(normalizedCode)) {
        activeOrder = null;
        return;
      }

      activeOrder = {
        code: normalizedCode,
        lines: order.lines.map((line) => ({
          quantity: line.quantity,
          itemName: line.itemName,
        })),
      };
      // If a code is actively serving, ensure it isn't blocked by an older entry
      claimedOrders.delete(activeOrder.code);
    },

    claimCode(rawCode: string): ClaimOutcome {
      const code = rawCode.trim().toUpperCase();
      if (!ORDER_CODE_RE.test(code)) {
        return { status: 'not_serving', code };
      }

      if (activeOrder && activeOrder.code === code) {
        const claimed = activeOrder;
        activeOrder = null;
        claimedOrders.set(code, claimed);
        // Bound memory for long-running sessions
        if (claimedOrders.size > 100) {
          const oldestKey = claimedOrders.keys().next().value;
          if (oldestKey) claimedOrders.delete(oldestKey);
        }
        return { status: 'claimed', order: claimed };
      }

      const previous = claimedOrders.get(code);
      if (previous) {
        return { status: 'already_claimed', order: previous };
      }

      return { status: 'not_serving', code };
    },
  };
}

export function renderClaimHtml(outcome: ClaimOutcome): string {
  const isSuccess = outcome.status === 'claimed';
  const isAlready = outcome.status === 'already_claimed';

  const badgeBg = isSuccess
    ? '#2d8a4e'
    : isAlready
      ? '#c87f0a'
      : '#b9382c';
  const badgeIcon = isSuccess ? '&#10003;' : isAlready ? '&#10003;' : '!';

  const code =
    outcome.status === 'not_serving' ? outcome.code : outcome.order.code;
  const safeCode = escapeHtml(code || '----');

  const heading = isSuccess
    ? `Order #${safeCode} Claimed!`
    : isAlready
      ? `Order #${safeCode} Already Claimed`
      : `Order #${safeCode} Not Ready`;

  const subtitle = isSuccess
    ? 'Thank you! You may now pick up your order at the counter.'
    : isAlready
      ? 'This order has already been marked as collected.'
      : 'This order is not currently at the front of Now Serving. Please check the kiosk screen.';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${heading}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100dvh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: linear-gradient(135deg, #fff5e1 0%, #f5ece0 100%);
      color: #2b1d12;
    }
    .card {
      width: 100%;
      max-width: 400px;
      background: #ffffff;
      border: 2px solid #dfd3c3;
      border-radius: 24px;
      padding: 32px 24px;
      text-align: center;
      box-shadow: 0 12px 32px rgba(43, 29, 18, 0.1);
    }
    .badge {
      width: 72px;
      height: 72px;
      margin: 0 auto 20px;
      border-radius: 22px;
      background: ${badgeBg};
      color: #ffffff;
      font-size: 36px;
      font-weight: 800;
      line-height: 72px;
    }
    h1 {
      font-size: 24px;
      font-weight: 800;
      letter-spacing: -0.02em;
      margin-bottom: 10px;
    }
    .sub {
      font-size: 15px;
      line-height: 1.5;
      color: #6b5848;
      font-weight: 600;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="badge" aria-hidden="true">${badgeIcon}</div>
    <h1>${heading}</h1>
    <p class="sub">${subtitle}</p>
  </main>
</body>
</html>`;
}

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (chunk: string) => {
      raw += chunk;
      if (raw.length > 64 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

export function claimRelayPlugin(): Plugin {
  let overrideBaseUrl = '';

  return {
    name: 'kiosk-claim-relay',
    apply: 'serve',

    configResolved(config: ResolvedConfig) {
      const envUrl = config.env?.VITE_CLAIM_BASE_URL;
      if (typeof envUrl === 'string' && envUrl.trim().length > 0) {
        overrideBaseUrl = envUrl.trim().replace(/\/+$/, '');
      }
    },

    configureServer(server) {
      // Skip headless Vite instances (such as Vitest workers) that have no HTTP server
      if (!server.httpServer) {
        return;
      }

      const store = createClaimRelayStore();
      const sseClients = new Set<ServerResponse>();

      const broadcastClaim = (code: string) => {
        const payload = `data: ${JSON.stringify({ type: 'claim', code })}\n\n`;
        for (const client of sseClients) {
          client.write(payload);
        }
      };

      const heartbeat = setInterval(() => {
        for (const client of sseClients) {
          client.write(': ping\n\n');
        }
      }, 25_000);
      if (typeof heartbeat === 'object' && 'unref' in heartbeat) {
        heartbeat.unref();
      }

      server.httpServer.once('close', () => {
        clearInterval(heartbeat);
        for (const client of sseClients) {
          client.end();
        }
        sseClients.clear();
      });

      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url ?? '/';
        const pathname = rawUrl.split('?')[0] ?? '/';

        // 1. Relay discovery endpoint
        if (pathname === '/api/claim-relay/info' && req.method === 'GET') {
          const lanIps = pickBestLanIps();
          const port = req.socket.localPort || 5173;
          const baseUrl =
            overrideBaseUrl ||
            (lanIps[0] ? `http://${lanIps[0]}:${port}` : null);

          sendJson(res, 200, {
            available: true,
            baseUrl,
            lanIps,
            port,
          });
          return;
        }

        // 2. Kiosk syncs currently serving front-of-queue order
        if (pathname === '/api/claim-relay/serving' && req.method === 'POST') {
          void readJsonBody(req)
            .then((body) => {
              const payload = body as {
                code?: unknown;
                lines?: unknown;
              };

              if (typeof payload.code !== 'string' || !payload.code.trim()) {
                store.setServing(null);
                sendJson(res, 200, { ok: true, code: null });
                return;
              }

              const rawLines = Array.isArray(payload.lines) ? payload.lines : [];
              const lines: RelayOrderLine[] = rawLines
                .filter(
                  (line): line is { quantity: number; itemName: string } =>
                    typeof line === 'object' &&
                    line !== null &&
                    typeof (line as { quantity?: unknown }).quantity === 'number' &&
                    typeof (line as { itemName?: unknown }).itemName === 'string',
                )
                .map((line) => ({
                  quantity: line.quantity,
                  itemName: line.itemName,
                }));

              store.setServing({ code: payload.code.trim().toUpperCase(), lines });
              sendJson(res, 200, {
                ok: true,
                code: store.getActiveOrder()?.code ?? null,
              });
            })
            .catch(() => {
              sendJson(res, 400, { ok: false, error: 'Invalid JSON payload' });
            });
          return;
        }

        // 3. Server-Sent Events stream for instant kiosk collection
        if (pathname === '/api/claim-relay/events' && req.method === 'GET') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('Connection', 'keep-alive');
          res.write('retry: 2000\n\n');

          sseClients.add(res);
          req.on('close', () => {
            sseClients.delete(res);
          });
          return;
        }

        // 4. Phone-scannable claim endpoint: GET /claim/<CODE>
        const claimMatch = pathname.match(/^\/claim\/([^/]+)\/?$/);
        if (claimMatch && req.method === 'GET') {
          const codeParam = decodeURIComponent(claimMatch[1] ?? '');
          const outcome = store.claimCode(codeParam);

          if (outcome.status === 'claimed') {
            broadcastClaim(outcome.order.code);
          }

          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(renderClaimHtml(outcome));
          return;
        }

        next();
      });
    },
  };
}
