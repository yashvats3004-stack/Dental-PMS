import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';
import { createApiApp } from './server/createApiApp.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = createApiApp({ enableCompression: true });
  const httpServer = http.createServer(app);
  const PORT = 3000;

  const legalBaseDir = path.resolve(
    __dirname,
    process.env.NODE_ENV === 'production' ? 'dist' : 'public'
  );
  const serveLegalPage = (filename: string) => (_req: express.Request, res: express.Response) => {
    const filePath = path.join(legalBaseDir, filename);
    if (fs.existsSync(filePath)) {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.sendFile(filePath);
    } else {
      res.status(404).send('Legal document not found.');
    }
  };
  app.get(['/privacy-policy', '/privacy-policy/'], serveLegalPage('privacy-policy.html'));
  app.get(['/terms', '/terms/'], serveLegalPage('terms.html'));

  if (process.env.NODE_ENV !== 'production') {
    const vitePromise = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: {
          middlewareMode: true,
          allowedHosts: true,
          ws: { server: httpServer },
          hmr: process.env.DISABLE_HMR !== 'true',
        },
        appType: 'spa',
      })
    );

    vitePromise.catch((err) => {
      console.error('Failed to initialize Vite dev middleware:', err);
    });

    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const gzipStaticCache = new Map<string, { raw: Buffer; gz: Buffer; mime: string }>();
    const MIME_BY_EXT: Record<string, string> = {
      '.js': 'application/javascript; charset=utf-8',
      '.mjs': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.html': 'text/html; charset=utf-8',
      '.svg': 'image/svg+xml; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.webmanifest': 'application/manifest+json; charset=utf-8',
    };

    // Serve gzipped text/JS/CSS assets in production with appropriate cache lifetimes
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      const reqPath = decodeURIComponent(req.path || '/');
      if (reqPath.startsWith('/api/')) {
        next();
        return;
      }
      const ext = path.extname(reqPath).toLowerCase();
      const mime = MIME_BY_EXT[ext];
      if (!mime) {
        next();
        return;
      }
      const fullPath = path.resolve(distDir, `.${reqPath}`);
      if (!fullPath.startsWith(distDir) || !fs.existsSync(fullPath)) {
        next();
        return;
      }
      const stat = fs.statSync(fullPath);
      if (!stat.isFile() || stat.size > 4 * 1024 * 1024) {
        next();
        return;
      }

      let cached = gzipStaticCache.get(fullPath);
      if (!cached) {
        const raw = fs.readFileSync(fullPath);
        const gz = zlib.gzipSync(raw, { level: 6 });
        cached = { raw, gz, mime };
        gzipStaticCache.set(fullPath, cached);
      }

      const isHashedAsset = reqPath.startsWith('/assets/');
      res.setHeader(
        'Cache-Control',
        isHashedAsset ? 'public, max-age=31536000, immutable' : 'no-cache, must-revalidate'
      );
      res.setHeader('Content-Type', cached.mime);
      res.setHeader('Vary', 'Accept-Encoding');

      const acceptEncoding = String(req.headers['accept-encoding'] || '');
      if (/\bgzip\b/i.test(acceptEncoding) && cached.gz.length < cached.raw.length) {
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Content-Length', String(cached.gz.length));
        res.end(req.method === 'HEAD' ? undefined : cached.gz);
        return;
      }

      res.setHeader('Content-Length', String(cached.raw.length));
      res.end(req.method === 'HEAD' ? undefined : cached.raw);
    });

    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'no-cache, must-revalidate');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`DentFlow PMS server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
