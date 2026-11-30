import { config } from '../config.js';
import { buildCanonicalMarketKey } from '../engine/normalize.js';
import type { IddaaLiveEvent } from './types.js';

interface IddaaCache {
  events: IddaaLiveEvent[];
  fetchedAt: number;
  status: 'live' | 'fallback_demo';
  note?: string;
}

let cache: IddaaCache | null = null;

/**
 * iddaa.com merkezi bulten JSON beslemesine baglanmayi dener.
 * Cloudflare / yurtdisi IP kisiti veya ag hatasi durumunda temizce fallback durumuna gecer.
 */
export async function fetchIddaaLiveEvents(): Promise<{
  events: IddaaLiveEvent[];
  status: 'live' | 'fallback_demo';
  lastSyncAt: string;
  note?: string;
}> {
  const now = Date.now();
  if (cache && now - cache.fetchedAt < config.oddsCacheTtlMs) {
    return {
      events: cache.events,
      status: cache.status,
      lastSyncAt: new Date(cache.fetchedAt).toISOString(),
      note: cache.note,
    };
  }

  if (!config.iddaaLiveEnabled) {
    const note = 'IDDAA_LIVE_ENABLED=false — İddaa bülteni simülasyon modunda.';
    cache = { events: [], fetchedAt: now, status: 'fallback_demo', note };
    return { events: [], status: 'fallback_demo', lastSyncAt: new Date(now).toISOString(), note };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    const res = await fetch(
      'https://sportsbookv2.iddaa.com/sportsbook/events?st=1&type=0&version=0',
      {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) ValueRadar/1.0',
          Origin: 'https://www.iddaa.com',
          Referer: 'https://www.iddaa.com/',
        },
        signal: controller.signal,
      }
    );
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const payload = (await res.json()) as {
      data?: { events?: Array<Record<string, unknown>> };
    };
    const rawEvents = payload?.data?.events ?? [];
    if (!Array.isArray(rawEvents) || rawEvents.length === 0) {
      throw new Error('Boş bülten yanıtı');
    }

    const parsed: IddaaLiveEvent[] = rawEvents
      .map((ev) => parseIddaaEvent(ev))
      .filter((e): e is IddaaLiveEvent => e !== null);

    cache = {
      events: parsed,
      fetchedAt: now,
      status: parsed.length > 0 ? 'live' : 'fallback_demo',
      note:
        parsed.length > 0
          ? `iddaa.com canlı bülten (${parsed.length} maç) senkronize edildi.`
          : 'Canlı bültende eşleşen futbol maçı bulunamadı, demo veriye geçildi.',
    };

    return {
      events: cache.events,
      status: cache.status,
      lastSyncAt: new Date(now).toISOString(),
      note: cache.note,
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Bilinmeyen hata';
    const note = `İddaa canlı besleme erişilemedi (${reason}); gerçekçi İddaa simülasyon katmanı aktif.`;
    cache = { events: [], fetchedAt: now, status: 'fallback_demo', note };
    return {
      events: [],
      status: 'fallback_demo',
      lastSyncAt: new Date(now).toISOString(),
      note,
    };
  }
}

function parseIddaaEvent(ev: Record<string, unknown>): IddaaLiveEvent | null {
  const homeTeam = String(ev.hn ?? ev.homeTeam ?? '').trim();
  const awayTeam = String(ev.an ?? ev.awayTeam ?? '').trim();
  const eventId = String(ev.i ?? ev.id ?? '');
  if (!homeTeam || !awayTeam || !eventId) return null;

  const epochSec = Number(ev.d ?? ev.date ?? 0);
  const kickoffAt =
    epochSec > 1_000_000_000
      ? new Date(epochSec * 1000).toISOString()
      : new Date().toISOString();

  const markets: IddaaLiveEvent['markets'] = [];
  const rawMarkets = Array.isArray(ev.m) ? (ev.m as Array<Record<string, unknown>>) : [];

  for (const m of rawMarkets) {
    const marketTypeId = Number(m.t ?? 0);
    const sov = m.sov !== undefined ? Number(m.sov) : undefined;
    const outcomes = Array.isArray(m.o) ? (m.o as Array<Record<string, unknown>>) : [];

    // Iddaa temel market tipleri: 1 = Mac Sonucu (1-X-2), 2 = 2.5 Alt/Ust, 89 = KG Var/Yok
    if (marketTypeId === 1) {
      for (const o of outcomes) {
        const no = Number(o.no ?? 0);
        const odd = Number(o.odd ?? 0);
        if (odd <= 1.01) continue;
        const map: Record<number, { sel: string; label: string }> = {
          1: { sel: 'home', label: `${homeTeam} Kazanır (MS 1)` },
          2: { sel: 'draw', label: 'Beraberlik (MS X)' },
          3: { sel: 'away', label: `${awayTeam} Kazanır (MS 2)` },
        };
        const hit = map[no];
        if (!hit) continue;
        markets.push({
          canonicalKey: buildCanonicalMarketKey({ marketType: 'h2h', selection: hit.sel }),
          category: 'main',
          marketKey: 'h2h',
          marketLabelTr: 'Maç Sonucu',
          selectionLabelTr: hit.label,
          odds: odd,
        });
      }
    } else if (marketTypeId === 2 && sov) {
      for (const o of outcomes) {
        const no = Number(o.no ?? 0);
        const odd = Number(o.odd ?? 0);
        if (odd <= 1.01) continue;
        const isOver = no === 2;
        markets.push({
          canonicalKey: buildCanonicalMarketKey({
            marketType: 'totals',
            line: sov,
            selection: isOver ? 'over' : 'under',
          }),
          category: 'goals',
          marketKey: 'totals',
          marketLabelTr: `Toplam Gol ${sov}`,
          selectionLabelTr: `${sov} ${isOver ? 'Üst' : 'Alt'}`,
          line: sov,
          odds: odd,
        });
      }
    } else if (marketTypeId === 89) {
      for (const o of outcomes) {
        const no = Number(o.no ?? 0);
        const odd = Number(o.odd ?? 0);
        if (odd <= 1.01) continue;
        const isYes = no === 1;
        markets.push({
          canonicalKey: buildCanonicalMarketKey({
            marketType: 'btts',
            selection: isYes ? 'yes' : 'no',
          }),
          category: 'goals',
          marketKey: 'btts',
          marketLabelTr: 'Karşılıklı Gol',
          selectionLabelTr: isYes ? 'KG Var' : 'KG Yok',
          odds: odd,
        });
      }
    }
  }

  return {
    eventId,
    code: String(ev.c ?? eventId.slice(-4)),
    homeTeam,
    awayTeam,
    kickoffAt,
    isLive: Boolean(ev.il ?? false),
    markets,
  };
}
