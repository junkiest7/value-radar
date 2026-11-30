import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import type {
  DroppingOddsResponse,
  FixturesResponse,
  MatchDetailResponse,
  RadarResponse,
} from '../types/shared.js';

let baseUrl = '';
let closeServer: () => Promise<void>;

beforeAll(async () => {
  const app = createApp();
  await new Promise<void>((resolve) => {
    const server = app.listen(0, () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      closeServer = () => new Promise<void>((res) => server.close(() => res()));
      resolve();
    });
  });
});

afterAll(async () => {
  if (closeServer) await closeServer();
});

describe('Value Radar HTTP API', () => {
  it('GET /api/health returns ok: true', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean };
    expect(body.ok).toBe(true);
  });

  it('GET /api/fixtures filters by league and search query', async () => {
    const res = await fetch(`${baseUrl}/api/fixtures?league=super_lig&search=osimhen`);
    expect(res.status).toBe(200);
    const data = (await res.json()) as FixturesResponse;
    expect(data.groups).toHaveLength(1);
    expect(data.groups[0].league.code).toBe('super_lig');
    expect(data.groups[0].matches[0].id).toBe('sl-gs-bjk');
  });

  it('GET /api/matches/sl-gs-bjk returns only value opportunities by default and all when showAll=true', async () => {
    const valRes = await fetch(`${baseUrl}/api/matches/sl-gs-bjk?minEdge=5`);
    expect(valRes.status).toBe(200);
    const valData = (await valRes.json()) as MatchDetailResponse;
    expect(valData.showAll).toBe(false);
    expect(valData.opportunities.every((o) => o.isValue)).toBe(true);

    const allRes = await fetch(`${baseUrl}/api/matches/sl-gs-bjk?minEdge=5&showAll=true`);
    const allData = (await allRes.json()) as MatchDetailResponse;
    expect(allData.showAll).toBe(true);
    expect(allData.opportunities.length).toBe(allData.totalComparedCount);
    expect(allData.opportunities.length).toBeGreaterThan(valData.opportunities.length);
  });

  it('GET /api/radar filters by category=player_props and minEdge=20 and sorts by absolute diff by default', async () => {
    const res = await fetch(`${baseUrl}/api/radar?category=player_props&minEdge=20&date=all`);
    expect(res.status).toBe(200);
    const data = (await res.json()) as RadarResponse;
    expect(data.totalCount).toBeGreaterThan(0);
    expect(data.opportunities.every((o) => o.category === 'player_props' && o.valuePct >= 20)).toBe(
      true
    );
    for (let i = 1; i < data.opportunities.length; i++) {
      expect(data.opportunities[i - 1].oddsDiff).toBeGreaterThanOrEqual(
        data.opportunities[i].oddsDiff
      );
    }
  });

  it('GET /api/dropping returns main-market pre-match drops sorted by sharpest European drop', async () => {
    const res = await fetch(`${baseUrl}/api/dropping`);
    expect(res.status).toBe(200);
    const data = (await res.json()) as DroppingOddsResponse;
    expect(data.trackedMatchesCount).toBeGreaterThan(0);
    expect(data.trackedMarketsCount).toBeGreaterThan(0);
    expect(data.items.every((item) => item.category === 'main' || item.category === 'goals')).toBe(
      true
    );
    expect(data.items.every((item) => item.europeChangePct <= -0.5)).toBe(true);
    for (let i = 1; i < data.items.length; i++) {
      expect(data.items[i - 1].europeChangePct).toBeLessThanOrEqual(
        data.items[i].europeChangePct
      );
    }
  });

  it('GET /api/matches/nonexistent returns 404', async () => {
    const res = await fetch(`${baseUrl}/api/matches/does-not-exist`);
    expect(res.status).toBe(404);
  });
});
