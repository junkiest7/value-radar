import { config, LEAGUE_BY_ODDS_KEY, SHARP_BOOKMAKER_KEYS, TARGET_LEAGUES } from '../config.js';
import {
  buildCanonicalMarketKey,
  formatPlayerPropLabelTr,
  teamsMatch,
} from '../engine/normalize.js';
import type { BookmakerOdd, LeagueCode } from '../types/shared.js';
import type { EuropeLiveEvent } from './types.js';

interface OddsApiOutcome {
  name: string;
  description?: string;
  price: number;
  point?: number;
}

interface OddsApiMarket {
  key: string;
  last_update?: string;
  outcomes: OddsApiOutcome[];
}

interface OddsApiBookmaker {
  key: string;
  title: string;
  last_update?: string;
  markets: OddsApiMarket[];
}

interface OddsApiEvent {
  id: string;
  sport_key: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  bookmakers: OddsApiBookmaker[];
}

interface EuropeCache {
  events: EuropeLiveEvent[];
  fetchedAt: number;
  requestsRemaining: number | null;
  requestsUsed: number | null;
  note?: string;
}

let leagueCache: EuropeCache | null = null;
const eventPropsCache = new Map<string, { event: EuropeLiveEvent; fetchedAt: number }>();

export async function fetchEuropeLiveEvents(): Promise<{
  events: EuropeLiveEvent[];
  status: 'live' | 'demo';
  lastSyncAt: string;
  requestsRemaining: number | null;
  requestsUsed: number | null;
  note?: string;
}> {
  const now = Date.now();
  if (!config.theOddsApiKey) {
    return {
      events: [],
      status: 'demo',
      lastSyncAt: new Date(now).toISOString(),
      requestsRemaining: null,
      requestsUsed: null,
      note: 'THE_ODDS_API_KEY tanımlı değil — ücretsiz 500 kredi/ay anahtarı eklendiğinde canlı Avrupa oranlarına geçer.',
    };
  }

  if (leagueCache && now - leagueCache.fetchedAt < config.oddsCacheTtlMs) {
    return {
      events: leagueCache.events,
      status: 'live',
      lastSyncAt: new Date(leagueCache.fetchedAt).toISOString(),
      requestsRemaining: leagueCache.requestsRemaining,
      requestsUsed: leagueCache.requestsUsed,
      note: leagueCache.note,
    };
  }

  const allEvents: EuropeLiveEvent[] = [];
  let remaining: number | null = null;
  let used: number | null = null;
  const errors: string[] = [];

  for (const league of TARGET_LEAGUES) {
    try {
      const url = new URL(`https://api.the-odds-api.com/v4/sports/${league.oddsApiKey}/odds`);
      url.searchParams.set('apiKey', config.theOddsApiKey);
      url.searchParams.set('regions', 'eu,uk');
      url.searchParams.set('markets', 'h2h,totals,spreads');
      url.searchParams.set('oddsFormat', 'decimal');

      const res = await fetch(url.toString(), { signal: AbortSignal.timeout(7000) });
      const remHeader = res.headers.get('x-requests-remaining');
      const usedHeader = res.headers.get('x-requests-used');
      if (remHeader !== null) remaining = Number(remHeader);
      if (usedHeader !== null) used = Number(usedHeader);

      if (!res.ok) {
        errors.push(`${league.shortName}: HTTP ${res.status}`);
        continue;
      }

      const data = (await res.json()) as OddsApiEvent[];
      for (const raw of data) {
        const parsed = parseOddsApiEvent(raw);
        if (parsed) allEvents.push(parsed);
      }
    } catch (err) {
      errors.push(`${league.shortName}: ${err instanceof Error ? err.message : 'hata'}`);
    }
  }

  leagueCache = {
    events: allEvents,
    fetchedAt: now,
    requestsRemaining: remaining,
    requestsUsed: used,
    note:
      errors.length > 0
        ? `The Odds API senkronize (${allEvents.length} maç, uyarılar: ${errors.slice(0, 2).join(', ')})`
        : `The Odds API canlı (${allEvents.length} maç, 9 lig).`,
  };

  return {
    events: allEvents,
    status: allEvents.length > 0 ? 'live' : 'demo',
    lastSyncAt: new Date(now).toISOString(),
    requestsRemaining: remaining,
    requestsUsed: used,
    note: leagueCache.note,
  };
}

/**
 * Kullanıcı maç detayına girdiğinde on-demand olarak ek marketleri ve
 * (destekleyen 5 büyük ligde) oyuncu bahislerini çeker.
 */
export async function fetchEuropeEventDeepMarkets(
  leagueCode: LeagueCode,
  eventId: string,
  supportsProps: boolean
): Promise<EuropeLiveEvent | null> {
  if (!config.theOddsApiKey) return null;

  const cached = eventPropsCache.get(eventId);
  if (cached && Date.now() - cached.fetchedAt < config.oddsCacheTtlMs) {
    return cached.event;
  }

  const league = TARGET_LEAGUES.find((l) => l.code === leagueCode);
  if (!league) return null;

  const marketList = ['btts', 'double_chance', 'alternate_totals_corners', 'alternate_totals_cards'];
  if (supportsProps) {
    marketList.push(
      'player_shots_on_target',
      'player_shots',
      'player_goal_scorer_anytime',
      'player_assists',
      'player_to_receive_card'
    );
  }

  try {
    const url = new URL(
      `https://api.the-odds-api.com/v4/sports/${league.oddsApiKey}/events/${eventId}/odds`
    );
    url.searchParams.set('apiKey', config.theOddsApiKey);
    url.searchParams.set('regions', supportsProps ? 'eu,uk,us' : 'eu,uk');
    url.searchParams.set('markets', marketList.join(','));
    url.searchParams.set('oddsFormat', 'decimal');

    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(7000) });
    if (!res.ok) return null;

    const raw = (await res.json()) as OddsApiEvent;
    const parsed = parseOddsApiEvent(raw);
    if (parsed) {
      eventPropsCache.set(eventId, { event: parsed, fetchedAt: Date.now() });
    }
    return parsed;
  } catch {
    return null;
  }
}

export function parseOddsApiEvent(raw: OddsApiEvent): EuropeLiveEvent | null {
  const league = LEAGUE_BY_ODDS_KEY[raw.sport_key];
  if (!league) return null;

  const offersByCanonicalKey: EuropeLiveEvent['offersByCanonicalKey'] = new Map();

  for (const bm of raw.bookmakers ?? []) {
    const isSharp = SHARP_BOOKMAKER_KEYS.has(bm.key);
    const updatedAt = bm.last_update ?? new Date().toISOString();

    for (const market of bm.markets ?? []) {
      ingestMarket(
        offersByCanonicalKey,
        raw.home_team,
        raw.away_team,
        bm.key,
        bm.title,
        isSharp,
        updatedAt,
        market
      );
    }
  }

  return {
    id: raw.id,
    leagueCode: league.code,
    homeTeam: raw.home_team,
    awayTeam: raw.away_team,
    kickoffAt: raw.commence_time,
    offersByCanonicalKey,
  };
}

function ingestMarket(
  map: EuropeLiveEvent['offersByCanonicalKey'],
  homeTeam: string,
  awayTeam: string,
  bookmakerKey: string,
  bookmakerName: string,
  isSharp: boolean,
  updatedAt: string,
  market: OddsApiMarket
) {
  const pushBook = (
    canonicalKey: string,
    meta: Omit<NonNullable<ReturnType<typeof map.get>>, 'bookmakers'>,
    odd: BookmakerOdd
  ) => {
    if (!Number.isFinite(odd.odds) || odd.odds <= 1.01) return;
    const existing = map.get(canonicalKey);
    if (existing) {
      if (!existing.bookmakers.some((b) => b.bookmakerKey === odd.bookmakerKey)) {
        existing.bookmakers.push(odd);
      }
    } else {
      map.set(canonicalKey, { ...meta, bookmakers: [odd] });
    }
  };

  if (market.key === 'h2h') {
    for (const out of market.outcomes) {
      const sel =
        out.name.toLowerCase() === 'draw'
          ? 'draw'
          : teamsMatch(out.name, homeTeam)
          ? 'home'
          : teamsMatch(out.name, awayTeam)
          ? 'away'
          : null;
      if (!sel) continue;
      const labelTr =
        sel === 'home'
          ? `${homeTeam} Kazanır (MS 1)`
          : sel === 'away'
          ? `${awayTeam} Kazanır (MS 2)`
          : 'Beraberlik (MS X)';
      const canonicalKey = buildCanonicalMarketKey({ marketType: 'h2h', selection: sel });
      pushBook(
        canonicalKey,
        {
          category: 'main',
          marketKey: 'h2h',
          marketLabelTr: 'Maç Sonucu',
          selectionLabelTr: labelTr,
          europeMarketLabel: `1X2 · ${out.name}`,
        },
        { bookmakerKey, bookmakerName, isSharp, odds: out.price, updatedAt }
      );
    }
    return;
  }

  if (market.key === 'double_chance') {
    for (const out of market.outcomes) {
      const lower = out.name.toLowerCase();
      let sel: '1x' | '12' | 'x2' | null = null;
      let labelTr = '';
      if (lower.includes('home/draw') || lower === '1x') {
        sel = '1x';
        labelTr = `${homeTeam} veya Beraberlik (1X)`;
      } else if (lower.includes('home/away') || lower === '12') {
        sel = '12';
        labelTr = `${homeTeam} veya ${awayTeam} (12)`;
      } else if (lower.includes('draw/away') || lower === 'x2') {
        sel = 'x2';
        labelTr = `Beraberlik veya ${awayTeam} (X2)`;
      }
      if (!sel) continue;
      pushBook(
        buildCanonicalMarketKey({ marketType: 'double_chance', selection: sel }),
        {
          category: 'main',
          marketKey: 'double_chance',
          marketLabelTr: 'Çifte Şans',
          selectionLabelTr: labelTr,
          europeMarketLabel: `Double Chance · ${out.name}`,
        },
        { bookmakerKey, bookmakerName, isSharp, odds: out.price, updatedAt }
      );
    }
    return;
  }

  if (market.key === 'totals' || market.key === 'alternate_totals_corners' || market.key === 'alternate_totals_cards') {
    const isCorner = market.key.includes('corners');
    const isCard = market.key.includes('cards');
    const byPoint = new Map<number, { over?: number; under?: number }>();
    for (const out of market.outcomes) {
      if (out.point === undefined) continue;
      const entry = byPoint.get(out.point) ?? {};
      if (out.name.toLowerCase() === 'over') entry.over = out.price;
      if (out.name.toLowerCase() === 'under') entry.under = out.price;
      byPoint.set(out.point, entry);
    }

    for (const [point, pair] of byPoint.entries()) {
      for (const side of ['over', 'under'] as const) {
        const price = pair[side];
        const opp = pair[side === 'over' ? 'under' : 'over'];
        if (!price) continue;
        const unitTr = isCorner ? 'Korner' : isCard ? 'Kart' : 'Gol';
        const canonicalKey = buildCanonicalMarketKey({
          marketType: isCorner ? 'corners' : isCard ? 'cards' : 'totals',
          line: point,
          selection: side,
        });
        pushBook(
          canonicalKey,
          {
            category: isCorner || isCard ? 'corners_cards' : 'goals',
            marketKey: market.key,
            marketLabelTr: `Toplam ${unitTr} ${point}`,
            selectionLabelTr: `${point} ${unitTr} ${side === 'over' ? 'Üst' : 'Alt'}`,
            europeMarketLabel: `${isCorner ? 'Corners' : isCard ? 'Cards' : 'Goals'} ${side === 'over' ? 'Over' : 'Under'} ${point}`,
            line: point,
          },
          { bookmakerKey, bookmakerName, isSharp, odds: price, oppositeOdds: opp, updatedAt }
        );
      }
    }
    return;
  }

  if (market.key === 'btts') {
    const yes = market.outcomes.find((o) => o.name.toLowerCase() === 'yes')?.price;
    const no = market.outcomes.find((o) => o.name.toLowerCase() === 'no')?.price;
    if (yes) {
      pushBook(
        buildCanonicalMarketKey({ marketType: 'btts', selection: 'yes' }),
        {
          category: 'goals',
          marketKey: 'btts',
          marketLabelTr: 'Karşılıklı Gol',
          selectionLabelTr: 'KG Var',
          europeMarketLabel: 'BTTS · Yes',
        },
        { bookmakerKey, bookmakerName, isSharp, odds: yes, oppositeOdds: no, updatedAt }
      );
    }
    if (no) {
      pushBook(
        buildCanonicalMarketKey({ marketType: 'btts', selection: 'no' }),
        {
          category: 'goals',
          marketKey: 'btts',
          marketLabelTr: 'Karşılıklı Gol',
          selectionLabelTr: 'KG Yok',
          europeMarketLabel: 'BTTS · No',
        },
        { bookmakerKey, bookmakerName, isSharp, odds: no, oppositeOdds: yes, updatedAt }
      );
    }
    return;
  }

  const propTypeMap: Record<
    string,
    'shots_on_target' | 'shots' | 'anytime_goalscorer' | 'assists' | 'card'
  > = {
    player_shots_on_target: 'shots_on_target',
    player_shots_on_target_alternate: 'shots_on_target',
    player_shots: 'shots',
    player_shots_alternate: 'shots',
    player_goal_scorer_anytime: 'anytime_goalscorer',
    player_assists: 'assists',
    player_to_receive_card: 'card',
  };

  const propType = propTypeMap[market.key];
  if (propType) {
    for (const out of market.outcomes) {
      const playerName = (out.description ?? out.name).trim();
      const side = out.name.toLowerCase();
      if (side === 'under' || side === 'no') continue;
      const line = out.point;
      const labels = formatPlayerPropLabelTr(propType, playerName, line);
      const canonicalKey = buildCanonicalMarketKey({
        marketType: propType,
        playerName,
        line,
        selection: 'over',
      });
      pushBook(
        canonicalKey,
        {
          category: 'player_props',
          marketKey: market.key,
          marketLabelTr: labels.marketLabelTr,
          selectionLabelTr: labels.selectionLabelTr,
          europeMarketLabel: labels.europeMarketLabel,
          playerName,
          line,
          ruleNote: labels.ruleNote,
        },
        { bookmakerKey, bookmakerName, isSharp, odds: out.price, updatedAt }
      );
    }
  }
}
