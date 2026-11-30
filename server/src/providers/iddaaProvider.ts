import { config } from '../config.js';
import {
  buildCanonicalMarketKey,
  formatPlayerPropLabelTr,
  normalizeText,
  parseIddaaPlayerSelection,
} from '../engine/normalize.js';
import type { IddaaLiveEvent } from './types.js';

interface IddaaCache {
  events: IddaaLiveEvent[];
  fetchedAt: number;
  status: 'live' | 'fallback_demo';
  note?: string;
}

const HEADERS = {
  Accept: 'application/json',
  'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) ValueRadar/1.0',
  Origin: 'https://www.iddaa.com',
  Referer: 'https://www.iddaa.com/',
};

let cache: IddaaCache | null = null;
let inFlightFetch: Promise<{
  events: IddaaLiveEvent[];
  status: 'live' | 'fallback_demo';
  lastSyncAt: string;
  note?: string;
}> | null = null;
const detailCache = new Map<string, { markets: IddaaLiveEvent['markets']; fetchedAt: number }>();

/**
 * iddaa.com merkezi bulten JSON beslemesine (mac oncesi type=0) baglanir.
 * Not: `ev.il` alani "canli bahise acik mi" demektir; macin gercekten canli olmasi
 * `ev.s === 1` (status === 1) ile belirlenir. `type=0` bulteni baslamamis maclardir.
 */
export async function fetchIddaaLiveEvents(): Promise<{
  events: IddaaLiveEvent[];
  status: 'live' | 'fallback_demo';
  lastSyncAt: string;
  note?: string;
}> {
  const now = Date.now();
  const effectiveTtl = cache?.status === 'live' ? config.oddsCacheTtlMs : 15_000;
  if (cache && now - cache.fetchedAt < effectiveTtl) {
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

  if (inFlightFetch) {
    return inFlightFetch;
  }

  const promise = (async (): Promise<{
    events: IddaaLiveEvent[];
    status: 'live' | 'fallback_demo';
    lastSyncAt: string;
    note?: string;
  }> => {
    let lastErr: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(
          'https://sportsbookv2.iddaa.com/sportsbook/events?st=1&type=0&version=0',
          {
            headers: HEADERS,
            signal: AbortSignal.timeout(10000),
          }
        );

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

        const syncedAt = Date.now();
        cache = {
          events: parsed,
          fetchedAt: syncedAt,
          status: parsed.length > 0 ? 'live' : 'fallback_demo',
          note:
            parsed.length > 0
              ? `iddaa.com canlı bülten (${parsed.length} maç) senkronize edildi.`
              : 'Canlı bültende eşleşen futbol maçı bulunamadı, demo veriye geçildi.',
        };

        return {
          events: cache.events,
          status: cache.status,
          lastSyncAt: new Date(syncedAt).toISOString(),
          note: cache.note,
        };
      } catch (err) {
        lastErr = err;
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 400));
        }
      }
    }

    // Onceden basarili canli cache varsa kisa kesintide onu koru (15 dk'ya kadar)
    if (cache && cache.status === 'live' && Date.now() - cache.fetchedAt < 15 * 60 * 1000) {
      return {
        events: cache.events,
        status: cache.status,
        lastSyncAt: new Date(cache.fetchedAt).toISOString(),
        note: cache.note,
      };
    }
    const reason = lastErr instanceof Error ? lastErr.message : 'Bilinmeyen hata';
    const failedAt = Date.now();
    const note = `İddaa canlı besleme erişilemedi (${reason}); gerçekçi İddaa simülasyon katmanı aktif.`;
    cache = { events: [], fetchedAt: failedAt, status: 'fallback_demo', note };
    return {
      events: [],
      status: 'fallback_demo' as const,
      lastSyncAt: new Date(failedAt).toISOString(),
      note,
    };
  })().finally(() => {
    inFlightFetch = null;
  });

  inFlightFetch = promise;
  return promise;
}

/**
 * Tekil mac detayindaki tum marketleri (100+ market: oyuncu sut, isabetli sut, gol,
 * asist, kart, korner, tum alt/ust cizgileri) on-demand ceker.
 */
export async function fetchIddaaEventDetailMarkets(
  eventId: string,
  homeTeam: string,
  awayTeam: string
): Promise<IddaaLiveEvent['markets']> {
  if (!config.iddaaLiveEnabled || !eventId) return [];

  const cached = detailCache.get(eventId);
  if (cached && Date.now() - cached.fetchedAt < config.oddsCacheTtlMs) {
    return cached.markets;
  }

  try {
    const res = await fetch(
      `https://sportsbookv2.iddaa.com/sportsbook/event/${encodeURIComponent(eventId)}`,
      {
        headers: HEADERS,
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!res.ok) return [];

    const payload = (await res.json()) as {
      data?: { m?: Array<Record<string, unknown>> };
    };
    const rawMarkets = payload?.data?.m ?? [];
    if (!Array.isArray(rawMarkets) || rawMarkets.length === 0) return [];

    const parsed = parseIddaaMarkets(rawMarkets, homeTeam, awayTeam);
    if (detailCache.size >= 60) {
      const oldestKey = detailCache.keys().next().value;
      if (oldestKey) detailCache.delete(oldestKey);
    }
    detailCache.set(eventId, { markets: parsed, fetchedAt: Date.now() });
    return parsed;
  } catch {
    return [];
  }
}

export function parseIddaaEvent(ev: Record<string, unknown>): IddaaLiveEvent | null {
  const homeTeam = String(ev.hn ?? ev.homeTeam ?? '').trim();
  const awayTeam = String(ev.an ?? ev.awayTeam ?? '').trim();
  const eventId = String(ev.i ?? ev.id ?? '');
  if (!homeTeam || !awayTeam || !eventId) return null;

  // Sadece futbol (sid === 1)
  if (ev.sid !== undefined && Number(ev.sid) !== 1) return null;

  const epochSec = Number(ev.d ?? ev.date ?? 0);
  const kickoffMs = epochSec > 1_000_000_000 ? epochSec * 1000 : Date.now();
  const kickoffAt = new Date(kickoffMs).toISOString();

  // Gercek canlilik: ev.s === 1 (baslamis) ve baslama saati gecmis olmalidir.
  // NOT: ev.il yalnizca "canliya acilacak mi" bayragidir, macin basladigi anlamina gelmez!
  const eventStatus = Number(ev.s ?? 0);
  const isLive = eventStatus === 1 && kickoffMs <= Date.now();

  const rawMarkets = Array.isArray(ev.m) ? (ev.m as Array<Record<string, unknown>>) : [];
  const markets = parseIddaaMarkets(rawMarkets, homeTeam, awayTeam);

  return {
    eventId,
    code: String(ev.c ?? eventId.slice(-4)),
    homeTeam,
    awayTeam,
    kickoffAt,
    isLive,
    markets,
  };
}

/**
 * iddaa.com sportsbookv2 gercek (t, st) market sozlugune gore kesin ayristirma:
 *  - t=1, st=1   : Mac Sonucu (1-0-2)
 *  - t=2, st=101 : Mac Toplam Gol Alt/Ust (sov: 0.5 / 1.5 / 2.5 / 3.5 / 4.5)
 *  - t=2, st=89  : Karsilikli Gol (Var / Yok)
 *  - t=2, st=92  : Cifte Sans (1 ve 0, 1 ve 2, 0 ve 2)
 *  - t=2, st=48  : Toplam Korner Sayisi Alt/Ust
 *  - t=2, st=658 : Toplam Kart Sayisi Alt/Ust
 *  - t=2, st=12  : Oyuncu Gol Atar
 *  - t=2, st=799 : Oyuncu Kaleyi Bulan Sut Ceker (Isabetli Sut)
 *  - t=2, st=852 : Oyuncu Sut Ceker (Toplam Sut)
 *  - t=2, st=797 : Oyuncu Asist Yapar
 *  - t=2, st=794 : Oyuncu Kart Gorur
 */
export function parseIddaaMarkets(
  rawMarkets: Array<Record<string, unknown>>,
  homeTeam: string,
  awayTeam: string
): IddaaLiveEvent['markets'] {
  const byCanonical = new Map<string, IddaaLiveEvent['markets'][number]>();

  const put = (item: IddaaLiveEvent['markets'][number]) => {
    if (!Number.isFinite(item.odds) || item.odds <= 1.01) return;
    if (!byCanonical.has(item.canonicalKey)) {
      byCanonical.set(item.canonicalKey, item);
    }
  };

  for (const m of rawMarkets) {
    // Sadece acik/aktif marketler (m.s === 1)
    if (m.s !== undefined && Number(m.s) !== 1) continue;

    const t = Number(m.t ?? 0);
    const st = Number(m.st ?? 0);
    const sovNum = m.sov !== undefined && m.sov !== null ? Number(String(m.sov).replace(',', '.')) : undefined;
    const outcomes = Array.isArray(m.o) ? (m.o as Array<Record<string, unknown>>) : [];

    // 1) Mac Sonucu (t=1, st=1)
    if (t === 1 && st === 1) {
      for (const o of outcomes) {
        const odd = Number(o.odd ?? 0);
        const name = String(o.n ?? '').trim();
        const no = Number(o.no ?? 0);
        let sel: 'home' | 'draw' | 'away' | null = null;
        let label = '';
        if (name === '1' || no === 1) {
          sel = 'home';
          label = `${homeTeam} Kazanır (MS 1)`;
        } else if (name === '0' || name.toLowerCase() === 'x' || no === 2) {
          sel = 'draw';
          label = 'Beraberlik (MS X)';
        } else if (name === '2' || no === 3) {
          sel = 'away';
          label = `${awayTeam} Kazanır (MS 2)`;
        }
        if (!sel) continue;
        put({
          canonicalKey: buildCanonicalMarketKey({ marketType: 'h2h', selection: sel }),
          category: 'main',
          marketKey: 'h2h',
          marketLabelTr: 'Maç Sonucu',
          selectionLabelTr: label,
          odds: odd,
        });
      }
      continue;
    }

    // 2) Mac Toplam Gol Alt/Ust (SADECE t=2, st=101)
    if (t === 2 && st === 101 && sovNum !== undefined && Number.isFinite(sovNum)) {
      for (const o of outcomes) {
        const odd = Number(o.odd ?? 0);
        const normName = normalizeText(String(o.n ?? ''));
        const isUnder = normName === 'alt' || (normName === '' && Number(o.no) === 1);
        const isOver = normName === 'ust' || (normName === '' && Number(o.no) === 2);
        if (!isUnder && !isOver) continue;
        put({
          canonicalKey: buildCanonicalMarketKey({
            marketType: 'totals',
            line: sovNum,
            selection: isOver ? 'over' : 'under',
          }),
          category: 'goals',
          marketKey: 'totals',
          marketLabelTr: `Toplam Gol ${sovNum}`,
          selectionLabelTr: `${sovNum} ${isOver ? 'Üst' : 'Alt'}`,
          line: sovNum,
          odds: odd,
        });
      }
      continue;
    }

    // 3) Karsilikli Gol (t=2, st=89)
    if (t === 2 && st === 89) {
      for (const o of outcomes) {
        const odd = Number(o.odd ?? 0);
        const normName = normalizeText(String(o.n ?? ''));
        const isYes = normName === 'var' || (normName === '' && Number(o.no) === 1);
        const isNo = normName === 'yok' || (normName === '' && Number(o.no) === 2);
        if (!isYes && !isNo) continue;
        put({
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
      continue;
    }

    // 4) Cifte Sans (t=2, st=92)
    if (t === 2 && st === 92) {
      for (const o of outcomes) {
        const odd = Number(o.odd ?? 0);
        const no = Number(o.no ?? 0);
        const map: Record<number, { sel: string; label: string }> = {
          1: { sel: '1x', label: `${homeTeam} veya Beraberlik (1X)` },
          2: { sel: '12', label: `${homeTeam} veya ${awayTeam} (12)` },
          3: { sel: 'x2', label: `Beraberlik veya ${awayTeam} (X2)` },
        };
        const hit = map[no];
        if (!hit) continue;
        put({
          canonicalKey: buildCanonicalMarketKey({
            marketType: 'double_chance',
            selection: hit.sel,
          }),
          category: 'main',
          marketKey: 'double_chance',
          marketLabelTr: 'Çifte Şans',
          selectionLabelTr: hit.label,
          odds: odd,
        });
      }
      continue;
    }

    // 5) Toplam Korner Sayisi Alt/Ust (t=2, st=48)
    if (t === 2 && st === 48 && sovNum !== undefined && Number.isFinite(sovNum)) {
      for (const o of outcomes) {
        const odd = Number(o.odd ?? 0);
        const normName = normalizeText(String(o.n ?? ''));
        const isUnder = normName === 'alt';
        const isOver = normName === 'ust';
        if (!isUnder && !isOver) continue;
        put({
          canonicalKey: buildCanonicalMarketKey({
            marketType: 'corners',
            line: sovNum,
            selection: isOver ? 'over' : 'under',
          }),
          category: 'corners_cards',
          marketKey: 'alternate_totals_corners',
          marketLabelTr: `Toplam Korner ${sovNum}`,
          selectionLabelTr: `${sovNum} Korner ${isOver ? 'Üst' : 'Alt'}`,
          line: sovNum,
          odds: odd,
        });
      }
      continue;
    }

    // 6) Toplam Kart Sayisi Alt/Ust (t=2, st=658)
    if (t === 2 && st === 658 && sovNum !== undefined && Number.isFinite(sovNum)) {
      for (const o of outcomes) {
        const odd = Number(o.odd ?? 0);
        const normName = normalizeText(String(o.n ?? ''));
        const isUnder = normName === 'alt';
        const isOver = normName === 'ust';
        if (!isUnder && !isOver) continue;
        put({
          canonicalKey: buildCanonicalMarketKey({
            marketType: 'cards',
            line: sovNum,
            selection: isOver ? 'over' : 'under',
          }),
          category: 'corners_cards',
          marketKey: 'alternate_totals_cards',
          marketLabelTr: `Toplam Kart ${sovNum}`,
          selectionLabelTr: `${sovNum} Kart ${isOver ? 'Üst' : 'Alt'}`,
          line: sovNum,
          odds: odd,
          ruleNote: 'Kırmızı kart Avrupa bürolarında 2 kart puanı sayılabilir; İddaa kuralını kontrol edin.',
        });
      }
      continue;
    }

    // 6b) 1. Yari Sonucu (t=2, st=88) ve 2. Yari Sonucu (t=2, st=36)
    if (t === 2 && (st === 88 || st === 36)) {
      const is1H = st === 88;
      const mType = is1H ? 'ht_h2h' : 'h2_h2h';
      const prefix = is1H ? '1. Yarı' : '2. Yarı';
      for (const o of outcomes) {
        const odd = Number(o.odd ?? 0);
        const name = String(o.n ?? '').trim();
        const no = Number(o.no ?? 0);
        let sel: 'home' | 'draw' | 'away' | null = null;
        let label = '';
        if (name === '1' || no === 1) {
          sel = 'home';
          label = `${prefix}: ${homeTeam} Kazanır`;
        } else if (name === '0' || name.toLowerCase() === 'x' || no === 2) {
          sel = 'draw';
          label = `${prefix}: Beraberlik`;
        } else if (name === '2' || no === 3) {
          sel = 'away';
          label = `${prefix}: ${awayTeam} Kazanır`;
        }
        if (!sel) continue;
        put({
          canonicalKey: buildCanonicalMarketKey({ marketType: mType, selection: sel }),
          category: 'main',
          marketKey: mType,
          marketLabelTr: `${prefix} Sonucu`,
          selectionLabelTr: label,
          odds: odd,
        });
      }
      continue;
    }

    // 6c) 1. Yari Cifte Sans (t=2, st=77)
    if (t === 2 && st === 77) {
      for (const o of outcomes) {
        const odd = Number(o.odd ?? 0);
        const no = Number(o.no ?? 0);
        const map: Record<number, { sel: string; label: string }> = {
          1: { sel: '1x', label: `1. Yarı: ${homeTeam} veya Beraberlik (1X)` },
          2: { sel: '12', label: `1. Yarı: ${homeTeam} veya ${awayTeam} (12)` },
          3: { sel: 'x2', label: `1. Yarı: Beraberlik veya ${awayTeam} (X2)` },
        };
        const hit = map[no];
        if (!hit) continue;
        put({
          canonicalKey: buildCanonicalMarketKey({ marketType: 'ht_dc', selection: hit.sel }),
          category: 'main',
          marketKey: 'ht_double_chance',
          marketLabelTr: '1. Yarı Çifte Şans',
          selectionLabelTr: hit.label,
          odds: odd,
        });
      }
      continue;
    }

    // 6d) 1. Yari Toplam Gol Alt/Ust (t=2, st=60)
    if (t === 2 && st === 60 && sovNum !== undefined && Number.isFinite(sovNum)) {
      for (const o of outcomes) {
        const odd = Number(o.odd ?? 0);
        const normName = normalizeText(String(o.n ?? ''));
        const isUnder = normName === 'alt';
        const isOver = normName === 'ust';
        if (!isUnder && !isOver) continue;
        put({
          canonicalKey: buildCanonicalMarketKey({
            marketType: 'ht_totals',
            line: sovNum,
            selection: isOver ? 'over' : 'under',
          }),
          category: 'goals',
          marketKey: 'ht_totals',
          marketLabelTr: `1. Yarı Toplam Gol ${sovNum}`,
          selectionLabelTr: `1. Yarı ${sovNum} ${isOver ? 'Üst' : 'Alt'}`,
          line: sovNum,
          odds: odd,
        });
      }
      continue;
    }

    // 6e) Ev Sahibi / Deplasman Takim Gol Alt/Ust (t=2, st=603 Ev, st=604 Dep)
    if (t === 2 && (st === 603 || st === 604) && sovNum !== undefined && Number.isFinite(sovNum)) {
      const isHome = st === 603;
      const teamLabel = isHome ? homeTeam : awayTeam;
      const mType = isHome ? 'home_totals' : 'away_totals';
      for (const o of outcomes) {
        const odd = Number(o.odd ?? 0);
        const normName = normalizeText(String(o.n ?? ''));
        const isUnder = normName === 'alt';
        const isOver = normName === 'ust';
        if (!isUnder && !isOver) continue;
        put({
          canonicalKey: buildCanonicalMarketKey({
            marketType: mType,
            line: sovNum,
            selection: isOver ? 'over' : 'under',
          }),
          category: 'goals',
          marketKey: mType,
          marketLabelTr: `${teamLabel} Gol ${sovNum}`,
          selectionLabelTr: `${teamLabel} ${sovNum} ${isOver ? 'Üst' : 'Alt'}`,
          line: sovNum,
          odds: odd,
        });
      }
      continue;
    }

    // 6f) 1. Yari / 2. Yari Karsilikli Gol (t=2, st=720 1. Yari, st=821 2. Yari)
    if (t === 2 && (st === 720 || st === 821)) {
      const is1H = st === 720;
      const mType = is1H ? 'ht_btts' : 'h2_btts';
      const prefix = is1H ? '1. Yarı' : '2. Yarı';
      for (const o of outcomes) {
        const odd = Number(o.odd ?? 0);
        const normName = normalizeText(String(o.n ?? ''));
        const isYes = normName === 'var';
        const isNo = normName === 'yok';
        if (!isYes && !isNo) continue;
        put({
          canonicalKey: buildCanonicalMarketKey({
            marketType: mType,
            selection: isYes ? 'yes' : 'no',
          }),
          category: 'goals',
          marketKey: mType,
          marketLabelTr: `${prefix} Karşılıklı Gol`,
          selectionLabelTr: `${prefix} KG ${isYes ? 'Var' : 'Yok'}`,
          odds: odd,
        });
      }
      continue;
    }

    // 6g) 1. Yari Korner (st=49), Ev Sahibi Korner (st=822), Deplasman Korner (st=823)
    if (t === 2 && (st === 49 || st === 822 || st === 823) && sovNum !== undefined && Number.isFinite(sovNum)) {
      const mType = st === 49 ? 'ht_corners' : st === 822 ? 'home_corners' : 'away_corners';
      const title =
        st === 49 ? '1. Yarı Korner' : st === 822 ? `${homeTeam} Korner` : `${awayTeam} Korner`;
      for (const o of outcomes) {
        const odd = Number(o.odd ?? 0);
        const normName = normalizeText(String(o.n ?? ''));
        const isUnder = normName === 'alt';
        const isOver = normName === 'ust';
        if (!isUnder && !isOver) continue;
        put({
          canonicalKey: buildCanonicalMarketKey({
            marketType: mType,
            line: sovNum,
            selection: isOver ? 'over' : 'under',
          }),
          category: 'corners_cards',
          marketKey: mType,
          marketLabelTr: `${title} ${sovNum}`,
          selectionLabelTr: `${title} ${sovNum} ${isOver ? 'Üst' : 'Alt'}`,
          line: sovNum,
          odds: odd,
        });
      }
      continue;
    }

    // 6h) Kim Daha Cok Korner Kullanir (t=2, st=52)
    if (t === 2 && st === 52) {
      for (const o of outcomes) {
        const odd = Number(o.odd ?? 0);
        const name = String(o.n ?? '').trim();
        const no = Number(o.no ?? 0);
        let sel: 'home' | 'draw' | 'away' | null = null;
        let label = '';
        if (name === '1' || no === 1) {
          sel = 'home';
          label = `Daha Çok Korner: ${homeTeam}`;
        } else if (name === '0' || name.toLowerCase() === 'x' || no === 2) {
          sel = 'draw';
          label = 'Korner Sayısı Eşit';
        } else if (name === '2' || no === 3) {
          sel = 'away';
          label = `Daha Çok Korner: ${awayTeam}`;
        }
        if (!sel) continue;
        put({
          canonicalKey: buildCanonicalMarketKey({ marketType: 'most_corners', selection: sel }),
          category: 'corners_cards',
          marketKey: 'most_corners',
          marketLabelTr: 'Kim Daha Çok Korner',
          selectionLabelTr: label,
          odds: odd,
        });
      }
      continue;
    }

    // 7) Oyuncu Ozel Bahisleri (st: 799 Isabetli Sut, 852 Sut, 12 Gol Atar, 797 Asist, 794 Kart)
    const propMap: Record<
      number,
      {
        propType: 'shots_on_target' | 'shots' | 'anytime_goalscorer' | 'assists' | 'card';
        marketKey: string;
        selectionKey: string;
      }
    > = {
      799: { propType: 'shots_on_target', marketKey: 'player_shots_on_target', selectionKey: 'over' },
      852: { propType: 'shots', marketKey: 'player_shots', selectionKey: 'over' },
      12: { propType: 'anytime_goalscorer', marketKey: 'player_goal_scorer_anytime', selectionKey: 'yes' },
      797: { propType: 'assists', marketKey: 'player_assists', selectionKey: 'over' },
      794: { propType: 'card', marketKey: 'player_to_receive_card', selectionKey: 'yes' },
    };

    const propInfo = t === 2 ? propMap[st] : undefined;
    if (propInfo) {
      for (const o of outcomes) {
        const odd = Number(o.odd ?? 0);
        const rawLabel = String(o.n ?? '').trim();
        if (!rawLabel) continue;
        const parsedPlayer = parseIddaaPlayerSelection(rawLabel);
        if (!parsedPlayer.playerName) continue;

        const labels = formatPlayerPropLabelTr(
          propInfo.propType,
          parsedPlayer.playerName,
          parsedPlayer.line
        );
        put({
          canonicalKey: buildCanonicalMarketKey({
            marketType: propInfo.propType,
            playerName: parsedPlayer.playerName,
            line: parsedPlayer.line,
            selection: propInfo.selectionKey,
          }),
          category: 'player_props',
          marketKey: propInfo.marketKey,
          marketLabelTr: labels.marketLabelTr,
          selectionLabelTr: labels.selectionLabelTr,
          line: parsedPlayer.line,
          playerName: parsedPlayer.playerName,
          odds: odd,
          ruleNote: labels.ruleNote,
        });
      }
    }
  }

  return Array.from(byCanonical.values());
}
