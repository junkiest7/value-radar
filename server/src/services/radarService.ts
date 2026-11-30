import { LEAGUE_BY_CODE, TARGET_LEAGUES } from '../config.js';
import { normalizeText, teamsMatch } from '../engine/normalize.js';
import { calculateValueMetrics } from '../engine/valueCalculator.js';
import {
  fetchEuropeEventDeepMarkets,
  fetchEuropeLiveEvents,
} from '../providers/europeOddsProvider.js';
import { fetchIddaaLiveEvents } from '../providers/iddaaProvider.js';
import { getAvailableDateKeys, getDemoMatchBundles } from '../providers/mockDataProvider.js';
import type { EuropeLiveEvent, IddaaLiveEvent, RawMarketOffer, RawMatchBundle } from '../providers/types.js';
import type {
  DataSourceStatus,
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

function makeShortCode(teamName: string): string {
  const words = teamName
    .replace(/[^A-Za-zÇĞİÖŞÜçğıöşü\s]/g, '')
    .trim()
    .split(/\s+/);
  if (words.length >= 2) {
    return (words[0].slice(0, 2) + words[1].slice(0, 1)).toUpperCase();
  }
  return teamName.slice(0, 3).toUpperCase();
}

/**
 * Canlı Avrupa + Canlı İddaa verilerini eşleştirir.
 * Eğer canlı kaynaklardan biri veya ikisi erişilemezse akıllı hibrit/demo katmanına düşer.
 */
async function loadMergedBundles(): Promise<{
  bundles: RawMatchBundle[];
  sourceStatus: DataSourceStatus;
}> {
  const [iddaaRes, europeRes] = await Promise.all([
    fetchIddaaLiveEvents(),
    fetchEuropeLiveEvents(),
  ]);

  const demoBundles = getDemoMatchBundles();
  const hasLiveEurope = europeRes.status === 'live' && europeRes.events.length > 0;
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
      provider: hasLiveEurope ? 'the-odds-api' : 'demo',
      status: hasLiveEurope ? 'live' : 'demo',
      label: hasLiveEurope ? 'The Odds API (Avrupa Canlı)' : 'Avrupa Simülasyon (Demo)',
      lastSyncAt: europeRes.lastSyncAt,
      requestsRemaining: europeRes.requestsRemaining,
      requestsUsed: europeRes.requestsUsed,
      note: europeRes.note,
    },
    leagues: TARGET_LEAGUES,
  };

  if (!hasLiveEurope) {
    // Canli Avrupa yoksa demo veriyle (eger canli iddaa varsa eslesen maclarda canli iddaa oranlarini ustune yazarak) calis
    if (hasLiveIddaa) {
      const hybridBundles = demoBundles.map((bundle) =>
        overlayIddaaOntoBundle(bundle, iddaaRes.events)
      );
      return { bundles: hybridBundles, sourceStatus };
    }
    return { bundles: demoBundles, sourceStatus };
  }

  // Canlı The Odds API maçlarını İddaa canlı bülten (veya yoksa demo/sentetik İddaa) ile birleştir
  const liveBundles: RawMatchBundle[] = europeRes.events.map((euEv) =>
    buildBundleFromEuropeEvent(euEv, iddaaRes.events)
  );

  // Eğer canlı listede bugün için çok az maç varsa (ör. milli ara) kullanıcıya boş ekran göstermemek için demo maçları eklemiyoruz; sadece canlıları döndürürüz
  return {
    bundles: liveBundles.length > 0 ? liveBundles : demoBundles,
    sourceStatus,
  };
}

function overlayIddaaOntoBundle(
  bundle: RawMatchBundle,
  iddaaEvents: IddaaLiveEvent[]
): RawMatchBundle {
  const matched = iddaaEvents.find(
    (ev) => teamsMatch(ev.homeTeam, bundle.homeTeam) && teamsMatch(ev.awayTeam, bundle.awayTeam)
  );
  if (!matched) return bundle;

  const byKey = new Map(matched.markets.map((m) => [m.canonicalKey, m]));
  let patchedAny = false;
  const offers = bundle.offers.map((o) => {
    const liveM = byKey.get(o.canonicalKey);
    if (!liveM) return o;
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
    iddaaMatchCode: matched.code || bundle.iddaaMatchCode,
    dataMode: patchedAny ? 'hybrid' : bundle.dataMode,
    offers,
  };
}

function buildBundleFromEuropeEvent(
  euEv: EuropeLiveEvent,
  iddaaEvents: IddaaLiveEvent[]
): RawMatchBundle {
  const matchedIddaa = iddaaEvents.find(
    (ev) => teamsMatch(ev.homeTeam, euEv.homeTeam) && teamsMatch(ev.awayTeam, euEv.awayTeam)
  );
  const iddaaByKey = new Map((matchedIddaa?.markets ?? []).map((m) => [m.canonicalKey, m]));
  const offers: RawMarketOffer[] = [];
  const now = new Date().toISOString();

  for (const [canonicalKey, euOffer] of euEv.offersByCanonicalKey.entries()) {
    const liveIddaa = iddaaByKey.get(canonicalKey);
    if (!liveIddaa) continue;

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
      iddaaCode: matchedIddaa?.code,
      ruleNote: liveIddaa.ruleNote ?? euOffer.ruleNote,
      bookmakers: euOffer.bookmakers,
      dataMode: 'live',
      updatedAt: now,
    });
  }

  return {
    id: euEv.id,
    leagueCode: euEv.leagueCode,
    homeTeam: euEv.homeTeam,
    awayTeam: euEv.awayTeam,
    homeShort: makeShortCode(euEv.homeTeam),
    awayShort: makeShortCode(euEv.awayTeam),
    kickoffAt: euEv.kickoffAt,
    dateKey: toIstanbulDateKey(euEv.kickoffAt),
    status: matchedIddaa?.isLive ? 'LIVE' : 'NS',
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
  const league = LEAGUE_BY_CODE[bundle.leagueCode];

  return bundle.offers.map((offer) => {
    const metrics = calculateValueMetrics({
      iddaaOdds: offer.iddaaOdds,
      bookmakers: offer.bookmakers,
      reference,
      minEdgePct: minEdge,
    });

    return {
      id: `${bundle.id}::${offer.canonicalKey}`,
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
      dataMode: offer.dataMode,
      updatedAt: offer.updatedAt,
    };
  });
}

function toFixtureSummary(
  bundle: RawMatchBundle,
  opportunities: ValueOpportunity[]
): FixtureSummary {
  const league = LEAGUE_BY_CODE[bundle.leagueCode];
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
    homeShort: bundle.homeShort,
    awayShort: bundle.awayShort,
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
  const selectedDate = params.date || baseDates[1].date; // Bugün

  // Her tarih için maç ve fırsat sayılarını hesapla
  const evaluatedAll = bundles.map((b) => ({
    bundle: b,
    opps: evaluateBundleOpportunities(b, params.reference, params.minEdge),
  }));

  const availableDates = baseDates.map((d) => {
    const ofDate = evaluatedAll.filter((item) => item.bundle.dateKey === d.date);
    return {
      ...d,
      matchCount: ofDate.length,
      valueCount: ofDate.reduce(
        (sum, item) => sum + item.opps.filter((o) => o.isValue).length,
        0
      ),
    };
  });

  const q = params.search ? normalizeText(params.search) : '';
  const filtered = evaluatedAll.filter(({ bundle, opps }) => {
    if (bundle.dateKey !== selectedDate) return false;
    if (params.league && params.league !== 'all' && bundle.leagueCode !== params.league) {
      return false;
    }
    if (q) {
      const hay = normalizeText(
        `${bundle.homeTeam} ${bundle.awayTeam} ${LEAGUE_BY_CODE[bundle.leagueCode].name} ${opps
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

export async function getMatchDetail(params: {
  matchId: string;
  minEdge: number;
  category?: MarketCategory | 'all';
  reference: ReferenceMode;
  showAll: boolean;
}): Promise<MatchDetailResponse | null> {
  const { bundles, sourceStatus } = await loadMergedBundles();
  const bundle = bundles.find((b) => b.id === params.matchId);
  if (!bundle) return null;

  // Eğer canlı Avrupa modundaysak maç detayında on-demand player props/yan market çekmeyi dene
  if (sourceStatus.europe.status === 'live') {
    const league = LEAGUE_BY_CODE[bundle.leagueCode];
    await fetchEuropeEventDeepMarkets(bundle.leagueCode, bundle.id, league.supportsFreePlayerProps);
  }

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
  sort: 'edge' | 'odds' | 'kickoff';
}): Promise<RadarResponse> {
  const { bundles, sourceStatus } = await loadMergedBundles();
  const baseDates = getAvailableDateKeys();
  const selectedDate = params.date || baseDates[1].date;

  const opportunities: ValueOpportunity[] = [];
  for (const bundle of bundles) {
    if (selectedDate !== 'all' && bundle.dateKey !== selectedDate) continue;
    if (params.league && params.league !== 'all' && bundle.leagueCode !== params.league) continue;

    const evaluated = evaluateBundleOpportunities(bundle, params.reference, params.minEdge);
    for (const opp of evaluated) {
      if (!opp.isValue) continue;
      if (params.category && params.category !== 'all' && opp.category !== params.category) {
        continue;
      }
      opportunities.push(opp);
    }
  }

  if (params.sort === 'odds') {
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
