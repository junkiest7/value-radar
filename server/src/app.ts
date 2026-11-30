import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import cors from 'cors';
import express from 'express';
import { z } from 'zod';
import { config } from './config.js';
import {
  getDroppingOdds,
  getFixtures,
  getMatchDetail,
  getSystemStatus,
  getValueRadar,
} from './services/radarService.js';
import type { LeagueCode, MarketCategory, ReferenceMode } from './types/shared.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

const leagueEnum = z.enum([
  'all',
  'super_lig',
  'premier_league',
  'la_liga',
  'serie_a',
  'bundesliga',
  'ligue_1',
  'champions_league',
  'europa_league',
  'conference_league',
  'other',
]);

const categoryEnum = z.enum([
  'all',
  'player_props',
  'main',
  'goals',
  'corners_cards',
  'handicap',
]);

const referenceEnum = z.enum(['europeAvg', 'sharp', 'europeMin']);

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(compression());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'value-radar-server',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/status', async (_req, res, next) => {
    try {
      const status = await getSystemStatus();
      res.json(status);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/fixtures', async (req, res, next) => {
    try {
      const parsed = z
        .object({
          date: z.string().optional(),
          league: leagueEnum.default('all'),
          search: z.string().optional(),
          minEdge: z.coerce.number().min(0).max(100).default(config.defaultMinEdgePct),
          reference: referenceEnum.default('europeAvg'),
        })
        .parse(req.query);

      const data = await getFixtures({
        date: parsed.date,
        league: parsed.league as LeagueCode | 'all',
        search: parsed.search,
        minEdge: parsed.minEdge,
        reference: parsed.reference as ReferenceMode,
      });
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/matches/:id', async (req, res, next) => {
    try {
      const parsed = z
        .object({
          minEdge: z.coerce.number().min(0).max(100).default(config.defaultMinEdgePct),
          category: categoryEnum.default('all'),
          reference: referenceEnum.default('europeAvg'),
          showAll: z
            .union([z.literal('true'), z.literal('false')])
            .optional()
            .transform((v) => v === 'true'),
        })
        .parse(req.query);

      const data = await getMatchDetail({
        matchId: req.params.id,
        minEdge: parsed.minEdge,
        category: parsed.category as MarketCategory | 'all',
        reference: parsed.reference as ReferenceMode,
        showAll: Boolean(parsed.showAll),
      });

      if (!data) {
        res.status(404).json({ error: 'Maç bulunamadı' });
        return;
      }
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/radar', async (req, res, next) => {
    try {
      const parsed = z
        .object({
          date: z.string().optional(),
          league: leagueEnum.default('all'),
          category: categoryEnum.default('all'),
          minEdge: z.coerce.number().min(0).max(100).default(config.defaultMinEdgePct),
          reference: referenceEnum.default('europeAvg'),
          sort: z.enum(['diff', 'edge', 'odds', 'kickoff']).default('diff'),
          droppingOnly: z
            .union([z.literal('true'), z.literal('false')])
            .optional()
            .transform((v) => v === 'true'),
        })
        .parse(req.query);

      const data = await getValueRadar({
        date: parsed.date,
        league: parsed.league as LeagueCode | 'all',
        category: parsed.category as MarketCategory | 'all',
        minEdge: parsed.minEdge,
        reference: parsed.reference as ReferenceMode,
        sort: parsed.sort,
        droppingOnly: Boolean(parsed.droppingOnly),
      });
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/dropping', async (_req, res, next) => {
    try {
      const data = await getDroppingOdds();
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  // Derlenmis PWA (mobile/dist-web) mevcutsa ayni sunucudan HTTPS PWA olarak servis et
  const pwaDirCandidates = [
    resolve(__dirname, '../../mobile/dist-web'),
    resolve(__dirname, '../../../mobile/dist-web'),
  ];
  const pwaDir = pwaDirCandidates.find((dir) => existsSync(resolve(dir, 'index.html')));

  if (pwaDir) {
    app.use(
      express.static(pwaDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('sw.js') || filePath.endsWith('manifest.json')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );

    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(resolve(pwaDir, 'index.html'));
    });
  }

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Geçersiz istek parametresi', details: err.flatten() });
      return;
    }
    const message = err instanceof Error ? err.message : 'Sunucu hatası';
    res.status(500).json({ error: message });
  });

  return app;
}
