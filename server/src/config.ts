import type { LeagueCode, LeagueInfo } from './types/shared.js';

export const config = {
  port: Number(process.env.PORT ?? 4100),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  timezone: process.env.TIMEZONE ?? 'Europe/Istanbul',
  theOddsApiKey: (process.env.THE_ODDS_API_KEY ?? '').trim(),
  iddaaLiveEnabled: (process.env.IDDAA_LIVE_ENABLED ?? 'true').toLowerCase() === 'true',
  europeLiveEnabled: (process.env.EUROPE_LIVE_ENABLED ?? 'true').toLowerCase() === 'true',
  oddsCacheTtlMs: Number(process.env.ODDS_CACHE_TTL_SEC ?? 180) * 1000,
  defaultMinEdgePct: 0,
};

export const TARGET_LEAGUES: LeagueInfo[] = [
  {
    code: 'super_lig',
    name: 'Trendyol Süper Lig',
    shortName: 'Süper Lig',
    country: 'Türkiye',
    flag: '🇹🇷',
    oddsApiKey: 'soccer_turkey_super_league',
    priority: 1,
    supportsFreePlayerProps: false,
  },
  {
    code: 'champions_league',
    name: 'UEFA Şampiyonlar Ligi',
    shortName: 'Şamp. Ligi',
    country: 'Avrupa',
    flag: '🏆',
    oddsApiKey: 'soccer_uefa_champs_league',
    priority: 2,
    supportsFreePlayerProps: false,
  },
  {
    code: 'europa_league',
    name: 'UEFA Avrupa Ligi',
    shortName: 'Avrupa Ligi',
    country: 'Avrupa',
    flag: '🟠',
    oddsApiKey: 'soccer_uefa_europa_league',
    priority: 3,
    supportsFreePlayerProps: false,
  },
  {
    code: 'conference_league',
    name: 'UEFA Konferans Ligi',
    shortName: 'Konferans',
    country: 'Avrupa',
    flag: '🟢',
    oddsApiKey: 'soccer_uefa_europa_conference_league',
    priority: 4,
    supportsFreePlayerProps: false,
  },
  {
    code: 'premier_league',
    name: 'Premier League',
    shortName: 'Premier Lig',
    country: 'İngiltere',
    flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
    oddsApiKey: 'soccer_epl',
    priority: 5,
    supportsFreePlayerProps: true,
  },
  {
    code: 'la_liga',
    name: 'La Liga',
    shortName: 'La Liga',
    country: 'İspanya',
    flag: '🇪🇸',
    oddsApiKey: 'soccer_spain_la_liga',
    priority: 6,
    supportsFreePlayerProps: true,
  },
  {
    code: 'serie_a',
    name: 'Serie A',
    shortName: 'Serie A',
    country: 'İtalya',
    flag: '🇮🇹',
    oddsApiKey: 'soccer_italy_serie_a',
    priority: 7,
    supportsFreePlayerProps: true,
  },
  {
    code: 'bundesliga',
    name: 'Bundesliga',
    shortName: 'Bundesliga',
    country: 'Almanya',
    flag: '🇩🇪',
    oddsApiKey: 'soccer_germany_bundesliga',
    priority: 8,
    supportsFreePlayerProps: true,
  },
  {
    code: 'ligue_1',
    name: 'Ligue 1',
    shortName: 'Ligue 1',
    country: 'Fransa',
    flag: '🇫🇷',
    oddsApiKey: 'soccer_france_ligue_one',
    priority: 9,
    supportsFreePlayerProps: true,
  },
];

export const OTHER_LEAGUE_INFO: LeagueInfo = {
  code: 'other',
  name: 'Dünya Ligleri',
  shortName: 'Diğer Lig',
  country: 'Dünya',
  flag: '🌍',
  oddsApiKey: 'soccer_other',
  priority: 99,
  supportsFreePlayerProps: false,
};

export const TARGET_LEAGUE_CODES = new Set<LeagueCode>(TARGET_LEAGUES.map((l) => l.code));

export const LEAGUE_BY_CODE: Record<LeagueCode, LeagueInfo> = {
  ...(Object.fromEntries(TARGET_LEAGUES.map((l) => [l.code, l])) as Record<
    Exclude<LeagueCode, 'other'>,
    LeagueInfo
  >),
  other: OTHER_LEAGUE_INFO,
};

export function resolveLeagueInfo(
  code: LeagueCode,
  customName?: string,
  customCountry?: string,
  customFlag?: string
): LeagueInfo {
  const base = LEAGUE_BY_CODE[code] ?? OTHER_LEAGUE_INFO;
  if (code !== 'other') return base;
  const name = customName?.trim() || base.name;
  return {
    ...base,
    name,
    shortName: name.length > 18 ? `${name.slice(0, 17)}…` : name,
    country: customCountry?.trim() || base.country,
    flag: customFlag?.trim() || base.flag,
  };
}

export const LEAGUE_BY_ODDS_KEY: Record<string, LeagueInfo> = Object.fromEntries(
  TARGET_LEAGUES.map((l) => [l.oddsApiKey, l])
);

export const SHARP_BOOKMAKER_KEYS = new Set([
  'pinnacle',
  'betfair_ex_eu',
  'betfair_ex_uk',
  'matchbook',
  'smarkets',
  'sbobet',
]);
