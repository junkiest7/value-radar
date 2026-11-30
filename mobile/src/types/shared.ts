export type LeagueCode =
  | 'super_lig'
  | 'premier_league'
  | 'la_liga'
  | 'serie_a'
  | 'bundesliga'
  | 'ligue_1'
  | 'champions_league'
  | 'europa_league'
  | 'conference_league'
  | 'other';

export interface LeagueInfo {
  code: LeagueCode;
  name: string;
  shortName: string;
  country: string;
  flag: string;
  oddsApiKey: string;
  priority: number;
  supportsFreePlayerProps: boolean;
}

export type MarketCategory =
  | 'player_props'
  | 'main'
  | 'goals'
  | 'corners_cards'
  | 'handicap';

export type ReferenceMode = 'europeAvg' | 'sharp' | 'europeMin';

export type ValueTier = 'EXTREME' | 'HIGH' | 'GOOD' | 'MARGINAL' | 'NONE';

export type MatchStatus = 'NS' | 'LIVE' | 'HT' | 'FT';

export interface BookmakerOdd {
  bookmakerKey: string;
  bookmakerName: string;
  isSharp: boolean;
  odds: number;
  oppositeOdds?: number;
  updatedAt: string;
}

export interface OddsMovement {
  openingEuropeAvgOdds: number;
  currentEuropeAvgOdds: number;
  /** Ornek: -21.3 (Avrupa orani %21.3 dustu) */
  europeChangePct: number;
  openingIddaaOdds: number;
  currentIddaaOdds: number;
  iddaaChangePct: number;
  /** Avrupa'da %8+ sert dusus varken Iddaa yuksek kalmissa true */
  isSharpDrop: boolean;
  trackedSince: string;
}

export interface PlayerFormSummary {
  statLabel: string;
  last5Values: number[];
  threshold: number;
  average: number;
  hitCount: number;
  sampleSize: number;
  hitRatePct: number;
  summaryText: string;
  isEstimated?: boolean;
}

export interface ValueOpportunity {
  id: string;
  matchId: string;
  leagueCode: LeagueCode;
  leagueName: string;
  leagueFlag: string;
  homeTeam: string;
  awayTeam: string;
  kickoffAt: string;
  matchStatus: MatchStatus;
  minute?: number;
  score?: { home: number; away: number };

  category: MarketCategory;
  marketKey: string;
  marketLabelTr: string;
  selectionLabelTr: string;
  europeMarketLabel: string;
  playerName?: string;
  line?: number;

  iddaaOdds: number;
  europeAvgOdds: number;
  europeMinOdds: number;
  europeMaxOdds: number;
  sharpOdds: number | null;
  fairOdds: number;
  fairProbability: number;

  /** Secili referansa gore mutlak oran farki (orn. 5.50 - 4.00 = +1.50) */
  oddsDiff: number;
  /** Secili referansa gore aktif yuzde deger (orn. +36.4) */
  valuePct: number;
  /** Avrupa ortalamasina gore ham oran farki yuzdesi */
  edgeVsEuropeAvgPct: number;
  /** Marjdan arindirilmis adil orana gore gercek +EV yuzdesi */
  evPct: number;
  /** Sharp (Pinnacle/Betfair) referansina gore fark yuzdesi */
  edgeVsSharpPct: number | null;

  /** Ceyrek Kelly (0.25x) onerilen kasa yuzdesi */
  kellyQuarterPct: number;
  tier: ValueTier;
  isValue: boolean;

  bookmakers: BookmakerOdd[];
  bookmakerCount: number;
  ruleNote?: string;
  iddaaCode?: string;
  iddaaMatchCode?: string;
  oddsMovement?: OddsMovement;
  playerForm?: PlayerFormSummary;
  dataMode: 'live' | 'hybrid' | 'demo';
  updatedAt: string;
}

export interface FixtureSummary {
  id: string;
  leagueCode: LeagueCode;
  leagueName: string;
  leagueShortName: string;
  leagueCountry: string;
  leagueFlag: string;
  homeTeam: string;
  awayTeam: string;
  homeShort: string;
  awayShort: string;
  homeLogoUrl?: string;
  awayLogoUrl?: string;
  kickoffAt: string;
  dateKey: string;
  status: MatchStatus;
  minute?: number;
  score?: { home: number; away: number };
  iddaaMatchCode?: string;
  totalComparedMarkets: number;
  valueCount: number;
  playerPropValueCount: number;
  topValuePct: number | null;
  topOpportunityPreview: {
    label: string;
    iddaaOdds: number;
    europeAvgOdds: number;
    valuePct: number;
    category: MarketCategory;
  } | null;
  dataMode: 'live' | 'hybrid' | 'demo';
}

export interface FixtureLeagueGroup {
  league: LeagueInfo;
  matches: FixtureSummary[];
  totalValueCount: number;
}

export interface FixturesResponse {
  date: string;
  availableDates: { date: string; label: string; shortLabel: string; matchCount: number; valueCount: number }[];
  reference: ReferenceMode;
  minEdge: number;
  totalMatches: number;
  totalValueOpportunities: number;
  groups: FixtureLeagueGroup[];
  sourceStatus: DataSourceStatus;
}

export interface MatchDetailResponse {
  match: FixtureSummary;
  reference: ReferenceMode;
  minEdge: number;
  showAll: boolean;
  valueCount: number;
  totalComparedCount: number;
  categoryCounts: Record<MarketCategory, number>;
  opportunities: ValueOpportunity[];
  sourceStatus: DataSourceStatus;
}

export interface RadarResponse {
  date: string;
  reference: ReferenceMode;
  minEdge: number;
  totalCount: number;
  extremeCount: number;
  avgValuePct: number;
  topValuePct: number;
  opportunities: ValueOpportunity[];
  sourceStatus: DataSourceStatus;
}

export interface DroppingOddsItem {
  id: string;
  matchId: string;
  leagueCode: LeagueCode;
  leagueName: string;
  leagueFlag: string;
  homeTeam: string;
  awayTeam: string;
  kickoffAt: string;
  matchStatus: MatchStatus;

  category: MarketCategory;
  marketKey: string;
  marketLabelTr: string;
  selectionLabelTr: string;
  europeMarketLabel: string;

  openingEuropeAvgOdds: number;
  currentEuropeAvgOdds: number;
  /** Ornek: -18.5 (Avrupa orani %18.5 dustu) */
  europeChangePct: number;
  /** Ornek: -0.45 (Avrupa orani 0.45 dustu) */
  europeDiff: number;

  iddaaOdds: number;
  openingIddaaOdds: number;
  iddaaChangePct: number;
  /** Iddaa orani guncel Avrupa ortalamasinin ustundeyse true */
  isIddaaHigher: boolean;
  /** Iddaa - Avrupa farki (orn. +0.35) */
  iddaaOddsDiff: number;
  isSharpDrop: boolean;

  bookmakers: BookmakerOdd[];
  bookmakerCount: number;
  iddaaMatchCode?: string;
  trackedSince: string;
  dataMode: 'live' | 'hybrid' | 'demo';
  updatedAt: string;
}

export interface DroppingOddsResponse {
  totalCount: number;
  sharpDropCount: number;
  trackedMatchesCount: number;
  trackedMarketsCount: number;
  trackingStartedAt: string;
  items: DroppingOddsItem[];
  sourceStatus: DataSourceStatus;
}

export interface DataSourceStatus {
  mode: 'live' | 'hybrid' | 'demo';
  iddaa: {
    status: 'live' | 'fallback_demo';
    label: string;
    lastSyncAt: string;
    eventCount: number;
    note?: string;
  };
  europe: {
    provider: 'kambi-pinnacle' | 'the-odds-api' | 'demo';
    status: 'live' | 'demo';
    label: string;
    lastSyncAt: string;
    requestsRemaining?: number | null;
    requestsUsed?: number | null;
    note?: string;
  };
  leagues: LeagueInfo[];
}
