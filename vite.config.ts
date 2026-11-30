import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { pathAndQuery, PayloadTooLarge, pickRequestHeaders, proxySupabase, readIncomingBody, writeProxyResult } from './server/supabaseProxy.ts';
import { askSophie, type ClaudeTurn } from './server/claudeAide.ts';
import { synthesizeSpeech } from './server/speech.ts';
import { callerAllowed, readText, sendTelegramMessage } from './server/telegram.ts';

function telegramDevApi(): Plugin {
  return {
    name: 'arvis-telegram-dev',
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.root, '');
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) process.env[key] = value;
      }
      server.middlewares.use('/api/telegram', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false }));
          return;
        }
        const chunks: Buffer[] = [];
        req.on('data', (chunk: Buffer | string) => {
          chunks.push(Buffer.from(chunk));
        });
        req.on('end', () => {
          void (async () => {
            try {
              const raw = Buffer.concat(chunks).toString('utf8');
              if (raw.length > 4000) {
                res.statusCode = 413;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ ok: false }));
                return;
              }
              const header = req.headers.authorization;
              const authorization = Array.isArray(header) ? header[0] : header;
              if (!(await callerAllowed(authorization))) {
                res.statusCode = 401;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ ok: false }));
                return;
              }
              const result = await sendTelegramMessage(readText(raw));
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(result));
            } catch {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: false }));
            }
          })();
        });
      });
      server.middlewares.use('/api/speech', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false }));
          return;
        }
        const chunks: Buffer[] = [];
        req.on('data', (chunk: Buffer | string) => {
          chunks.push(Buffer.from(chunk));
        });
        req.on('end', () => {
          void (async () => {
            try {
              const raw = Buffer.concat(chunks).toString('utf8');
              const body: unknown = JSON.parse(raw);
              const text = body && typeof body === 'object' && typeof (body as { text?: unknown }).text === 'string' ? (body as { text: string }).text : '';
              const audio = await synthesizeSpeech(text);
              res.statusCode = 200;
              res.setHeader('Content-Type', 'audio/mpeg');
              res.setHeader('Cache-Control', 'no-store');
              res.end(audio);
            } catch {
              res.statusCode = 502;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: false }));
            }
          })();
        });
      });
      server.middlewares.use('/api/claude', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ available: false }));
          return;
        }
        const chunks: Buffer[] = [];
        req.on('data', (chunk: Buffer | string) => {
          chunks.push(Buffer.from(chunk));
        });
        req.on('end', () => {
          void (async () => {
            try {
              const raw = Buffer.concat(chunks).toString('utf8');
              const body: unknown = JSON.parse(raw);
              const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
              const command = typeof record.command === 'string' ? record.command.trim() : '';
              const board = typeof record.board === 'string' ? record.board : '';
              const name = typeof record.name === 'string' && record.name.trim() ? record.name.trim() : 'Sir';
              const history = Array.isArray(record.history)
                ? record.history
                    .map((turn) => {
                      if (!turn || typeof turn !== 'object') return null;
                      const item = turn as Record<string, unknown>;
                      if ((item.role !== 'user' && item.role !== 'assistant') || typeof item.content !== 'string') return null;
                      return { role: item.role, content: item.content } satisfies ClaudeTurn;
                    })
                    .filter((turn) => turn !== null)
                : [];
              if (!command) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ available: false, message: 'Missing command.' }));
                return;
              }
              const advice = await askSophie(command, board, history, name);
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(advice));
            } catch (error) {
              const message = error instanceof Error ? error.message.replace(/\s+/g, ' ').trim().slice(0, 180) : 'Claude is not ready.';
              res.statusCode = 503;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ available: false, message }));
            }
          })();
        });
      });
      server.middlewares.use('/api/supabase', (req, res) => {
        void (async () => {
          const targetPath = pathAndQuery(req.url);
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
        })();
      });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    telegramDevApi(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'A.R.V.I.S. // Daily Command Center',
        short_name: 'A.R.V.I.S.',
        description: 'Tactical daily task, habit, and reminder command center.',
        theme_color: '#05080f',
        background_color: '#05080f',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        lang: 'en',
        categories: ['productivity', 'utilities'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        importScripts: ['/reminder-sw.js'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-stylesheets',
              expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
});
