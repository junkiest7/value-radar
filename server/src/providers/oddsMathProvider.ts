import { config } from '../config.js';
import { buildCanonicalMarketKey, teamsMatch } from '../engine/normalize.js';
import type { BookmakerOdd, LeagueCode, MarketCategory } from '../types/shared.js';
import type { EuropeLiveEvent } from './types.js';

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) ValueRadar/1.0',
  Accept: 'application/json',
};

interface OddsMathProviderMeta {
  id: number;
  key: string;
  name: string;
  isSharp: boolean;
  /** OddsMath SBOBET beslemesi ~%15 marjli oldugu icin yalnizca dusus takibinde kullanilir, Value Radar ortalamasina katilmaz */
  useForValue: boolean;
}

const PROVIDERS: OddsMathProviderMeta[] = [
  { id: 32, key: '1xbet', name: '1XBET', isSharp: false, useForValue: true },
  { id: 38, key: 'marathonbet', name: 'Marathonbet', isSharp: false, useForValue: true },
  { id: 16, key: 'betway', name: 'Betway', isSharp: false, useForValue: true },
  { id: 8, key: 'sbobet', name: 'SBOBET', isSharp: false, useForValue: false },
];

const PROVIDER_BY_ID = new Map(PROVIDERS.map((p) => [p.id, p]));

const LIVE_ODDS_BOOKMAKERS: Record<string, { key: string; name: string; isSharp: boolean }> = {
  BetInAsia: { key: 'betinasia', name: 'BetInAsia (Sharp)', isSharp: true },
  '1XBET': { key: '1xbet', name: '1XBET', isSharp: false },
  Marathonbet: { key: 'marathonbet', name: 'Marathonbet', isSharp: false },
  Betway: { key: 'betway', name: 'Betway', isSharp: false },
  Bwin: { key: 'bwin', name: 'Bwin', isSharp: false },
};

interface OddsMathDroppingRow {
  time?: string;
  hometeam?: string;
  awayteam?: string;
  league?: string;
  league_label?: string;
  country?: string;
  first?: Record<string, number>;
  last?: Record<string, number>;
  'dropping%'?: Record<string, number>;
  cat_id?: number;
  provider_id?: number;
  'x-id'?: string;
}

export interface OddsMathDropCandidate {
  matchKey: string;
  oddsMathEventId: string;
  homeTeam: string;
  awayTeam: string;
  leagueCode: LeagueCode;
  leagueName: string;
  country: string;
  leagueFlag: string;
  kickoffAt: string;
  canonicalKey: string;
  category: MarketCategory;
  marketKey: string;
  marketLabelTr: string;
  selectionLabelTr: string;
  europeMarketLabel: string;
  openingEuropeAvgOdds: number;
  currentEuropeAvgOdds: number;
  europeChangePct: number;
  europeDiff: number;
  bookmakers: BookmakerOdd[];
}

export interface OddsMathGlobalResult {
  bookmakerEvents: EuropeLiveEvent[];
  drops: OddsMathDropCandidate[];
  fetchedAt: number;
}

const COUNTRY_FLAGS: Record<string, string> = {
  turkey: '🇹🇷',
  england: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  spain: '🇪🇸',
  italy: '🇮🇹',
  germany: '🇩🇪',
  france: '🇫🇷',
  portugal: '🇵🇹',
  netherlands: '🇳🇱',
  belgium: '🇧🇪',
  scotland: '🏴󠁧󠁢󠁳󠁣󠁴󠁿',
  greece: '🇬🇷',
  austria: '🇦🇹',
  switzerland: '🇨🇭',
  norway: '🇳🇴',
  sweden: '🇸🇪',
  denmark: '🇩🇰',
  finland: '🇫🇮',
  poland: '🇵🇱',
  romania: '🇷🇴',
  croatia: '🇭🇷',
  serbia: '🇷🇸',
  czech: '🇨🇿',
  hungary: '🇭🇺',
  bulgaria: '🇧🇬',
  slovakia: '🇸🇰',
  slovenia: '🇸🇮',
  ukraine: '🇺🇦',
  russia: '🇷🇺',
  israel: '🇮🇱',
  cyprus: '🇨🇾',
  ireland: '🇮🇪',
  wales: '🏴󠁧󠁢󠁷󠁬󠁳󠁿',
  brazil: '🇧🇷',
  argentina: '🇦🇷',
  usa: '🇺🇸',
  mexico: '🇲🇽',
  colombia: '🇨🇴',
  chile: '🇨🇱',
  uruguay: '🇺🇾',
  peru: '🇵🇪',
  ecuador: '🇪🇨',
  paraguay: '🇵🇾',
  bolivia: '🇧🇴',
  japan: '🇯🇵',
  korea: '🇰🇷',
  china: '🇨🇳',
  australia: '🇦🇺',
  saudi: '🇸🇦',
  egypt: '🇪🇬',
  morocco: '🇲🇦',
  algeria: '🇩🇿',
  tunisia: '🇹🇳',
  uganda: '🇺🇬',
  'south africa': '🇿🇦',
  qatar: '🇶🇦',
  uae: '🇦🇪',
  afc: '🌏',
  uefa: '🏆',
  europe: '🇪🇺',
  international: '🌍',
  world: '🌍',
};

function resolveFlag(countryOrLeague?: string): string {
  if (!countryOrLeague) return '⚽';
  const lower = countryOrLeague.toLowerCase();
  for (const [k, flag] of Object.entries(COUNTRY_FLAGS)) {
    if (lower.includes(k)) return flag;
  }
  return '⚽';
}

function inferLeagueCode(leagueName: string, country: string): LeagueCode {
  const full = `${country} ${leagueName}`.toLowerCase();
  if (full.includes('turkey') && (full.includes('super lig') || full.includes('süper lig'))) {
    return 'super_lig';
  }
  if (full.includes('england') && full.includes('premier league')) return 'premier_league';
  if (full.includes('spain') && (full.includes('primera division') || full.includes('la liga')) && !full.includes('2') && !full.includes('segunda')) {
    return 'la_liga';
  }
  if (full.includes('italy') && full.includes('serie a') && !full.includes('serie b')) {
    return 'serie_a';
  }
  if (full.includes('germany') && full.includes('bundesliga') && !full.includes('2.')) {
    return 'bundesliga';
  }
  if (full.includes('france') && full.includes('ligue 1')) return 'ligue_1';
  if (full.includes('uefa') && full.includes('champions league')) return 'champions_league';
  if (full.includes('uefa') && full.includes('europa league') && !full.includes('conference')) {
    return 'europa_league';
  }
  if (full.includes('uefa') && full.includes('conference league')) return 'conference_league';
  return 'other';
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function parseUtcDateTime(timeStr?: string): string | null {
  if (!timeStr) return null;
  const iso = timeStr.includes('T') ? timeStr : `${timeStr.replace(' ', 'T')}Z`;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

interface ParsedSelectionMeta {
  canonicalKey: string;
  category: MarketCategory;
  marketKey: string;
  marketLabelTr: string;
  selectionLabelTr: string;
  europeMarketLabel: string;
  line?: number;
  oppositeOutcomeKey?: string;
}

function mapOddsMathSelection(
  catId: number,
  outcomeKey: string,
  homeTeam: string,
  awayTeam: string
): ParsedSelectionMeta | null {
  if (catId === 0) {
    if (outcomeKey === '1') {
      return {
        canonicalKey: buildCanonicalMarketKey({ marketType: 'h2h', selection: 'home' }),
        category: 'main',
        marketKey: 'h2h',
        marketLabelTr: 'Maç Sonucu',
        selectionLabelTr: `${homeTeam} Kazanır (MS 1)`,
        europeMarketLabel: '1X2 · 1',
      };
    }
    if (outcomeKey === 'X') {
      return {
        canonicalKey: buildCanonicalMarketKey({ marketType: 'h2h', selection: 'draw' }),
        category: 'main',
        marketKey: 'h2h',
        marketLabelTr: 'Maç Sonucu',
        selectionLabelTr: 'Beraberlik (MS X)',
        europeMarketLabel: '1X2 · X',
      };
    }
    if (outcomeKey === '2') {
      return {
        canonicalKey: buildCanonicalMarketKey({ marketType: 'h2h', selection: 'away' }),
        category: 'main',
        marketKey: 'h2h',
        marketLabelTr: 'Maç Sonucu',
        selectionLabelTr: `${awayTeam} Kazanır (MS 2)`,
        europeMarketLabel: '1X2 · 2',
      };
    }
  }

  if (catId === 1) {
    const map: Record<string, { sel: string; label: string }> = {
      '1X': { sel: '1x', label: `${homeTeam} veya Beraberlik (1X)` },
      '12': { sel: '12', label: `${homeTeam} veya ${awayTeam} (12)` },
      X2: { sel: 'x2', label: `Beraberlik veya ${awayTeam} (X2)` },
    };
    const hit = map[outcomeKey];
    if (hit) {
      return {
        canonicalKey: buildCanonicalMarketKey({ marketType: 'double_chance', selection: hit.sel }),
        category: 'main',
        marketKey: 'double_chance',
        marketLabelTr: 'Çifte Şans',
        selectionLabelTr: hit.label,
        europeMarketLabel: `Double Chance · ${outcomeKey}`,
      };
    }
  }

  const ouLines: Record<number, number> = { 7: 1.5, 6: 2.5, 8: 3.5 };
  const line = ouLines[catId];
  if (line !== undefined) {
    if (outcomeKey === 'O') {
      return {
        canonicalKey: buildCanonicalMarketKey({ marketType: 'totals', line, selection: 'over' }),
        category: 'goals',
        marketKey: 'totals',
        marketLabelTr: `Toplam Gol ${line}`,
        selectionLabelTr: `${line} Üst`,
        europeMarketLabel: `Goals Over ${line}`,
        line,
        oppositeOutcomeKey: 'U',
      };
    }
    if (outcomeKey === 'U') {
      return {
        canonicalKey: buildCanonicalMarketKey({ marketType: 'totals', line, selection: 'under' }),
        category: 'goals',
        marketKey: 'totals',
        marketLabelTr: `Toplam Gol ${line}`,
        selectionLabelTr: `${line} Alt`,
        europeMarketLabel: `Goals Under ${line}`,
        line,
        oppositeOutcomeKey: 'O',
      };
    }
  }

  return null;
}

let globalCache: OddsMathGlobalResult | null = null;
let inFlightGlobal: Promise<OddsMathGlobalResult> | null = null;

/**
 * OddsMath acik API uzerinden SBOBET, Marathonbet, 1XBET ve Betway'in
 * son 7 gunluk (10080 dk) acilis -> guncel dususlerini ve guncel Avrupa oranlarini ceker.
 */
export async function fetchOddsMathGlobalFeed(): Promise<OddsMathGlobalResult> {
  const nowMs = Date.now();
  if (!config.europeLiveEnabled) {
    return { bookmakerEvents: [], drops: [], fetchedAt: nowMs };
  }

  if (globalCache && nowMs - globalCache.fetchedAt < config.oddsCacheTtlMs) {
    return globalCache;
  }

  if (inFlightGlobal) {
    return inFlightGlobal;
  }

  const promise = (async (): Promise<OddsMathGlobalResult> => {
    const tasks: Array<{ pid: number; cid: number }> = [
      // MS 1X2: 4 buyuk buro
      { pid: 8, cid: 0 },
      { pid: 38, cid: 0 },
      { pid: 32, cid: 0 },
      { pid: 16, cid: 0 },
      // Toplam Gol 2.5: 4 buyuk buro
      { pid: 8, cid: 6 },
      { pid: 38, cid: 6 },
      { pid: 32, cid: 6 },
      { pid: 16, cid: 6 },
      // Cifte Sans: 3 buyuk buro
      { pid: 8, cid: 1 },
      { pid: 32, cid: 1 },
      { pid: 16, cid: 1 },
      // Toplam Gol 1.5 & 3.5: 2 buyuk buro
      { pid: 8, cid: 7 },
      { pid: 32, cid: 7 },
      { pid: 8, cid: 8 },
      { pid: 32, cid: 8 },
    ];

    const allRows: OddsMathDroppingRow[] = [];
    const BATCH = 5;
    for (let i = 0; i < tasks.length; i += BATCH) {
      const slice = tasks.slice(i, i + BATCH);
      const responses = await Promise.all(
        slice.map(async ({ pid, cid }) => {
          try {
            const url = `https://www.oddsmath.com/api/v1/dropping-odds.json/?provider_id=${pid}&cat_id=${cid}&interval=10080&limit=100&language=en&country_code=GB`;
            const res = await fetch(url, {
              headers: HEADERS,
              signal: AbortSignal.timeout(7000),
            });
            if (!res.ok) return [];
            const payload = (await res.json()) as {
              data?: Record<string, OddsMathDroppingRow> | OddsMathDroppingRow[];
            };
            if (!payload.data || Array.isArray(payload.data)) return [];
            return Object.values(payload.data);
          } catch {
            return [];
          }
        })
      );
      for (const rows of responses) {
        for (const row of rows) allRows.push(row);
      }
    }

    const updatedAt = new Date().toISOString();
    const eventsById = new Map<string, EuropeLiveEvent>();

    interface DropAgg {
      oddsMathEventId: string;
      homeTeam: string;
      awayTeam: string;
      leagueCode: LeagueCode;
      leagueName: string;
      country: string;
      leagueFlag: string;
      kickoffAt: string;
      meta: ParsedSelectionMeta;
      samples: Array<{ open: number; curr: number; bm: BookmakerOdd }>;
    }
    const dropAggByKey = new Map<string, DropAgg>();

    for (const row of allRows) {
      const homeTeam = (row.hometeam ?? '').trim();
      const awayTeam = (row.awayteam ?? '').trim();
      const kickoffAt = parseUtcDateTime(row.time);
      const catId = Number(row.cat_id ?? -1);
      const prov = PROVIDER_BY_ID.get(Number(row.provider_id ?? -1));
      if (!homeTeam || !awayTeam || !kickoffAt || !prov) continue;
      // Sadece henuz baslamamis maclar
      if (Date.parse(kickoffAt) <= Date.now()) continue;

      const xIdParts = String(row['x-id'] ?? '').split('-');
      const oddsMathEventId = xIdParts[0] || `${homeTeam}_${awayTeam}_${kickoffAt.slice(0, 10)}`;
      const leagueName = (row.league || row.league_label || 'Dünya Ligleri').trim();
      const country = (row.country ?? '').trim();
      const leagueCode = inferLeagueCode(leagueName, country);
      const leagueFlag = resolveFlag(`${country} ${leagueName}`);

      let ev = eventsById.get(oddsMathEventId);
      if (!ev) {
        ev = {
          id: `om_${oddsMathEventId}`,
          leagueCode,
          leagueName,
          leagueCountry: country || undefined,
          leagueFlag,
          homeTeam,
          awayTeam,
          kickoffAt,
          offersByCanonicalKey: new Map(),
        };
        eventsById.set(oddsMathEventId, ev);
      }

      const firstMap = row.first ?? {};
      const lastMap = row.last ?? {};

      for (const [outcomeKey, currRaw] of Object.entries(lastMap)) {
        const curr = round2(Number(currRaw));
        if (!Number.isFinite(curr) || curr <= 1.01) continue;
        const meta = mapOddsMathSelection(catId, outcomeKey, homeTeam, awayTeam);
        if (!meta) continue;

        const oppRaw = meta.oppositeOutcomeKey ? Number(lastMap[meta.oppositeOutcomeKey]) : 0;
        const bmOdd: BookmakerOdd = {
          bookmakerKey: prov.key,
          bookmakerName: prov.name,
          isSharp: prov.isSharp,
          odds: curr,
          oppositeOdds: Number.isFinite(oppRaw) && oppRaw > 1.01 ? round2(oppRaw) : undefined,
          updatedAt,
        };

        // 1) Guncel Avrupa oranini yalnizca kalibreli burolardan EuropeLiveEvent'e ekle
        if (prov.useForValue) {
          const existingOffer = ev.offersByCanonicalKey.get(meta.canonicalKey);
          if (existingOffer) {
            if (!existingOffer.bookmakers.some((b) => b.bookmakerKey === bmOdd.bookmakerKey)) {
              existingOffer.bookmakers.push(bmOdd);
            }
          } else {
            ev.offersByCanonicalKey.set(meta.canonicalKey, {
              category: meta.category,
              marketKey: meta.marketKey,
              marketLabelTr: meta.marketLabelTr,
              selectionLabelTr: meta.selectionLabelTr,
              europeMarketLabel: meta.europeMarketLabel,
              line: meta.line,
              bookmakers: [bmOdd],
            });
          }
        }

        // 2) Gercek 7 gunluk acilis -> guncel dususu topla
        const openRaw = Number(firstMap[outcomeKey]);
        if (Number.isFinite(openRaw) && openRaw > 1.01 && curr < openRaw) {
          const aggKey = `${oddsMathEventId}::${meta.canonicalKey}`;
          let agg = dropAggByKey.get(aggKey);
          if (!agg) {
            agg = {
              oddsMathEventId,
              homeTeam,
              awayTeam,
              leagueCode,
              leagueName,
              country,
              leagueFlag,
              kickoffAt,
              meta,
              samples: [],
            };
            dropAggByKey.set(aggKey, agg);
          }
          if (!agg.samples.some((s) => s.bm.bookmakerKey === bmOdd.bookmakerKey)) {
            agg.samples.push({ open: round2(openRaw), curr, bm: bmOdd });
          }
        }
      }
    }

    const drops: OddsMathDropCandidate[] = [];
    for (const [matchKey, agg] of dropAggByKey.entries()) {
      if (agg.samples.length === 0) continue;
      // 1XBET / Marathonbet / Betway varsa ortalama icin onlari tercih et (SBOBET'in %15 marjini dengelemek icin)
      const primarySamples = agg.samples.filter((s) => s.bm.bookmakerKey !== 'sbobet');
      const pool = primarySamples.length > 0 ? primarySamples : agg.samples;
      const openingEuropeAvgOdds = round2(
        pool.reduce((s, x) => s + x.open, 0) / pool.length
      );
      const currentEuropeAvgOdds = round2(
        pool.reduce((s, x) => s + x.curr, 0) / pool.length
      );
      const europeChangePct = round1(
        ((currentEuropeAvgOdds - openingEuropeAvgOdds) / openingEuropeAvgOdds) * 100
      );
      if (europeChangePct > -1.0) continue;

      drops.push({
        matchKey,
        oddsMathEventId: agg.oddsMathEventId,
        homeTeam: agg.homeTeam,
        awayTeam: agg.awayTeam,
        leagueCode: agg.leagueCode,
        leagueName: agg.leagueName,
        country: agg.country,
        leagueFlag: agg.leagueFlag,
        kickoffAt: agg.kickoffAt,
        canonicalKey: agg.meta.canonicalKey,
        category: agg.meta.category,
        marketKey: agg.meta.marketKey,
        marketLabelTr: agg.meta.marketLabelTr,
        selectionLabelTr: agg.meta.selectionLabelTr,
        europeMarketLabel: agg.meta.europeMarketLabel,
        openingEuropeAvgOdds,
        currentEuropeAvgOdds,
        europeChangePct,
        europeDiff: round2(currentEuropeAvgOdds - openingEuropeAvgOdds),
        bookmakers: pool.map((s) => s.bm).sort((a, b) => a.odds - b.odds),
      });
    }

    drops.sort((a, b) => a.europeChangePct - b.europeChangePct || a.europeDiff - b.europeDiff);

    const result: OddsMathGlobalResult = {
      bookmakerEvents: Array.from(eventsById.values()),
      drops,
      fetchedAt: Date.now(),
    };

    if (result.drops.length > 0 || !globalCache) {
      globalCache = result;
    }
    return globalCache ?? result;
  })().finally(() => {
    inFlightGlobal = null;
  });

  inFlightGlobal = promise;
  return promise;
}

interface DayEventBrief {
  id: number;
  hometeam_name?: string;
  awayteam_name?: string;
  time?: string;
  league_name?: string;
  country_name?: string;
}

let dayEventsCache: { events: DayEventBrief[]; fetchedAt: number } | null = null;
const liveOddsEventCache = new Map<
  number,
  { bookmakersByCanonical: Map<string, BookmakerOdd[]>; fetchedAt: number }
>();

function formatDateYmd(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

async function fetchOddsMathUpcomingIndex(): Promise<DayEventBrief[]> {
  const now = Date.now();
  if (dayEventsCache && now - dayEventsCache.fetchedAt < config.oddsCacheTtlMs * 2) {
    return dayEventsCache.events;
  }

  const days = [formatDateYmd(0), formatDateYmd(1)];
  const results = await Promise.all(
    days.map(async (day) => {
      try {
        const res = await fetch(
          `https://www.oddsmath.com/api/v1/events-by-day.json/?language=en&country_code=GB&timezone=Europe/Istanbul&day=${day}`,
          { headers: HEADERS, signal: AbortSignal.timeout(7000) }
        );
        if (!res.ok) return [];
        const payload = (await res.json()) as {
          data?: Record<
            string,
            {
              name?: string;
              country_name?: string;
              events?: Record<string, DayEventBrief>;
            }
          >;
        };
        const out: DayEventBrief[] = [];
        for (const lg of Object.values(payload.data ?? {})) {
          for (const ev of Object.values(lg.events ?? {})) {
            if (ev?.id && ev.hometeam_name && ev.awayteam_name) {
              out.push({
                ...ev,
                league_name: lg.name,
                country_name: lg.country_name,
              });
            }
          }
        }
        return out;
      } catch {
        return [];
      }
    })
  );

  const flat = results.flat();
  dayEventsCache = { events: flat, fetchedAt: Date.now() };
  return flat;
}

async function fetchSingleEventLiveBookmakers(
  eventId: number,
  homeTeam: string,
  awayTeam: string
): Promise<Map<string, BookmakerOdd[]>> {
  const cached = liveOddsEventCache.get(eventId);
  if (cached && Date.now() - cached.fetchedAt < config.oddsCacheTtlMs) {
    return cached.bookmakersByCanonical;
  }

  const map = new Map<string, BookmakerOdd[]>();
  const nowIso = new Date().toISOString();

  await Promise.all(
    [0, 6].map(async (cid) => {
      try {
        const res = await fetch(
          `https://www.oddsmath.com/api/v1/live-odds.json/?event_id=${eventId}&cat_id=${cid}&include_exchanges=1&language=en&country_code=GB`,
          { headers: HEADERS, signal: AbortSignal.timeout(6000) }
        );
        if (!res.ok) return;
        const payload = (await res.json()) as {
          data?: Record<string, { active?: boolean; live?: Record<string, unknown> }>;
        };
        for (const [bmRawName, bmData] of Object.entries(payload.data ?? {})) {
          const meta = LIVE_ODDS_BOOKMAKERS[bmRawName];
          if (!meta || !bmData?.live) continue;
          const live = bmData.live;
          for (const [outcomeKey, rawVal] of Object.entries(live)) {
            if (outcomeKey === 'uid' || outcomeKey === 'updated') continue;
            const odd = round2(Number(rawVal));
            if (!Number.isFinite(odd) || odd <= 1.01) continue;
            const selMeta = mapOddsMathSelection(cid, outcomeKey, homeTeam, awayTeam);
            if (!selMeta) continue;
            const oppVal = selMeta.oppositeOutcomeKey ? Number(live[selMeta.oppositeOutcomeKey]) : 0;
            const arr = map.get(selMeta.canonicalKey) ?? [];
            if (!arr.some((b) => b.bookmakerKey === meta.key)) {
              arr.push({
                bookmakerKey: meta.key,
                bookmakerName: meta.name,
                isSharp: meta.isSharp,
                odds: odd,
                oppositeOdds: Number.isFinite(oppVal) && oppVal > 1.01 ? round2(oppVal) : undefined,
                updatedAt: nowIso,
              });
            }
            map.set(selMeta.canonicalKey, arr);
          }
        }
      } catch {
        // Tekil market hatasi akisi durdurmaz
      }
    })
  );

  if (liveOddsEventCache.size >= 80) {
    const oldest = liveOddsEventCache.keys().next().value;
    if (oldest !== undefined) liveOddsEventCache.delete(oldest);
  }
  liveOddsEventCache.set(eventId, { bookmakersByCanonical: map, fetchedAt: Date.now() });
  return map;
}

/**
 * Mevcut Kambi + Pinnacle havuzuna OddsMath uzerinden SBOBET, Betfair Exchange,
 * Marathonbet, 1XBET, Betway ve Bwin oranlarini ekler.
 */
export async function mergeOddsMathBookmakersIntoEvents(
  events: EuropeLiveEvent[],
  iddaaEvents?: Array<{ homeTeam: string; awayTeam: string }>
): Promise<void> {
  if (!config.europeLiveEnabled) return;

  const globalFeed = await fetchOddsMathGlobalFeed().catch(() => null);
  const MAX_DIFF_MS = 18 * 60 * 60 * 1000;

  if (globalFeed) {
    for (const omEv of globalFeed.bookmakerEvents) {
      const omMs = Date.parse(omEv.kickoffAt);
      const target = events.find(
        (ev) =>
          teamsMatch(ev.homeTeam, omEv.homeTeam) &&
          teamsMatch(ev.awayTeam, omEv.awayTeam) &&
          Math.abs(Date.parse(ev.kickoffAt) - omMs) <= MAX_DIFF_MS
      );

      if (target) {
        if (target.leagueCode === 'other' && omEv.leagueCode !== 'other') {
          target.leagueCode = omEv.leagueCode;
        }
        for (const [key, omOffer] of omEv.offersByCanonicalKey.entries()) {
          const existing = target.offersByCanonicalKey.get(key);
          if (existing) {
            for (const bm of omOffer.bookmakers) {
              if (!existing.bookmakers.some((b) => b.bookmakerKey === bm.bookmakerKey)) {
                existing.bookmakers.push(bm);
              }
            }
          } else {
            target.offersByCanonicalKey.set(key, {
              ...omOffer,
              bookmakers: [...omOffer.bookmakers],
            });
          }
        }
      } else {
        // Iddaa'da olan bir macsa direkt ekle
        const inIddaa =
          !iddaaEvents ||
          iddaaEvents.length === 0 ||
          iddaaEvents.some(
            (iEv) => teamsMatch(iEv.homeTeam, omEv.homeTeam) && teamsMatch(iEv.awayTeam, omEv.awayTeam)
          );
        if (inIddaa) {
          events.push(omEv);
        }
      }
    }
  }

  // Bugun ve yarin Iddaa'da olan ama hala <3 burosu olan en yakin 16 maca Betfair+SBOBET+Marathonbet+1XBET+Betway ekle
  if (iddaaEvents && iddaaEvents.length > 0) {
    const upcomingIndex = await fetchOddsMathUpcomingIndex().catch(() => []);
    if (upcomingIndex.length > 0) {
      const candidates = events
        .filter((ev) => {
          const h2h = ev.offersByCanonicalKey.get('h2h::home');
          if (h2h && h2h.bookmakers.length >= 3) return false;
          return iddaaEvents.some(
            (iEv) => teamsMatch(iEv.homeTeam, ev.homeTeam) && teamsMatch(iEv.awayTeam, ev.awayTeam)
          );
        })
        .sort((a, b) => a.kickoffAt.localeCompare(b.kickoffAt))
        .slice(0, 16);

      const matchedPairs: Array<{ ev: EuropeLiveEvent; omId: number }> = [];
      for (const ev of candidates) {
        const hit = upcomingIndex.find(
          (u) =>
            teamsMatch(u.hometeam_name ?? '', ev.homeTeam) &&
            teamsMatch(u.awayteam_name ?? '', ev.awayTeam)
        );
        if (hit) matchedPairs.push({ ev, omId: hit.id });
      }

      for (let i = 0; i < matchedPairs.length; i += 4) {
        const batch = matchedPairs.slice(i, i + 4);
        await Promise.all(
          batch.map(async ({ ev, omId }) => {
            const bmMap = await fetchSingleEventLiveBookmakers(omId, ev.homeTeam, ev.awayTeam);
            for (const [key, bms] of bmMap.entries()) {
              const existing = ev.offersByCanonicalKey.get(key);
              if (existing) {
                for (const bm of bms) {
                  if (!existing.bookmakers.some((b) => b.bookmakerKey === bm.bookmakerKey)) {
                    existing.bookmakers.push(bm);
                  }
                }
              }
            }
          })
        );
      }
    }
  }
}
