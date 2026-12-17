import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const base = process.env.VITE_BASE || '/Sadaqah.Jariyah/';

interface HiddenMetricsRecord {
  version: number;
  views: number;
  dedications: number;
  duas: number;
  tasbeehs: number;
  surahsRead: number;
  khatmahParts: number;
  haramainVisits: number;
  ameenClicks: number;
  lastUpdated: string;
  recentActivity: Array<{
    event: string;
    label: string;
    amount: number;
    at: string;
  }>;
}

const DEFAULT_METRICS: HiddenMetricsRecord = {
  version: 1,
  views: 0,
  dedications: 0,
  duas: 0,
  tasbeehs: 0,
  surahsRead: 0,
  khatmahParts: 0,
  haramainVisits: 0,
  ameenClicks: 0,
  lastUpdated: new Date().toISOString(),
  recentActivity: [],
};

const ALLOWED_EVENTS = new Set([
  'view',
  'dedication',
  'dua',
  'tasbeeh',
  'surah',
  'khatmah',
  'haramain',
  'ameen',
]);

function sanitizePlainLabel(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[<>&"'`]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, 96);
}

function sadaqahHiddenMetricsPlugin(): Plugin {
  const projectRoot = path.resolve(process.cwd());
  const metricsPath = path.resolve(projectRoot, '.sadaqah-metrics.json');
  const tempPath = path.resolve(projectRoot, '.sadaqah-metrics.json.tmp');

  // Ensure strictly confined within project root
  if (!metricsPath.startsWith(projectRoot + path.sep) || !tempPath.startsWith(projectRoot + path.sep)) {
    throw new Error('Metrics path confinement check failed');
  }

  let writeChain = Promise.resolve();

  const readMetricsSafe = (): HiddenMetricsRecord => {
    try {
      if (!fs.existsSync(metricsPath)) {
        fs.writeFileSync(metricsPath, JSON.stringify(DEFAULT_METRICS, null, 2) + '\n', 'utf8');
        return { ...DEFAULT_METRICS, recentActivity: [] };
      }
      const raw = fs.readFileSync(metricsPath, 'utf8');
      const parsed = JSON.parse(raw);
      return {
        version: 1,
        views: typeof parsed.views === 'number' && parsed.views >= 0 ? Math.floor(parsed.views) : 0,
        dedications: typeof parsed.dedications === 'number' && parsed.dedications >= 0 ? Math.floor(parsed.dedications) : 0,
        duas: typeof parsed.duas === 'number' && parsed.duas >= 0 ? Math.floor(parsed.duas) : 0,
        tasbeehs: typeof parsed.tasbeehs === 'number' && parsed.tasbeehs >= 0 ? Math.floor(parsed.tasbeehs) : 0,
        surahsRead: typeof parsed.surahsRead === 'number' && parsed.surahsRead >= 0 ? Math.floor(parsed.surahsRead) : 0,
        khatmahParts: typeof parsed.khatmahParts === 'number' && parsed.khatmahParts >= 0 ? Math.floor(parsed.khatmahParts) : 0,
        haramainVisits: typeof parsed.haramainVisits === 'number' && parsed.haramainVisits >= 0 ? Math.floor(parsed.haramainVisits) : 0,
        ameenClicks: typeof parsed.ameenClicks === 'number' && parsed.ameenClicks >= 0 ? Math.floor(parsed.ameenClicks) : 0,
        lastUpdated: typeof parsed.lastUpdated === 'string' ? parsed.lastUpdated : new Date().toISOString(),
        recentActivity: Array.isArray(parsed.recentActivity) ? parsed.recentActivity.slice(0, 15) : [],
      };
    } catch {
      return { ...DEFAULT_METRICS, recentActivity: [] };
    }
  };

  const writeMetricsAtomic = async (data: HiddenMetricsRecord): Promise<void> => {
    const serialized = JSON.stringify(data, null, 2) + '\n';
    await fs.promises.writeFile(tempPath, serialized, 'utf8');
    await fs.promises.rename(tempPath, metricsPath);
  };

  const attachMiddleware = (middlewares: any) => {
    const normalizedBase = base.endsWith('/') ? base : `${base}/`;
    const validPaths = new Set(['/api/metrics', `${normalizedBase}api/metrics`]);

    middlewares.use((req: any, res: any, next: any) => {
      const reqUrl = (req.url || '').split('?')[0];
      if (!validPaths.has(reqUrl)) {
        return next();
      }

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');

      if (req.method === 'GET') {
        const current = readMetricsSafe();
        res.statusCode = 200;
        res.end(JSON.stringify(current));
        return;
      }

      if (req.method === 'POST') {
        let body = '';
        let exceeded = false;
        req.on('data', (chunk: Buffer) => {
          if (exceeded) return;
          body += chunk.toString('utf8');
          if (body.length > 2048) {
            exceeded = true;
            res.statusCode = 413;
            res.end(JSON.stringify({ error: 'Payload too large' }));
          }
        });

        req.on('end', () => {
          if (exceeded) return;
          let payload: any;
          try {
            payload = JSON.parse(body || '{}');
          } catch {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Invalid JSON payload' }));
            return;
          }

          const event = typeof payload.event === 'string' ? payload.event : '';
          if (!ALLOWED_EVENTS.has(event)) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Unsupported metric event' }));
            return;
          }

          const rawAmount = Number(payload.amount ?? 1);
          const amount = Number.isFinite(rawAmount) ? Math.min(500, Math.max(1, Math.floor(rawAmount))) : 1;
          const label = sanitizePlainLabel(payload.label);

          writeChain = writeChain
            .then(async () => {
              const current = readMetricsSafe();
              if (event === 'view') current.views += amount;
              if (event === 'dedication') current.dedications += amount;
              if (event === 'dua') {
                current.duas += amount;
                current.dedications += amount;
              }
              if (event === 'tasbeeh') current.tasbeehs += amount;
              if (event === 'surah') current.surahsRead += amount;
              if (event === 'khatmah') current.khatmahParts += amount;
              if (event === 'haramain') current.haramainVisits += amount;
              if (event === 'ameen') {
                current.ameenClicks += amount;
                current.duas += amount;
                current.dedications += amount;
              }

              const nowIso = new Date().toISOString();
              current.lastUpdated = nowIso;

              if (label && event !== 'view') {
                current.recentActivity.unshift({
                  event,
                  label,
                  amount,
                  at: nowIso,
                });
                current.recentActivity = current.recentActivity.slice(0, 15);
              }

              await writeMetricsAtomic(current);
              res.statusCode = 200;
              res.end(JSON.stringify(current));
            })
            .catch(() => {
              if (!res.writableEnded) {
                res.statusCode = 500;
                res.end(JSON.stringify({ error: 'Failed to update metrics' }));
              }
            });
        });
        return;
      }

      res.statusCode = 405;
      res.end(JSON.stringify({ error: 'Method not allowed' }));
    });
  };

  return {
    name: 'sadaqah-hidden-metrics-plugin',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

export default defineConfig(() => {
  return {
    base,
    plugins: [
      sadaqahHiddenMetricsPlugin(),
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'icon.svg', 'sw-notifications.js'],
        manifest: {
          id: base,
          name: 'صدقة جارية - عائلة الشهاوي',
          short_name: 'عائلة الشهاوي',
          description: 'منصة إسلامية قرآنية جامعة كصدقة جارية - عائلة الشهاوي، تضم المصحف الشريف والتلاوات والأذكار والسبحة والمواقيت وبث الحرمين.',
          theme_color: '#12141A',
          background_color: '#12141A',
          display: 'standalone',
          orientation: 'portrait',
          start_url: base,
          scope: base,
          dir: 'rtl',
          lang: 'ar',
          icons: [
            {
              src: `${base}pwa-192x192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${base}pwa-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${base}pwa-maskable-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,json}'],
          importScripts: ['./sw-notifications.js'],
          navigateFallback: `${base}index.html`,
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/api\.aladhan\.com\/v1\/.*/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'aladhan-prayer-times-cache',
                networkTimeoutSeconds: 6,
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 7,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/api\.alquran\.cloud\/v1\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'quran-api-cache',
                expiration: {
                  maxEntries: 200,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/gh\/GovarJabbar\/Quran-PNG.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'quran-pages-cache',
                expiration: {
                  maxEntries: 650,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/(raw\.githubusercontent\.com|android\.quran\.com)\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'quran-images-fallback-cache',
                expiration: {
                  maxEntries: 200,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/(everyayah\.com|cdn\.islamic\.network|server\d+\.mp3quran\.net)\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'quran-audio-cache',
                expiration: {
                  maxEntries: 80,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'classic',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(process.cwd(), '.'),
      },
    },
    build: {
      chunkSizeWarningLimit: 1500,
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch:
        process.env.DISABLE_HMR === 'true'
          ? null
          : {
              ignored: ['**/.sadaqah-metrics.json*'],
            },
    },
  };
});
