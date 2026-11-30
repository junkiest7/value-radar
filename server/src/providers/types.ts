import type { BookmakerOdd, LeagueCode, MarketCategory, MatchStatus } from '../types/shared.js';

export interface RawMarketOffer {
  canonicalKey: string;
  category: MarketCategory;
  marketKey: string;
  marketLabelTr: string;
  selectionLabelTr: string;
  europeMarketLabel: string;
  playerName?: string;
  line?: number;
  iddaaOdds: number;
  iddaaCode?: string;
  openingEuropeAvgOdds?: number;
  openingIddaaOdds?: number;
  ruleNote?: string;
  bookmakers: BookmakerOdd[];
  dataMode: 'live' | 'hybrid' | 'demo';
  updatedAt: string;
}

export interface RawMatchBundle {
  id: string;
  leagueCode: LeagueCode;
  leagueName?: string;
  leagueCountry?: string;
  leagueFlag?: string;
  homeTeam: string;
  awayTeam: string;
  homeShort: string;
  awayShort: string;
  kickoffAt: string;
  dateKey: string;
  status: MatchStatus;
  minute?: number;
  score?: { home: number; away: number };
  iddaaEventId?: string;
  iddaaMatchCode?: string;
  dataMode: 'live' | 'hybrid' | 'demo';
  offers: RawMarketOffer[];
}

export interface IddaaLiveEvent {
  eventId: string;
  code: string;
  homeTeam: string;
  awayTeam: string;
  kickoffAt: string;
  isLive: boolean;
  markets: {
    canonicalKey: string;
    category: MarketCategory;
    marketKey: string;
    marketLabelTr: string;
    selectionLabelTr: string;
    line?: number;
    playerName?: string;
    odds: number;
    ruleNote?: string;
  }[];
}

export interface EuropeLiveEvent {
  id: string;
  leagueCode: LeagueCode;
  leagueName?: string;
  leagueCountry?: string;
  leagueFlag?: string;
  homeTeam: string;
  awayTeam: string;
  kickoffAt: string;
  offersByCanonicalKey: Map<
    string,
    {
      category: MarketCategory;
      marketKey: string;
      marketLabelTr: string;
      selectionLabelTr: string;
      europeMarketLabel: string;
      playerName?: string;
      line?: number;
      ruleNote?: string;
      bookmakers: BookmakerOdd[];
    }
  >;
}
