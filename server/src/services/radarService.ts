import {
  config,
  LEAGUE_BY_CODE,
  resolveLeagueInfo,
  TARGET_LEAGUE_CODES,
  TARGET_LEAGUES,
} from '../config.js';
import { normalizeText, teamsMatch } from '../engine/normalize.js';
import { getOddsTrackingMeta, trackOddsMovement } from '../engine/oddsTracker.js';
import { getPlayerFormSummary } from '../engine/playerFormEngine.js';
import { calculateValueMetrics } from '../engine/valueCalculator.js';
import {
  fetchEuropeEventDeepMarkets,
  fetchEuropeLiveEvents,
} from '../providers/europeOddsProvider.js';
import {
  fetchIddaaEventDetailMarkets,
  fetchIddaaLiveEvents,
} from '../providers/iddaaProvider.js';
import {
  fetchKambiEventDeepMarkets,
  fetchUnlimitedEuropeEvents,
} from '../providers/kambiPinnacleProvider.js';
import { getAvailableDateKeys, getDemoMatchBundles } from '../providers/mockDataProvider.js';
import { fetchOddsMathGlobalFeed } from '../providers/oddsMathProvider.js';
import {
  ensureTeamLogosLoaded,
  resolveTeamLogoUrl,
  resolveTeamShortCode,
} from '../providers/teamLogosProvider.js';
import type {
  EuropeLiveEvent,
  IddaaLiveEvent,
  RawMarketOffer,
  RawMatchBundle,
} from '../providers/types.js';
import type {
  DataSourceStatus,
  DroppingOddsItem,
  DroppingOddsResponse,
  FixtureLeagueGroup,
  FixturesResponse,
  FixtureSummary,
  LeagueCode,
  MarketCategory,
  MatchDetailResponse,
  RadarResponse,
  ReferenceMode,
  ValueOpportunity,
} from '../types/shared.js';

const MAX_KICKOFF_DIFF_MS = 18 * 60 * 60 * 1000;
const MAIN_DROPPING_CATEGORIES = new Set<MarketCategory>(['main', 'goals']);

function toIstanbulDateKey(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Istanbul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function formatDateTabMeta(dateKey: string, todayKey: string): {
  date: string;
  label: string;
  shortLabel: string;
} {
  const trWeekdays = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  const trMonths = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  const d = new Date(`${dateKey}T12:00:00+03:00`);
  const today = new Date(`${todayKey}T12:00:00+03:00`);
  const diffDays = Math.round((d.getTime() - today.getTime()) / 86_400_000);

  const label =
    diffDays === -1
      ? 'Dün'
      : diffDays === 0
      ? 'Bugün'
      : diffDays === 1
      ? 'Yarın'
      : trWeekdays[d.getDay()];

  return {
    date: dateKey,
    label,
    shortLabel: `${d.getDate()} ${trMonths[d.getMonth()]}`,
  };
}

function makeShortCode(teamName: string): string {
  return resolveTeamShortCode(teamName);
}

function findMatchingIddaaEvent(
  homeTeam: string,
  awayTeam: string,
  kickoffAt: string,
  iddaaEvents: IddaaLiveEvent[],
  requireTimeWindow: boolean
): IddaaLiveEvent | undefined {
  const targetMs = new Date(kickoffAt).getTime();
  return iddaaEvents.find((ev) => {
    if (!teamsMatch(ev.homeTeam, homeTeam) || !teamsMatch(ev.awayTeam, awayTeam)) {
      return false;
    }
    if (!requireTimeWindow) return true;
    const evMs = new Date(ev.kickoffAt).getTime();
    return Math.abs(evMs - targetMs) <= MAX_KICKOFF_DIFF_MS;
  });
}

function mergeMarketsIntoOffers(
  euOffersMap: EuropeLiveEvent['offersByCanonicalKey'],
  iddaaMarkets: IddaaLiveEvent['markets'],
  iddaaCode?: string
): RawMarketOffer[] {
  const iddaaByKey = new Map(iddaaMarkets.map((m) => [m.canonicalKey, m]));
  const offers: RawMarketOffer[] = [];
  const now = new Date().toISOString();

  for (const [canonicalKey, euOffer] of euOffersMap.entries()) {
    const liveIddaa = iddaaByKey.get(canonicalKey);
    if (!liveIddaa || liveIddaa.odds <= 1.01 || euOffer.bookmakers.length === 0) continue;

    offers.push({
      canonicalKey,
      category: euOffer.category,
      marketKey: euOffer.marketKey,
      marketLabelTr: liveIddaa.marketLabelTr || euOffer.marketLabelTr,
      selectionLabelTr: liveIddaa.selectionLabelTr || euOffer.selectionLabelTr,
      europeMarketLabel: euOffer.europeMarketLabel,
      playerName: euOffer.playerName,
      line: euOffer.line,
      iddaaOdds: liveIddaa.odds,
      iddaaCode,
      ruleNote: liveIddaa.ruleNote ?? euOffer.ruleNote,
      bookmakers: euOffer.bookmakers,
      dataMode: 'live',
      updatedAt: now,
    });
  }

  return offers;
}

/**
 * Canlı Avrupa + Canlı İddaa verilerini eşleştirir.
 * Canlı kaynaklardan biri veya ikisi erişilemezse akıllı hibrit/demo katmanına düşer.
 */
async function loadMergedBundles(): Promise<{
  bundles: RawMatchBundle[];
  europeEvents: EuropeLiveEvent[];
  iddaaEvents: IddaaLiveEvent[];
  sourceStatus: DataSourceStatus;
}> {
  const [iddaaRes] = await Promise.all([
    fetchIddaaLiveEvents(),
    ensureTeamLogosLoaded().catch(() => {}),
  ]);
  const unlimitedRes = await fetchUnlimitedEuropeEvents(iddaaRes.events);

  let europeEvents = unlimitedRes.events;
  let europeProvider: DataSourceStatus['europe']['provider'] =
    unlimitedRes.status === 'live' ? 'kambi-pinnacle' : 'demo';
  let europeStatus: 'live' | 'demo' = unlimitedRes.status;
  let europeLabel =
    unlimitedRes.status === 'live'
      ? 'Pinnacle · Betfair · SBOBET · 1XBET · Unibet'
      : 'Avrupa Simülasyon (Demo)';
  let europeLastSyncAt = unlimitedRes.lastSyncAt;
  let europeNote: string | undefined = unlimitedRes.note;
  let requestsRemaining: number | null = null;
  let requestsUsed: number | null = null;

  // Sadece sinirsiz kaynak bos donerse opsiyonel The Odds API yedegine bak
  if (europeStatus !== 'live') {
    const fallbackRes = await fetchEuropeLiveEvents();
    if (fallbackRes.status === 'live' && fallbackRes.events.length > 0) {
      europeEvents = fallbackRes.events;
      europeProvider = 'the-odds-api';
      europeStatus = 'live';
      europeLabel = 'The Odds API (Yedek)';
      europeLastSyncAt = fallbackRes.lastSyncAt;
      europeNote = fallbackRes.note;
      requestsRemaining = fallbackRes.requestsRemaining;
      requestsUsed = fallbackRes.requestsUsed;
    }
  }

  const demoBundles = getDemoMatchBundles();
  const hasLiveEurope = europeStatus === 'live' && europeEvents.length > 0;
  const hasLiveIddaa = iddaaRes.status === 'live' && iddaaRes.events.length > 0;

  const mode: DataSourceStatus['mode'] =
    hasLiveEurope && hasLiveIddaa ? 'live' : hasLiveEurope || hasLiveIddaa ? 'hybrid' : 'demo';

  const sourceStatus: DataSourceStatus = {
    mode,
    iddaa: {
      status: hasLiveIddaa ? 'live' : 'fallback_demo',
      label: hasLiveIddaa ? 'iddaa.com Canlı Bülten' : 'İddaa Simülasyon (Fallback)',
      lastSyncAt: iddaaRes.lastSyncAt,
      eventCount: hasLiveIddaa ? iddaaRes.events.length : demoBundles.length,
      note: iddaaRes.note,
    },
    europe: {
      provider: europeProvider,
      status: europeStatus,
      label: europeLabel,
      lastSyncAt: europeLastSyncAt,
      requestsRemaining,
      requestsUsed,
      note: europeNote,
    },
    leagues: TARGET_LEAGUES,
  };

  if (!hasLiveEurope) {
    if (hasLiveIddaa) {
      const hybridBundles = demoBundles.map((bundle) =>
        overlayIddaaOntoBundle(bundle, iddaaRes.events)
      );
      return {
        bundles: hybridBundles,
        europeEvents: [],
        iddaaEvents: iddaaRes.events,
        sourceStatus,
      };
    }
    return {
      bundles: demoBundles,
      europeEvents: [],
      iddaaEvents: [],
      sourceStatus,
    };
  }

  const liveBundles: RawMatchBundle[] = europeEvents
    .map((euEv) => buildBundleFromEuropeEvent(euEv, iddaaRes.events))
    .filter((b) => b.offers.length > 0 || !hasLiveIddaa);

  return {
    bundles: liveBundles.length > 0 ? liveBundles : demoBundles,
    europeEvents,
    iddaaEvents: iddaaRes.events,
    sourceStatus,
  };
}

function overlayIddaaOntoBundle(
  bundle: RawMatchBundle,
  iddaaEvents: IddaaLiveEvent[]
): RawMatchBundle {
  const matched = findMatchingIddaaEvent(
    bundle.homeTeam,
    bundle.awayTeam,
    bundle.kickoffAt,
    iddaaEvents,
    true
  );
  if (!matched) return bundle;

  const byKey = new Map(matched.markets.map((m) => [m.canonicalKey, m]));
  let patchedAny = false;
  const offers = bundle.offers.map((o) => {
    const liveM = byKey.get(o.canonicalKey);
    if (!liveM || liveM.odds <= 1.01) return o;
    patchedAny = true;
    return {
      ...o,
      iddaaOdds: liveM.odds,
      dataMode: 'hybrid' as const,
      updatedAt: new Date().toISOString(),
    };
  });

  return {
    ...bundle,
    iddaaEventId: matched.eventId,
    iddaaMatchCode: matched.code || bundle.iddaaMatchCode,
    dataMode: patchedAny ? 'hybrid' : bundle.dataMode,
    offers,
  };
}

function buildBundleFromEuropeEvent(
  euEv: EuropeLiveEvent,
  iddaaEvents: IddaaLiveEvent[]
): RawMatchBundle {
  const matchedIddaa = findMatchingIddaaEvent(
    euEv.homeTeam,
    euEv.awayTeam,
    euEv.kickoffAt,
    iddaaEvents,
    true
  );
  const offers = matchedIddaa
    ? mergeMarketsIntoOffers(euEv.offersByCanonicalKey, matchedIddaa.markets, matchedIddaa.code)
    : [];

  return {
    id: euEv.id,
    leagueCode: euEv.leagueCode,
    leagueName: euEv.leagueName,
    leagueCountry: euEv.leagueCountry,
    leagueFlag: euEv.leagueFlag,
    homeTeam: euEv.homeTeam,
    awayTeam: euEv.awayTeam,
    homeShort: makeShortCode(euEv.homeTeam),
    awayShort: makeShortCode(euEv.awayTeam),
    kickoffAt: euEv.kickoffAt,
    dateKey: toIstanbulDateKey(euEv.kickoffAt),
    // Sadece gercekten baslamis (ev.s === 1 && kickoffMs <= now) maclar LIVE olur
    status: matchedIddaa?.isLive ? 'LIVE' : 'NS',
    iddaaEventId: matchedIddaa?.eventId,
    iddaaMatchCode: matchedIddaa?.code,
    dataMode: matchedIddaa ? 'live' : 'hybrid',
    offers,
  };
}

function evaluateBundleOpportunities(
  bundle: RawMatchBundle,
  reference: ReferenceMode,
  minEdge: number
): ValueOpportunity[] {
  const league = resolveLeagueInfo(
    bundle.leagueCode,
    bundle.leagueName,
    bundle.leagueCountry,
    bundle.leagueFlag
  );

  return bundle.offers.map((offer) => {
    const metrics = calculateValueMetrics({
      iddaaOdds: offer.iddaaOdds,
      bookmakers: offer.bookmakers,
      reference,
      minEdgePct: minEdge,
    });
    const id = `${bundle.id}::${offer.canonicalKey}`;
    const oddsMovement = trackOddsMovement({
      id,
      currentEuropeAvgOdds: metrics.europeAvgOdds,
      currentIddaaOdds: offer.iddaaOdds,
      bookmakers: offer.bookmakers,
      seedOpeningEuropeAvg: offer.openingEuropeAvgOdds,
      seedOpeningIddaa: offer.openingIddaaOdds,
    });
    const playerForm =
      offer.category === 'player_props'
        ? getPlayerFormSummary({
            playerName: offer.playerName,
            marketKey: offer.marketKey,
            line: offer.line,
            fairProbability: metrics.fairProbability,
          })
        : undefined;

    return {
      id,
      matchId: bundle.id,
      leagueCode: bundle.leagueCode,
      leagueName: league.name,
      leagueFlag: league.flag,
      homeTeam: bundle.homeTeam,
      awayTeam: bundle.awayTeam,
      kickoffAt: bundle.kickoffAt,
      matchStatus: bundle.status,
      minute: bundle.minute,
      score: bundle.score,

      category: offer.category,
      marketKey: offer.marketKey,
      marketLabelTr: offer.marketLabelTr,
      selectionLabelTr: offer.selectionLabelTr,
      europeMarketLabel: offer.europeMarketLabel,
      playerName: offer.playerName,
      line: offer.line,

      iddaaOdds: offer.iddaaOdds,
      europeAvgOdds: metrics.europeAvgOdds,
      europeMinOdds: metrics.europeMinOdds,
      europeMaxOdds: metrics.europeMaxOdds,
      sharpOdds: metrics.sharpOdds,
      fairOdds: metrics.fairOdds,
      fairProbability: metrics.fairProbability,

      oddsDiff: metrics.oddsDiff,
      valuePct: metrics.activeValuePct,
      edgeVsEuropeAvgPct: metrics.edgeVsEuropeAvgPct,
      evPct: metrics.evPct,
      edgeVsSharpPct: metrics.edgeVsSharpPct,

      kellyQuarterPct: metrics.kellyQuarterPct,
      tier: metrics.tier,
      isValue: metrics.isValue,

      bookmakers: [...offer.bookmakers].sort((a, b) => a.odds - b.odds),
      bookmakerCount: offer.bookmakers.length,
      ruleNote: offer.ruleNote,
      iddaaCode: offer.iddaaCode,
      iddaaMatchCode: bundle.iddaaMatchCode,
      oddsMovement,
      playerForm,
      dataMode: offer.dataMode,
      updatedAt: offer.updatedAt,
    };
  });
}

function toFixtureSummary(
  bundle: RawMatchBundle,
  opportunities: ValueOpportunity[]
): FixtureSummary {
  const league = resolveLeagueInfo(
    bundle.leagueCode,
    bundle.leagueName,
    bundle.leagueCountry,
    bundle.leagueFlag
  );
  const valueOpps = opportunities
    .filter((o) => o.isValue)
    .sort((a, b) => b.valuePct - a.valuePct);
  const top = valueOpps[0] ?? null;

  return {
    id: bundle.id,
    leagueCode: bundle.leagueCode,
    leagueName: league.name,
    leagueShortName: league.shortName,
    leagueCountry: league.country,
    leagueFlag: league.flag,
    homeTeam: bundle.homeTeam,
    awayTeam: bundle.awayTeam,
    homeShort: bundle.homeShort || resolveTeamShortCode(bundle.homeTeam),
    awayShort: bundle.awayShort || resolveTeamShortCode(bundle.awayTeam),
    homeLogoUrl: resolveTeamLogoUrl(bundle.homeTeam),
    awayLogoUrl: resolveTeamLogoUrl(bundle.awayTeam),
    kickoffAt: bundle.kickoffAt,
    dateKey: bundle.dateKey,
    status: bundle.status,
    minute: bundle.minute,
    score: bundle.score,
    iddaaMatchCode: bundle.iddaaMatchCode,
    totalComparedMarkets: opportunities.length,
    valueCount: valueOpps.length,
    playerPropValueCount: valueOpps.filter((o) => o.category === 'player_props').length,
    topValuePct: top ? top.valuePct : null,
    topOpportunityPreview: top
      ? {
          label: top.selectionLabelTr,
          iddaaOdds: top.iddaaOdds,
          europeAvgOdds: top.europeAvgOdds,
          valuePct: top.valuePct,
          category: top.category,
        }
      : null,
    dataMode: bundle.dataMode,
  };
}

export async function getSystemStatus(): Promise<DataSourceStatus> {
  const { sourceStatus } = await loadMergedBundles();
  return sourceStatus;
}

export async function getFixtures(params: {
  date?: string;
  league?: LeagueCode | 'all';
  search?: string;
  minEdge: number;
  reference: ReferenceMode;
}): Promise<FixturesResponse> {
  const { bundles, sourceStatus } = await loadMergedBundles();
  const baseDates = getAvailableDateKeys();
  const todayKey = baseDates[0].date;

  // Fikstur sekmesi 9 ana lig kapsaminda kalir (Value Radar ve Dusenler tum dunya liglerini tarar)
  const evaluatedAll = bundles
    .filter((b) => b.dateKey >= todayKey && TARGET_LEAGUE_CODES.has(b.leagueCode))
    .map((b) => ({
      bundle: b,
      opps: evaluateBundleOpportunities(b, params.reference, params.minEdge),
    }));

  // Dinamik tarih seridi: bugun + gercekten mac olan yaklasan gunler (dun/gecmis gunler yok)
  const dateSet = new Set<string>(baseDates.map((d) => d.date));
  for (const { bundle } of evaluatedAll) {
    if (bundle.dateKey >= todayKey) {
      dateSet.add(bundle.dateKey);
    }
  }
  const sortedDates = Array.from(dateSet)
    .filter((d) => d >= todayKey)
    .sort()
    .slice(0, 7);

  const availableDates = sortedDates.map((dateKey) => {
    const ofDate = evaluatedAll.filter((item) => item.bundle.dateKey === dateKey);
    return {
      ...formatDateTabMeta(dateKey, todayKey),
      matchCount: ofDate.length,
      valueCount: ofDate.reduce(
        (sum, item) => sum + item.opps.filter((o) => o.isValue).length,
        0
      ),
    };
  });

  // Kullanici tarih belirtmediyse: bugunde mac varsa bugunu, yoksa mac olan ilk yaklasan gunu sec
  let selectedDate = params.date && params.date >= todayKey ? params.date : undefined;
  if (!selectedDate) {
    const todayHasMatches = availableDates.some((d) => d.date === todayKey && d.matchCount > 0);
    if (todayHasMatches) {
      selectedDate = todayKey;
    } else {
      const firstUpcoming = availableDates.find((d) => d.date >= todayKey && d.matchCount > 0);
      selectedDate = firstUpcoming?.date ?? todayKey;
    }
  }

  const q = params.search ? normalizeText(params.search) : '';
  const filtered = evaluatedAll.filter(({ bundle, opps }) => {
    if (bundle.dateKey !== selectedDate) return false;
    if (params.league && params.league !== 'all' && bundle.leagueCode !== params.league) {
      return false;
    }
    if (q) {
      const league = resolveLeagueInfo(
        bundle.leagueCode,
        bundle.leagueName,
        bundle.leagueCountry,
        bundle.leagueFlag
      );
      const hay = normalizeText(
        `${bundle.homeTeam} ${bundle.awayTeam} ${league.name} ${opps
          .map((o) => o.playerName ?? '')
          .join(' ')}`
      );
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const groupedMap = new Map<LeagueCode, FixtureSummary[]>();
  for (const { bundle, opps } of filtered) {
    const summary = toFixtureSummary(bundle, opps);
    const arr = groupedMap.get(bundle.leagueCode) ?? [];
    arr.push(summary);
    groupedMap.set(bundle.leagueCode, arr);
  }

  const groups: FixtureLeagueGroup[] = Array.from(groupedMap.entries())
    .sort(([a], [b]) => LEAGUE_BY_CODE[a].priority - LEAGUE_BY_CODE[b].priority)
    .map(([leagueCode, matches]) => {
      matches.sort((a, b) => a.kickoffAt.localeCompare(b.kickoffAt));
      return {
        league: LEAGUE_BY_CODE[leagueCode],
        matches,
        totalValueCount: matches.reduce((sum, m) => sum + m.valueCount, 0),
      };
    });

  return {
    date: selectedDate,
    availableDates,
    reference: params.reference,
    minEdge: params.minEdge,
    totalMatches: filtered.length,
    totalValueOpportunities: groups.reduce((s, g) => s + g.totalValueCount, 0),
    groups,
    sourceStatus,
  };
}

async function enrichBundleDeep(
  bundle: RawMatchBundle,
  europeEvents: EuropeLiveEvent[],
  sourceStatus: DataSourceStatus
): Promise<RawMatchBundle> {
  if (sourceStatus.europe.status !== 'live' || !bundle.iddaaEventId) {
    return bundle;
  }

  const league = resolveLeagueInfo(
    bundle.leagueCode,
    bundle.leagueName,
    bundle.leagueCountry,
    bundle.leagueFlag
  );
  const deepEuPromise = bundle.id.startsWith('kambi_')
    ? fetchKambiEventDeepMarkets(
        bundle.id,
        bundle.leagueCode,
        bundle.homeTeam,
        bundle.awayTeam,
        bundle.kickoffAt
      )
    : bundle.leagueCode !== 'other'
    ? fetchEuropeEventDeepMarkets(bundle.leagueCode, bundle.id, league.supportsFreePlayerProps)
    : Promise.resolve(null);

  const [deepEu, deepIddaa] = await Promise.all([
    deepEuPromise,
    fetchIddaaEventDetailMarkets(bundle.iddaaEventId, bundle.homeTeam, bundle.awayTeam),
  ]);

  const baseEu = europeEvents.find((e) => e.id === bundle.id);
  if (deepIddaa.length === 0 || (!baseEu && !deepEu)) {
    return bundle;
  }

  const mergedEuMap: EuropeLiveEvent['offersByCanonicalKey'] = new Map();
  if (baseEu) {
    for (const [k, v] of baseEu.offersByCanonicalKey.entries()) {
      mergedEuMap.set(k, { ...v, bookmakers: [...v.bookmakers] });
    }
  }
  if (deepEu) {
    for (const [k, v] of deepEu.offersByCanonicalKey.entries()) {
      const existing = mergedEuMap.get(k);
      if (existing) {
        for (const bm of v.bookmakers) {
          if (!existing.bookmakers.some((b) => b.bookmakerKey === bm.bookmakerKey)) {
            existing.bookmakers.push(bm);
          }
        }
      } else {
        mergedEuMap.set(k, { ...v, bookmakers: [...v.bookmakers] });
      }
    }
  }

  const deepOffers = mergeMarketsIntoOffers(mergedEuMap, deepIddaa, bundle.iddaaMatchCode);
  return deepOffers.length > bundle.offers.length ? { ...bundle, offers: deepOffers } : bundle;
}

export async function getMatchDetail(params: {
  matchId: string;
  minEdge: number;
  category?: MarketCategory | 'all';
  reference: ReferenceMode;
  showAll: boolean;
}): Promise<MatchDetailResponse | null> {
  const { bundles, europeEvents, sourceStatus } = await loadMergedBundles();
  let baseBundle = bundles.find((b) => b.id === params.matchId);
  if (!baseBundle && params.matchId.startsWith('om_')) {
    const omFeed = await fetchOddsMathGlobalFeed().catch(() => null);
    const omId = params.matchId.replace('om_', '');
    const omDrop = omFeed?.drops.find((d) => d.oddsMathEventId === omId);
    if (omDrop) {
      baseBundle = bundles.find(
        (b) =>
          teamsMatch(b.homeTeam, omDrop.homeTeam) &&
          teamsMatch(b.awayTeam, omDrop.awayTeam) &&
          Math.abs(Date.parse(b.kickoffAt) - Date.parse(omDrop.kickoffAt)) <= MAX_KICKOFF_DIFF_MS
      );
    }
  }
  if (!baseBundle) return null;

  const bundle = await enrichBundleDeep(baseBundle, europeEvents, sourceStatus);

  const allEvaluated = evaluateBundleOpportunities(bundle, params.reference, params.minEdge).sort(
    (a, b) => b.valuePct - a.valuePct
  );
  const valueOnly = allEvaluated.filter((o) => o.isValue);

  const categoryCounts: Record<MarketCategory, number> = {
    player_props: 0,
    main: 0,
    goals: 0,
    corners_cards: 0,
    handicap: 0,
  };
  const countSource = params.showAll ? allEvaluated : valueOnly;
  for (const opp of countSource) {
    categoryCounts[opp.category] += 1;
  }

  let visible = params.showAll ? allEvaluated : valueOnly;
  if (params.category && params.category !== 'all') {
    visible = visible.filter((o) => o.category === params.category);
  }

  return {
    match: toFixtureSummary(bundle, allEvaluated),
    reference: params.reference,
    minEdge: params.minEdge,
    showAll: params.showAll,
    valueCount: valueOnly.length,
    totalComparedCount: allEvaluated.length,
    categoryCounts,
    opportunities: visible,
    sourceStatus,
  };
}

export async function getValueRadar(params: {
  date?: string;
  league?: LeagueCode | 'all';
  category?: MarketCategory | 'all';
  minEdge: number;
  reference: ReferenceMode;
  sort: 'diff' | 'edge' | 'odds' | 'kickoff';
  droppingOnly?: boolean;
}): Promise<RadarResponse> {
  const { bundles, europeEvents, sourceStatus } = await loadMergedBundles();
  const baseDates = getAvailableDateKeys();
  const todayKey = baseDates[0].date;

  // Varsayilan kapsam: tum yaklasan dunya bulteni (lig ve tarih kisiti olmadan)
  const selectedDate = params.date ?? 'all';

  const candidateBundles = bundles.filter((bundle) => {
    if (bundle.dateKey < todayKey) return false;
    if (selectedDate !== 'all' && bundle.dateKey !== selectedDate) return false;
    if (params.league && params.league !== 'all' && bundle.leagueCode !== params.league) return false;
    return true;
  });

  // Sinirsiz Kambi + Iddaa modunda en yakin 10 Kambi macinin derin marketlerini 5'erli grupla tara (hizli & RAM dostu)
  let enrichedBundles = candidateBundles;
  if (sourceStatus.europe.provider === 'kambi-pinnacle') {
    const kambiToEnrich = candidateBundles
      .filter((b) => b.id.startsWith('kambi_') && Boolean(b.iddaaEventId))
      .sort((a, b) => a.kickoffAt.localeCompare(b.kickoffAt))
      .slice(0, 10);

    const enrichedById = new Map<string, RawMatchBundle>();
    for (let i = 0; i < kambiToEnrich.length; i += 5) {
      const batch = kambiToEnrich.slice(i, i + 5);
      const res = await Promise.all(
        batch.map((b) => enrichBundleDeep(b, europeEvents, sourceStatus))
      );
      for (const item of res) {
        enrichedById.set(item.id, item);
      }
    }

    enrichedBundles = candidateBundles.map((b) => enrichedById.get(b.id) ?? b);
  }

  const opportunities: ValueOpportunity[] = [];
  for (const bundle of enrichedBundles) {
    const evaluated = evaluateBundleOpportunities(bundle, params.reference, params.minEdge);
    for (const opp of evaluated) {
      if (!opp.isValue) continue;
      if (params.category && params.category !== 'all' && opp.category !== params.category) {
        continue;
      }
      if (params.droppingOnly && !opp.oddsMovement?.isSharpDrop) {
        continue;
      }

      // Canli veride gercekci olmayan sapmalari ele:
      // 1) Sharp burolar (Pinnacle/BetInAsia) Iddaa'dan zaten yuksekse sahte deger degildir
      // 2) Sadece oyuncu bahislerinde tek yumusak buronun (orn. 8+ sut 7.00 vs 19.25) uc tavan fiyatlamasini ele
      if (opp.dataMode === 'live') {
        if (opp.sharpOdds !== null && opp.iddaaOdds <= opp.sharpOdds) {
          continue;
        }
        if (
          opp.category === 'player_props' &&
          opp.bookmakerCount === 1 &&
          opp.sharpOdds === null &&
          (opp.europeAvgOdds > 4.5 || opp.iddaaOdds / opp.europeAvgOdds > 1.75)
        ) {
          continue;
        }
      }

      opportunities.push(opp);
    }
  }

  if (params.sort === 'diff') {
    opportunities.sort((a, b) => b.oddsDiff - a.oddsDiff || b.valuePct - a.valuePct);
  } else if (params.sort === 'odds') {
    opportunities.sort((a, b) => b.iddaaOdds - a.iddaaOdds);
  } else if (params.sort === 'kickoff') {
    opportunities.sort((a, b) => a.kickoffAt.localeCompare(b.kickoffAt));
  } else {
    opportunities.sort((a, b) => b.valuePct - a.valuePct);
  }

  const totalCount = opportunities.length;
  const extremeCount = opportunities.filter((o) => o.tier === 'EXTREME').length;
  const avgValuePct =
    totalCount > 0
      ? Math.round((opportunities.reduce((s, o) => s + o.valuePct, 0) / totalCount) * 10) / 10
      : 0;
  const topValuePct =
    totalCount > 0 ? Math.max(...opportunities.map((o) => o.valuePct)) : 0;

  return {
    date: selectedDate,
    reference: params.reference,
    minEdge: params.minEdge,
    totalCount,
    extremeCount,
    avgValuePct,
    topValuePct,
    opportunities,
    sourceStatus,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Lig farketmeksizin, Iddaa bulteninde bulunan tum baslamamis (mac onu) dunya maclarinda
 * Avrupa ana marketlerindeki (MS 1X2, Alt/Ust, Cifte Sans) son 7 gunluk acilis -> guncel
 * en sert dususleri dogrudan ve hizli (~1.5s) sekilde siralar.
 */
export async function getDroppingOdds(): Promise<DroppingOddsResponse> {
  const [iddaaRes, oddsMathFeed] = await Promise.all([
    fetchIddaaLiveEvents(),
    fetchOddsMathGlobalFeed().catch(() => null),
  ]);

  const nowIso = new Date().toISOString();
  const hasLiveIddaa = iddaaRes.status === 'live' && iddaaRes.events.length > 0;
  const hasLiveDrops = Boolean(oddsMathFeed && oddsMathFeed.drops.length > 0);

  // Canli mod aktifse Pinnacle/Kambi beklemeden dogrudan Iddaa + 7 gunluk OddsMath dususlerini eslestir (~1.5s)
  if (hasLiveIddaa && hasLiveDrops && oddsMathFeed) {
    const itemsByKey = new Map<string, DroppingOddsItem>();

    for (const drop of oddsMathFeed.drops) {
      const matchedIddaa = findMatchingIddaaEvent(
        drop.homeTeam,
        drop.awayTeam,
        drop.kickoffAt,
        iddaaRes.events,
        true
      );
      if (!matchedIddaa || matchedIddaa.isLive) continue;

      const iddaaMarket = matchedIddaa.markets.find((m) => m.canonicalKey === drop.canonicalKey);
      if (!iddaaMarket || iddaaMarket.odds <= 1.01) continue;

      const matchId = `om_${drop.oddsMathEventId}`;
      const dedupKey = `${matchedIddaa.eventId}::${drop.canonicalKey}`;
      const iddaaOddsDiff = round2(iddaaMarket.odds - drop.currentEuropeAvgOdds);

      const league = resolveLeagueInfo(
        drop.leagueCode,
        drop.leagueName,
        drop.country,
        drop.leagueFlag
      );

      itemsByKey.set(dedupKey, {
        id: `${matchId}::${drop.canonicalKey}`,
        matchId,
        leagueCode: drop.leagueCode,
        leagueName: league.name,
        leagueFlag: league.flag,
        homeTeam: matchedIddaa.homeTeam || drop.homeTeam,
        awayTeam: matchedIddaa.awayTeam || drop.awayTeam,
        kickoffAt: matchedIddaa.kickoffAt || drop.kickoffAt,
        matchStatus: 'NS',

        category: drop.category,
        marketKey: drop.marketKey,
        marketLabelTr: iddaaMarket.marketLabelTr || drop.marketLabelTr,
        selectionLabelTr: iddaaMarket.selectionLabelTr || drop.selectionLabelTr,
        europeMarketLabel: drop.europeMarketLabel,

        openingEuropeAvgOdds: drop.openingEuropeAvgOdds,
        currentEuropeAvgOdds: drop.currentEuropeAvgOdds,
        europeChangePct: drop.europeChangePct,
        europeDiff: drop.europeDiff,

        iddaaOdds: iddaaMarket.odds,
        openingIddaaOdds: iddaaMarket.odds,
        iddaaChangePct: 0,
        isIddaaHigher: iddaaMarket.odds > drop.currentEuropeAvgOdds,
        iddaaOddsDiff,
        isSharpDrop: drop.europeChangePct <= -8,

        bookmakers: drop.bookmakers,
        bookmakerCount: drop.bookmakers.length,
        iddaaMatchCode: matchedIddaa.code,
        trackedSince: new Date(Date.now() - 7 * 86_400_000).toISOString(),
        dataMode: 'live',
        updatedAt: nowIso,
      });
    }

    const items = Array.from(itemsByKey.values()).sort(
      (a, b) => a.europeChangePct - b.europeChangePct || a.europeDiff - b.europeDiff
    );

    const sourceStatus: DataSourceStatus = {
      mode: 'live',
      iddaa: {
        status: 'live',
        label: 'iddaa.com Canlı Bülten',
        lastSyncAt: iddaaRes.lastSyncAt,
        eventCount: iddaaRes.events.length,
        note: iddaaRes.note,
      },
      europe: {
        provider: 'kambi-pinnacle',
        status: 'live',
        label: '1XBET · Marathonbet · Betway · SBOBET',
        lastSyncAt: new Date(oddsMathFeed.fetchedAt).toISOString(),
        requestsRemaining: null,
        requestsUsed: null,
        note: `Son 7 günlük açılış → güncel Avrupa oran düşüşleri (${items.length} İddaa eşleşmesi).`,
      },
      leagues: TARGET_LEAGUES,
    };

    return {
      totalCount: items.length,
      sharpDropCount: items.filter((i) => i.isSharpDrop).length,
      trackedMatchesCount: iddaaRes.events.length,
      trackedMarketsCount: items.length,
      trackingStartedAt: new Date(Date.now() - 7 * 86_400_000).toISOString(),
      items,
      sourceStatus,
    };
  }

  // Test/Demo fallback (canli kaynak kapaliysa)
  const { bundles, sourceStatus } = await loadMergedBundles();
  const baseDates = getAvailableDateKeys();
  const todayKey = baseDates[0].date;

  const eligibleBundles = bundles.filter(
    (b) => b.dateKey >= todayKey && b.status === 'NS' && b.offers.length > 0
  );

  let trackedMarketsCount = 0;
  const items: DroppingOddsItem[] = [];

  for (const bundle of eligibleBundles) {
    const league = resolveLeagueInfo(
      bundle.leagueCode,
      bundle.leagueName,
      bundle.leagueCountry,
      bundle.leagueFlag
    );

    for (const offer of bundle.offers) {
      if (!MAIN_DROPPING_CATEGORIES.has(offer.category)) continue;
      if (offer.iddaaOdds <= 1.01 || offer.bookmakers.length === 0) continue;

      const metrics = calculateValueMetrics({
        iddaaOdds: offer.iddaaOdds,
        bookmakers: offer.bookmakers,
        reference: 'europeAvg',
        minEdgePct: 0,
      });
      if (metrics.europeAvgOdds <= 1.01) continue;

      trackedMarketsCount += 1;

      const id = `${bundle.id}::${offer.canonicalKey}`;
      const movement = trackOddsMovement({
        id,
        currentEuropeAvgOdds: metrics.europeAvgOdds,
        currentIddaaOdds: offer.iddaaOdds,
        bookmakers: offer.bookmakers,
        seedOpeningEuropeAvg: offer.openingEuropeAvgOdds,
        seedOpeningIddaa: offer.openingIddaaOdds,
      });

      if (!movement || movement.europeChangePct > -0.5) continue;

      const europeDiff = round2(movement.currentEuropeAvgOdds - movement.openingEuropeAvgOdds);
      const iddaaOddsDiff = round2(offer.iddaaOdds - movement.currentEuropeAvgOdds);

      items.push({
        id,
        matchId: bundle.id,
        leagueCode: bundle.leagueCode,
        leagueName: league.name,
        leagueFlag: league.flag,
        homeTeam: bundle.homeTeam,
        awayTeam: bundle.awayTeam,
        kickoffAt: bundle.kickoffAt,
        matchStatus: bundle.status,

        category: offer.category,
        marketKey: offer.marketKey,
        marketLabelTr: offer.marketLabelTr,
        selectionLabelTr: offer.selectionLabelTr,
        europeMarketLabel: offer.europeMarketLabel,

        openingEuropeAvgOdds: movement.openingEuropeAvgOdds,
        currentEuropeAvgOdds: movement.currentEuropeAvgOdds,
        europeChangePct: movement.europeChangePct,
        europeDiff,

        iddaaOdds: offer.iddaaOdds,
        openingIddaaOdds: movement.openingIddaaOdds,
        iddaaChangePct: movement.iddaaChangePct,
        isIddaaHigher: offer.iddaaOdds > movement.currentEuropeAvgOdds,
        iddaaOddsDiff,
        isSharpDrop: movement.europeChangePct <= -8,

        bookmakers: [...offer.bookmakers].sort((a, b) => a.odds - b.odds),
        bookmakerCount: offer.bookmakers.length,
        iddaaMatchCode: bundle.iddaaMatchCode,
        trackedSince: movement.trackedSince,
        dataMode: offer.dataMode,
        updatedAt: offer.updatedAt,
      });
    }
  }

  items.sort((a, b) => a.europeChangePct - b.europeChangePct || a.europeDiff - b.europeDiff);
  const meta = getOddsTrackingMeta();

  return {
    totalCount: items.length,
    sharpDropCount: items.filter((i) => i.isSharpDrop).length,
    trackedMatchesCount: eligibleBundles.length,
    trackedMarketsCount,
    trackingStartedAt: meta.trackingStartedAt,
    items,
    sourceStatus,
  };
}
