import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { gameServer } from './src/lib/gameServer.ts';
import type { EWalletProvider, RedeemTierId } from './src/types/game.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/security/verify-device', (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const uid = typeof body.uid === 'string' ? body.uid : '';
    const deviceHash = typeof body.deviceHash === 'string' ? body.deviceHash : '';
    const dualAppReasons = Array.isArray(body.dualAppReasons)
      ? body.dualAppReasons.filter((r: unknown): r is string => typeof r === 'string')
      : [];

    if (!uid || !deviceHash) {
      res.status(400).json({ error: 'uid dan deviceHash wajib diisi.' });
      return;
    }

    res.json(gameServer.verifyDevice({ uid, deviceHash, dualAppReasons }));
  });

  app.post('/api/game/claim-milestone-coins', (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const result = gameServer.claimMilestoneCoins({
      uid: typeof body.uid === 'string' ? body.uid : 'guest_player',
      level: Number(body.level || 1),
      milestoneCount: Number(body.milestoneCount || 0),
      runId: typeof body.runId === 'string' ? body.runId : 'default_run',
    });
    if (!result.valid) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  app.post('/api/ads/reward', (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const adType =
      body.adType === 'rewarded_life' || body.adType === 'rewarded_coins'
        ? body.adType
        : 'interstitial';
    const result = gameServer.claimAdReward({
      uid: typeof body.uid === 'string' ? body.uid : 'guest_player',
      adType,
    });
    if (!result.valid) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  app.post('/api/ads/impression', (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const format =
      body.format === 'interstitial' || body.format === 'rewarded_video'
        ? body.format
        : 'banner';
    const summary = gameServer.recordAdImpression({
      uid: typeof body.uid === 'string' ? body.uid : 'guest_player',
      format,
      network: typeof body.network === 'string' ? body.network : 'AdMob',
    });
    res.json(summary);
  });

  app.get('/api/ads/stats', (_req, res) => {
    res.json(gameServer.getMonetizationSummary());
  });

  app.post('/api/game/validate-level-clear', (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const result = gameServer.validateLevelClear({
      uid: typeof body.uid === 'string' ? body.uid : 'guest_player',
      level: Number(body.level || 1),
      vehiclesCleared: Number(body.vehiclesCleared || 0),
      elapsedMs: Number(body.elapsedMs || 0),
      mistakes: Number(body.mistakes || 0),
    });
    if (!result.valid) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  app.post('/api/game/redeem', (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const result = gameServer.validateRedemption({
      uid: typeof body.uid === 'string' ? body.uid : '',
      ewallet: (body.ewallet === 'OVO' ? 'OVO' : 'DANA') as EWalletProvider,
      phoneNumber: typeof body.phoneNumber === 'string' ? body.phoneNumber : '',
      tierId: (body.tierId === '50k' || body.tierId === '100k' ? body.tierId : '30k') as RedeemTierId,
      currentCoins: Number(body.currentCoins || 0),
    });
    if (!result.valid) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  const normalizeFingerprint = (raw: string): string | null => {
    const cleaned = raw
      .trim()
      .replace(/^sha256\s*fingerprint\s*=\s*/i, '')
      .replace(/^sha256:\s*/i, '')
      .replace(/[\s-]/g, '')
      .toUpperCase();
    const hexOnly = cleaned.replace(/:/g, '');
    if (!/^[0-9A-F]{64}$/.test(hexOnly)) return null;
    return hexOnly.match(/.{2}/g)?.join(':') || null;
  };

  const readCurrentAssetLinks = () => {
    const envPackage = process.env.ANDROID_PACKAGE_NAME?.trim();
    const envFingerprints = process.env.ANDROID_SHA256_FINGERPRINTS
      ? process.env.ANDROID_SHA256_FINGERPRINTS.split(',')
          .map(normalizeFingerprint)
          .filter((v): v is string => Boolean(v))
      : [];

    if (envFingerprints.length > 0) {
      return [
        {
          relation: ['delegate_permission/common.handle_all_urls'],
          target: {
            namespace: 'android_app',
            package_name: envPackage || 'id.parkirnusantara.bus3d',
            sha256_cert_fingerprints: envFingerprints,
          },
        },
      ];
    }

    const publicFile = path.join(__dirname, 'public', '.well-known', 'assetlinks.json');
    if (fs.existsSync(publicFile)) {
      try {
        return JSON.parse(fs.readFileSync(publicFile, 'utf-8'));
      } catch {
        // Fallback below
      }
    }
    return [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: envPackage || 'id.parkirnusantara.bus3d',
          sha256_cert_fingerprints: [],
        },
      },
    ];
  };

  app.get('/.well-known/assetlinks.json', (_req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-cache');
    res.send(JSON.stringify(readCurrentAssetLinks(), null, 2));
  });

  app.get('/api/pwa/assetlinks', (_req, res) => {
    res.json(readCurrentAssetLinks());
  });

  app.post('/api/pwa/assetlinks', (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const pkg = typeof body.packageName === 'string' ? body.packageName.trim() : '';
    const rawList: string[] = Array.isArray(body.fingerprints)
      ? body.fingerprints.filter((f: unknown): f is string => typeof f === 'string')
      : typeof body.fingerprints === 'string'
      ? body.fingerprints.split(/[\n,;]+/)
      : [];

    if (!/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(pkg)) {
      res.status(400).json({ error: 'Format Package Name Android tidak valid (contoh: id.parkirnusantara.bus3d).' });
      return;
    }

    const normalized = Array.from(
      new Set(rawList.map(normalizeFingerprint).filter((v): v is string => Boolean(v)))
    );
    if (normalized.length === 0) {
      res.status(400).json({ error: 'Masukkan minimal 1 SHA-256 fingerprint yang valid (64 karakter hex).' });
      return;
    }

    const payload = [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: pkg,
          sha256_cert_fingerprints: normalized,
        },
      },
    ];
    const jsonText = JSON.stringify(payload, null, 2) + '\n';

    const targets = [path.join(__dirname, 'public', '.well-known', 'assetlinks.json')];
    const distDir = path.join(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      targets.push(path.join(distDir, '.well-known', 'assetlinks.json'));
    }
    const androidResRaw = path.join(__dirname, 'android', 'app', 'src', 'main', 'res', 'raw');
    if (fs.existsSync(path.join(__dirname, 'android', 'app', 'src', 'main'))) {
      targets.push(path.join(androidResRaw, 'assetlinks.json'));
      targets.push(
        path.join(
          __dirname,
          'android',
          'app',
          'src',
          'main',
          'assets',
          'public',
          '.well-known',
          'assetlinks.json'
        )
      );
    }

    for (const filePath of targets) {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, jsonText, 'utf-8');
    }

    res.json({
      ok: true,
      url: '/.well-known/assetlinks.json',
      assetlinks: payload,
    });
  });

  const httpServer = http.createServer(app);

  if (IS_PROD) {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    app.get(/^\/(sw|registerSW)\.js$/, (_req, res, next) => {
      const distFile = path.join(__dirname, 'dist', _req.path);
      const fallbackFile = path.join(__dirname, 'public', 'sw-push-sync.js');
      const target = fs.existsSync(distFile) ? distFile : _req.path === '/sw.js' ? fallbackFile : null;
      if (target && fs.existsSync(target)) {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Service-Worker-Allowed', '/');
        res.sendFile(target);
        return;
      }
      next();
    });
    app.get(/^\/workbox-[^/]+\.js$/, (_req, res, next) => {
      const distFile = path.join(__dirname, 'dist', _req.path);
      if (fs.existsSync(distFile)) {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.sendFile(distFile);
        return;
      }
      next();
    });

    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Parkir Nusantara 3D server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Parkir Nusantara 3D server:', err);
  process.exit(1);
});
