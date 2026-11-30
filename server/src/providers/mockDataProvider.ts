import { buildCanonicalMarketKey, formatPlayerPropLabelTr } from '../engine/normalize.js';
import type { BookmakerOdd, LeagueCode, MatchStatus } from '../types/shared.js';
import type { RawMarketOffer, RawMatchBundle } from './types.js';

function getIstanbulDateKey(offsetDays = 0): string {
  const now = new Date();
  const target = new Date(now.getTime() + offsetDays * 86_400_000);
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return fmt.format(target);
}

function makeKickoffIso(dateKey: string, hhmm: string): string {
  return `${dateKey}T${hhmm}:00+03:00`;
}

function makeBookmakers(
  avgOdds: number,
  oppositeAvg?: number,
  includePinnacle = true
): BookmakerOdd[] {
  const now = new Date().toISOString();
  const jitter = [
    { key: 'pinnacle', name: 'Pinnacle', isSharp: true, mult: 1.025, enabled: includePinnacle },
    { key: 'bet365', name: 'Bet365', isSharp: false, mult: 0.99, enabled: true },
    { key: 'betfair_ex_eu', name: 'Betfair Exch.', isSharp: true, mult: 1.03, enabled: includePinnacle },
    { key: 'unibet', name: 'Unibet', isSharp: false, mult: 0.985, enabled: true },
    { key: 'williamhill', name: 'William Hill', isSharp: false, mult: 0.98, enabled: true },
    { key: 'bwin', name: 'Bwin', isSharp: false, mult: 0.995, enabled: true },
  ];

  const active = jitter.filter((j) => j.enabled);
  const raw = active.map((j) => ({
    bookmakerKey: j.key,
    bookmakerName: j.name,
    isSharp: j.isSharp,
    odds: Math.max(1.05, Number((avgOdds * j.mult).toFixed(2))),
    oppositeOdds: oppositeAvg
      ? Math.max(1.05, Number((oppositeAvg * (2 - j.mult)).toFixed(2)))
      : undefined,
    updatedAt: now,
  }));

  // Ortalama tam hedefe cok yakin olsun
  const currentAvg = raw.reduce((s, r) => s + r.odds, 0) / raw.length;
  const ratio = avgOdds / currentAvg;
  return raw.map((r) => ({
    ...r,
    odds: Math.max(1.05, Number((r.odds * ratio).toFixed(2))),
  }));
}

interface OfferSeed {
  kind:
    | 'h2h_home'
    | 'h2h_draw'
    | 'h2h_away'
    | 'totals_over'
    | 'totals_under'
    | 'btts_yes'
    | 'btts_no'
    | 'corners_over'
    | 'cards_over'
    | 'handicap_home'
    | 'player_sot'
    | 'player_shots'
    | 'player_goal'
    | 'player_assist'
    | 'player_card';
  line?: number;
  playerName?: string;
  europeAvg: number;
  oppositeAvg?: number;
  iddaaOdds: number;
  iddaaCode?: string;
  includePinnacle?: boolean;
}

function buildOffer(
  homeTeam: string,
  awayTeam: string,
  seed: OfferSeed
): RawMarketOffer {
  const now = new Date().toISOString();
  const bookmakers = makeBookmakers(
    seed.europeAvg,
    seed.oppositeAvg,
    seed.includePinnacle ?? true
  );

  switch (seed.kind) {
    case 'h2h_home':
      return {
        canonicalKey: buildCanonicalMarketKey({ marketType: 'h2h', selection: 'home' }),
        category: 'main',
        marketKey: 'h2h',
        marketLabelTr: 'Maç Sonucu',
        selectionLabelTr: `${homeTeam} Kazanır (MS 1)`,
        europeMarketLabel: `1X2 · ${homeTeam}`,
        iddaaOdds: seed.iddaaOdds,
        iddaaCode: seed.iddaaCode ?? 'MS 1',
        bookmakers,
        dataMode: 'demo',
        updatedAt: now,
      };
    case 'h2h_draw':
      return {
        canonicalKey: buildCanonicalMarketKey({ marketType: 'h2h', selection: 'draw' }),
        category: 'main',
        marketKey: 'h2h',
        marketLabelTr: 'Maç Sonucu',
        selectionLabelTr: 'Beraberlik (MS X)',
        europeMarketLabel: '1X2 · Draw',
        iddaaOdds: seed.iddaaOdds,
        iddaaCode: seed.iddaaCode ?? 'MS X',
        bookmakers,
        dataMode: 'demo',
        updatedAt: now,
      };
    case 'h2h_away':
      return {
        canonicalKey: buildCanonicalMarketKey({ marketType: 'h2h', selection: 'away' }),
        category: 'main',
        marketKey: 'h2h',
        marketLabelTr: 'Maç Sonucu',
        selectionLabelTr: `${awayTeam} Kazanır (MS 2)`,
        europeMarketLabel: `1X2 · ${awayTeam}`,
        iddaaOdds: seed.iddaaOdds,
        iddaaCode: seed.iddaaCode ?? 'MS 2',
        bookmakers,
        dataMode: 'demo',
        updatedAt: now,
      };
    case 'totals_over':
      return {
        canonicalKey: buildCanonicalMarketKey({
          marketType: 'totals',
          line: seed.line ?? 2.5,
          selection: 'over',
        }),
        category: 'goals',
        marketKey: 'totals',
        marketLabelTr: `Toplam Gol ${seed.line ?? 2.5}`,
        selectionLabelTr: `${seed.line ?? 2.5} Üst`,
        europeMarketLabel: `Goals Over ${seed.line ?? 2.5}`,
        line: seed.line ?? 2.5,
        iddaaOdds: seed.iddaaOdds,
        iddaaCode: `${seed.line ?? 2.5} ÜST`,
        bookmakers,
        dataMode: 'demo',
        updatedAt: now,
      };
    case 'totals_under':
      return {
        canonicalKey: buildCanonicalMarketKey({
          marketType: 'totals',
          line: seed.line ?? 2.5,
          selection: 'under',
        }),
        category: 'goals',
        marketKey: 'totals',
        marketLabelTr: `Toplam Gol ${seed.line ?? 2.5}`,
        selectionLabelTr: `${seed.line ?? 2.5} Alt`,
        europeMarketLabel: `Goals Under ${seed.line ?? 2.5}`,
        line: seed.line ?? 2.5,
        iddaaOdds: seed.iddaaOdds,
        iddaaCode: `${seed.line ?? 2.5} ALT`,
        bookmakers,
        dataMode: 'demo',
        updatedAt: now,
      };
    case 'btts_yes':
      return {
        canonicalKey: buildCanonicalMarketKey({ marketType: 'btts', selection: 'yes' }),
        category: 'goals',
        marketKey: 'btts',
        marketLabelTr: 'Karşılıklı Gol',
        selectionLabelTr: 'KG Var',
        europeMarketLabel: 'BTTS · Yes',
        iddaaOdds: seed.iddaaOdds,
        iddaaCode: 'KG VAR',
        bookmakers,
        dataMode: 'demo',
        updatedAt: now,
      };
    case 'btts_no':
      return {
        canonicalKey: buildCanonicalMarketKey({ marketType: 'btts', selection: 'no' }),
        category: 'goals',
        marketKey: 'btts',
        marketLabelTr: 'Karşılıklı Gol',
        selectionLabelTr: 'KG Yok',
        europeMarketLabel: 'BTTS · No',
        iddaaOdds: seed.iddaaOdds,
        iddaaCode: 'KG YOK',
        bookmakers,
        dataMode: 'demo',
        updatedAt: now,
      };
    case 'corners_over':
      return {
        canonicalKey: buildCanonicalMarketKey({
          marketType: 'corners',
          line: seed.line ?? 9.5,
          selection: 'over',
        }),
        category: 'corners_cards',
        marketKey: 'alternate_totals_corners',
        marketLabelTr: `Toplam Korner ${seed.line ?? 9.5}`,
        selectionLabelTr: `${seed.line ?? 9.5} Korner Üst`,
        europeMarketLabel: `Total Corners Over ${seed.line ?? 9.5}`,
        line: seed.line ?? 9.5,
        iddaaOdds: seed.iddaaOdds,
        iddaaCode: `KRN ${seed.line ?? 9.5}Ü`,
        bookmakers,
        dataMode: 'demo',
        updatedAt: now,
      };
    case 'cards_over':
      return {
        canonicalKey: buildCanonicalMarketKey({
          marketType: 'cards',
          line: seed.line ?? 4.5,
          selection: 'over',
        }),
        category: 'corners_cards',
        marketKey: 'alternate_totals_cards',
        marketLabelTr: `Toplam Kart ${seed.line ?? 4.5}`,
        selectionLabelTr: `${seed.line ?? 4.5} Kart Üst`,
        europeMarketLabel: `Total Cards Over ${seed.line ?? 4.5}`,
        line: seed.line ?? 4.5,
        iddaaOdds: seed.iddaaOdds,
        iddaaCode: `KRT ${seed.line ?? 4.5}Ü`,
        ruleNote: 'Kırmızı kart Avrupa bürolarında 2 kart puanı sayılabilir; İddaa kuralını kontrol edin.',
        bookmakers,
        dataMode: 'demo',
        updatedAt: now,
      };
    case 'handicap_home':
      return {
        canonicalKey: buildCanonicalMarketKey({
          marketType: 'handicap',
          line: seed.line ?? -1.5,
          selection: 'home',
        }),
        category: 'handicap',
        marketKey: 'spreads',
        marketLabelTr: `Handikap (${seed.line ?? -1.5})`,
        selectionLabelTr: `${homeTeam} ${seed.line ?? -1.5}`,
        europeMarketLabel: `Asian Handicap ${homeTeam} ${seed.line ?? -1.5}`,
        line: seed.line ?? -1.5,
        iddaaOdds: seed.iddaaOdds,
        iddaaCode: `HND ${seed.line ?? -1.5}`,
        bookmakers,
        dataMode: 'demo',
        updatedAt: now,
      };
    case 'player_sot': {
      const playerName = seed.playerName ?? 'Oyuncu';
      const line = seed.line ?? 1.5;
      const labels = formatPlayerPropLabelTr('shots_on_target', playerName, line);
      return {
        canonicalKey: buildCanonicalMarketKey({
          marketType: 'shots_on_target',
          playerName,
          line,
          selection: 'over',
        }),
        category: 'player_props',
        marketKey: 'player_shots_on_target',
        ...labels,
        playerName,
        line,
        iddaaOdds: seed.iddaaOdds,
        iddaaCode: 'OYN İŞUT',
        bookmakers: makeBookmakers(seed.europeAvg, seed.oppositeAvg, false),
        dataMode: 'demo',
        updatedAt: now,
      };
    }
    case 'player_shots': {
      const playerName = seed.playerName ?? 'Oyuncu';
      const line = seed.line ?? 2.5;
      const labels = formatPlayerPropLabelTr('shots', playerName, line);
      return {
        canonicalKey: buildCanonicalMarketKey({
          marketType: 'shots',
          playerName,
          line,
          selection: 'over',
        }),
        category: 'player_props',
        marketKey: 'player_shots',
        ...labels,
        playerName,
        line,
        iddaaOdds: seed.iddaaOdds,
        iddaaCode: 'OYN ŞUT',
        bookmakers: makeBookmakers(seed.europeAvg, seed.oppositeAvg, false),
        dataMode: 'demo',
        updatedAt: now,
      };
    }
    case 'player_goal': {
      const playerName = seed.playerName ?? 'Oyuncu';
      const labels = formatPlayerPropLabelTr('anytime_goalscorer', playerName);
      return {
        canonicalKey: buildCanonicalMarketKey({
          marketType: 'anytime_goalscorer',
          playerName,
          selection: 'yes',
        }),
        category: 'player_props',
        marketKey: 'player_goal_scorer_anytime',
        ...labels,
        playerName,
        iddaaOdds: seed.iddaaOdds,
        iddaaCode: 'OYN GOL',
        bookmakers: makeBookmakers(seed.europeAvg, seed.oppositeAvg, false),
        dataMode: 'demo',
        updatedAt: now,
      };
    }
    case 'player_assist': {
      const playerName = seed.playerName ?? 'Oyuncu';
      const labels = formatPlayerPropLabelTr('assists', playerName, 0.5);
      return {
        canonicalKey: buildCanonicalMarketKey({
          marketType: 'assists',
          playerName,
          line: 0.5,
          selection: 'over',
        }),
        category: 'player_props',
        marketKey: 'player_assists',
        ...labels,
        playerName,
        line: 0.5,
        iddaaOdds: seed.iddaaOdds,
        iddaaCode: 'OYN AST',
        bookmakers: makeBookmakers(seed.europeAvg, seed.oppositeAvg, false),
        dataMode: 'demo',
        updatedAt: now,
      };
    }
    case 'player_card': {
      const playerName = seed.playerName ?? 'Oyuncu';
      const labels = formatPlayerPropLabelTr('card', playerName);
      return {
        canonicalKey: buildCanonicalMarketKey({
          marketType: 'card',
          playerName,
          selection: 'yes',
        }),
        category: 'player_props',
        marketKey: 'player_to_receive_card',
        ...labels,
        playerName,
        iddaaOdds: seed.iddaaOdds,
        iddaaCode: 'OYN KRT',
        bookmakers: makeBookmakers(seed.europeAvg, seed.oppositeAvg, false),
        dataMode: 'demo',
        updatedAt: now,
      };
    }
  }
}

interface MatchSeed {
  id: string;
  offsetDays: number;
  hhmm: string;
  leagueCode: LeagueCode;
  homeTeam: string;
  awayTeam: string;
  homeShort: string;
  awayShort: string;
  status?: MatchStatus;
  minute?: number;
  score?: { home: number; away: number };
  iddaaMatchCode: string;
  offers: OfferSeed[];
}

const MATCH_SEEDS: MatchSeed[] = [
  // ================= BUGÜN (offsetDays: 0) =================
  {
    id: 'sl-gs-bjk',
    offsetDays: 0,
    hhmm: '20:00',
    leagueCode: 'super_lig',
    homeTeam: 'Galatasaray',
    awayTeam: 'Beşiktaş',
    homeShort: 'GS',
    awayShort: 'BJK',
    iddaaMatchCode: '1014',
    offers: [
      // Kullanicinin birebir ornegi: Osimhen 2+ Isabetli Sut -> Avrupa 1.40, Iddaa 2.00!
      { kind: 'player_sot', playerName: 'Victor Osimhen', line: 1.5, europeAvg: 1.40, iddaaOdds: 2.00 },
      { kind: 'player_shots', playerName: 'Victor Osimhen', line: 3.5, europeAvg: 1.72, iddaaOdds: 2.15 },
      { kind: 'player_card', playerName: 'Gedson Fernandes', europeAvg: 2.25, iddaaOdds: 2.75 },
      { kind: 'player_goal', playerName: 'Rafa Silva', europeAvg: 3.10, iddaaOdds: 3.55 },
      { kind: 'corners_over', line: 9.5, europeAvg: 1.70, oppositeAvg: 2.12, iddaaOdds: 1.94 },
      { kind: 'cards_over', line: 5.5, europeAvg: 1.65, oppositeAvg: 2.18, iddaaOdds: 1.92 },
      // Degersiz / normal oranlar (filtreleme gercekten calissin)
      { kind: 'h2h_home', europeAvg: 1.68, iddaaOdds: 1.52 },
      { kind: 'h2h_draw', europeAvg: 4.10, iddaaOdds: 3.65 },
      { kind: 'h2h_away', europeAvg: 4.60, iddaaOdds: 4.15 },
      { kind: 'totals_over', line: 2.5, europeAvg: 1.58, oppositeAvg: 2.35, iddaaOdds: 1.46 },
      { kind: 'btts_yes', europeAvg: 1.55, oppositeAvg: 2.40, iddaaOdds: 1.44 },
    ],
  },
  {
    id: 'sl-fb-ts',
    offsetDays: 0,
    hhmm: '19:00',
    leagueCode: 'super_lig',
    homeTeam: 'Fenerbahçe',
    awayTeam: 'Trabzonspor',
    homeShort: 'FB',
    awayShort: 'TS',
    status: 'LIVE',
    minute: 34,
    score: { home: 1, away: 0 },
    iddaaMatchCode: '1012',
    offers: [
      { kind: 'player_sot', playerName: 'Youssef En-Nesyri', line: 1.5, europeAvg: 1.65, iddaaOdds: 2.12 },
      { kind: 'player_assist', playerName: 'Dusan Tadic', europeAvg: 2.40, iddaaOdds: 2.95 },
      { kind: 'corners_over', line: 10.5, europeAvg: 1.88, oppositeAvg: 1.92, iddaaOdds: 2.18 },
      { kind: 'handicap_home', line: -1.5, europeAvg: 2.05, oppositeAvg: 1.82, iddaaOdds: 2.26 },
      { kind: 'h2h_home', europeAvg: 1.38, iddaaOdds: 1.26 },
      { kind: 'totals_over', line: 2.5, europeAvg: 1.52, oppositeAvg: 2.45, iddaaOdds: 1.40 },
    ],
  },
  {
    id: 'sl-sam-goz',
    offsetDays: 0,
    hhmm: '16:00',
    leagueCode: 'super_lig',
    homeTeam: 'Samsunspor',
    awayTeam: 'Göztepe',
    homeShort: 'SAM',
    awayShort: 'GÖZ',
    iddaaMatchCode: '1009',
    offers: [
      { kind: 'btts_yes', europeAvg: 1.72, oppositeAvg: 2.08, iddaaOdds: 1.90 },
      { kind: 'totals_over', line: 2.5, europeAvg: 1.85, oppositeAvg: 1.95, iddaaOdds: 2.02 },
      { kind: 'h2h_home', europeAvg: 2.15, iddaaOdds: 1.96 },
      { kind: 'h2h_away', europeAvg: 3.30, iddaaOdds: 2.98 },
    ],
  },
  {
    id: 'epl-ars-liv',
    offsetDays: 0,
    hhmm: '19:30',
    leagueCode: 'premier_league',
    homeTeam: 'Arsenal',
    awayTeam: 'Liverpool',
    homeShort: 'ARS',
    awayShort: 'LIV',
    iddaaMatchCode: '2104',
    offers: [
      { kind: 'player_sot', playerName: 'Mohamed Salah', line: 1.5, europeAvg: 1.92, iddaaOdds: 2.50 },
      { kind: 'player_shots', playerName: 'Bukayo Saka', line: 2.5, europeAvg: 1.62, iddaaOdds: 1.95 },
      { kind: 'player_card', playerName: 'Alexis Mac Allister', europeAvg: 2.80, iddaaOdds: 3.35 },
      { kind: 'corners_over', line: 10.5, europeAvg: 1.82, oppositeAvg: 1.98, iddaaOdds: 2.04 },
      { kind: 'btts_yes', europeAvg: 1.54, oppositeAvg: 2.42, iddaaOdds: 1.64 },
      { kind: 'h2h_home', europeAvg: 2.30, iddaaOdds: 2.12 },
      { kind: 'h2h_away', europeAvg: 3.05, iddaaOdds: 2.80 },
      { kind: 'totals_under', line: 2.5, europeAvg: 2.22, oppositeAvg: 1.68, iddaaOdds: 2.02 },
    ],
  },
  {
    id: 'epl-mci-che',
    offsetDays: 0,
    hhmm: '22:00',
    leagueCode: 'premier_league',
    homeTeam: 'Manchester City',
    awayTeam: 'Chelsea',
    homeShort: 'MCI',
    awayShort: 'CHE',
    iddaaMatchCode: '2108',
    offers: [
      { kind: 'player_sot', playerName: 'Erling Haaland', line: 1.5, europeAvg: 1.50, iddaaOdds: 1.88 },
      { kind: 'player_sot', playerName: 'Cole Palmer', line: 0.5, europeAvg: 1.32, iddaaOdds: 1.56 },
      { kind: 'totals_over', line: 3.5, europeAvg: 2.10, oppositeAvg: 1.74, iddaaOdds: 2.38 },
      { kind: 'h2h_home', europeAvg: 1.62, iddaaOdds: 1.48 },
      { kind: 'btts_yes', europeAvg: 1.52, oppositeAvg: 2.48, iddaaOdds: 1.42 },
    ],
  },
  {
    id: 'laliga-rma-bar',
    offsetDays: 0,
    hhmm: '23:00',
    leagueCode: 'la_liga',
    homeTeam: 'Real Madrid',
    awayTeam: 'Barcelona',
    homeShort: 'RMA',
    awayShort: 'BAR',
    iddaaMatchCode: '3042',
    offers: [
      { kind: 'player_sot', playerName: 'Kylian Mbappé', line: 1.5, europeAvg: 1.55, iddaaOdds: 2.05 },
      { kind: 'player_sot', playerName: 'Lamine Yamal', line: 0.5, europeAvg: 1.42, iddaaOdds: 1.76 },
      { kind: 'player_card', playerName: 'Gavi', europeAvg: 2.15, iddaaOdds: 2.65 },
      { kind: 'cards_over', line: 5.5, europeAvg: 1.74, oppositeAvg: 2.05, iddaaOdds: 2.02 },
      { kind: 'totals_over', line: 3.5, europeAvg: 1.98, oppositeAvg: 1.84, iddaaOdds: 2.14 },
      { kind: 'h2h_home', europeAvg: 2.08, iddaaOdds: 1.92 },
      { kind: 'h2h_away', europeAvg: 3.20, iddaaOdds: 2.94 },
    ],
  },
  {
    id: 'seriea-int-mil',
    offsetDays: 0,
    hhmm: '22:45',
    leagueCode: 'serie_a',
    homeTeam: 'Inter',
    awayTeam: 'Milan',
    homeShort: 'INT',
    awayShort: 'MIL',
    iddaaMatchCode: '4018',
    offers: [
      { kind: 'player_sot', playerName: 'Lautaro Martínez', line: 1.5, europeAvg: 2.10, iddaaOdds: 2.62 },
      { kind: 'player_card', playerName: 'Theo Hernández', europeAvg: 2.60, iddaaOdds: 3.05 },
      { kind: 'corners_over', line: 9.5, europeAvg: 1.78, oppositeAvg: 2.02, iddaaOdds: 1.96 },
      { kind: 'h2h_home', europeAvg: 1.88, iddaaOdds: 1.74 },
      { kind: 'totals_over', line: 2.5, europeAvg: 1.80, oppositeAvg: 2.00, iddaaOdds: 1.66 },
    ],
  },
  {
    id: 'bund-bay-bvb',
    offsetDays: 0,
    hhmm: '20:30',
    leagueCode: 'bundesliga',
    homeTeam: 'Bayern Münih',
    awayTeam: 'Borussia Dortmund',
    homeShort: 'BAY',
    awayShort: 'BVB',
    iddaaMatchCode: '5021',
    offers: [
      { kind: 'player_sot', playerName: 'Harry Kane', line: 1.5, europeAvg: 1.46, iddaaOdds: 1.86 },
      { kind: 'player_goal', playerName: 'Jamal Musiala', europeAvg: 2.55, iddaaOdds: 3.00 },
      { kind: 'totals_over', line: 3.5, europeAvg: 1.90, oppositeAvg: 1.90, iddaaOdds: 2.10 },
      { kind: 'h2h_home', europeAvg: 1.48, iddaaOdds: 1.36 },
      { kind: 'btts_yes', europeAvg: 1.48, oppositeAvg: 2.55, iddaaOdds: 1.38 },
    ],
  },
  {
    id: 'ligue1-psg-om',
    offsetDays: 0,
    hhmm: '22:45',
    leagueCode: 'ligue_1',
    homeTeam: 'Paris Saint-Germain',
    awayTeam: 'Marsilya',
    homeShort: 'PSG',
    awayShort: 'OM',
    iddaaMatchCode: '6011',
    offers: [
      { kind: 'player_shots', playerName: 'Ousmane Dembélé', line: 2.5, europeAvg: 1.70, iddaaOdds: 2.08 },
      { kind: 'cards_over', line: 4.5, europeAvg: 1.62, oppositeAvg: 2.24, iddaaOdds: 1.84 },
      { kind: 'handicap_home', line: -1.5, europeAvg: 2.12, oppositeAvg: 1.74, iddaaOdds: 2.28 },
      { kind: 'h2h_home', europeAvg: 1.46, iddaaOdds: 1.35 },
    ],
  },

  // ================= YARIN (offsetDays: 1) — UEFA GECESİ =================
  {
    id: 'ucl-gs-bay',
    offsetDays: 1,
    hhmm: '20:45',
    leagueCode: 'champions_league',
    homeTeam: 'Galatasaray',
    awayTeam: 'Bayern Münih',
    homeShort: 'GS',
    awayShort: 'BAY',
    iddaaMatchCode: '7001',
    offers: [
      { kind: 'player_sot', playerName: 'Victor Osimhen', line: 0.5, europeAvg: 1.36, iddaaOdds: 1.78 },
      { kind: 'player_sot', playerName: 'Harry Kane', line: 1.5, europeAvg: 1.58, iddaaOdds: 1.96 },
      { kind: 'btts_yes', europeAvg: 1.48, oppositeAvg: 2.55, iddaaOdds: 1.66 },
      { kind: 'corners_over', line: 9.5, europeAvg: 1.72, oppositeAvg: 2.10, iddaaOdds: 1.92 },
      { kind: 'h2h_away', europeAvg: 1.55, iddaaOdds: 1.42 },
      { kind: 'totals_over', line: 2.5, europeAvg: 1.44, oppositeAvg: 2.70, iddaaOdds: 1.35 },
    ],
  },
  {
    id: 'ucl-rma-mci',
    offsetDays: 1,
    hhmm: '23:00',
    leagueCode: 'champions_league',
    homeTeam: 'Real Madrid',
    awayTeam: 'Manchester City',
    homeShort: 'RMA',
    awayShort: 'MCI',
    iddaaMatchCode: '7004',
    offers: [
      { kind: 'player_sot', playerName: 'Vinícius Júnior', line: 1.5, europeAvg: 2.15, iddaaOdds: 2.80 },
      { kind: 'player_shots', playerName: 'Erling Haaland', line: 3.5, europeAvg: 1.85, iddaaOdds: 2.24 },
      { kind: 'cards_over', line: 4.5, europeAvg: 1.76, oppositeAvg: 2.04, iddaaOdds: 1.98 },
      { kind: 'h2h_draw', europeAvg: 3.55, iddaaOdds: 3.85 },
      { kind: 'h2h_home', europeAvg: 2.40, iddaaOdds: 2.22 },
    ],
  },
  {
    id: 'ucl-ars-int',
    offsetDays: 1,
    hhmm: '23:00',
    leagueCode: 'champions_league',
    homeTeam: 'Arsenal',
    awayTeam: 'Inter',
    homeShort: 'ARS',
    awayShort: 'INT',
    iddaaMatchCode: '7005',
    offers: [
      { kind: 'corners_over', line: 9.5, europeAvg: 1.80, oppositeAvg: 2.00, iddaaOdds: 2.06 },
      { kind: 'totals_under', line: 2.5, europeAvg: 1.82, oppositeAvg: 1.98, iddaaOdds: 1.96 },
      { kind: 'h2h_home', europeAvg: 2.00, iddaaOdds: 1.86 },
    ],
  },
  {
    id: 'uel-fb-rom',
    offsetDays: 1,
    hhmm: '20:45',
    leagueCode: 'europa_league',
    homeTeam: 'Fenerbahçe',
    awayTeam: 'Roma',
    homeShort: 'FB',
    awayShort: 'ROM',
    iddaaMatchCode: '8011',
    offers: [
      { kind: 'player_sot', playerName: 'Sebastian Szymański', line: 0.5, europeAvg: 1.55, iddaaOdds: 1.98 },
      { kind: 'btts_yes', europeAvg: 1.66, oppositeAvg: 2.18, iddaaOdds: 1.88 },
      { kind: 'cards_over', line: 5.5, europeAvg: 1.75, oppositeAvg: 2.05, iddaaOdds: 2.04 },
      { kind: 'h2h_home', europeAvg: 2.20, iddaaOdds: 2.04 },
    ],
  },
  {
    id: 'uecl-bas-fio',
    offsetDays: 1,
    hhmm: '19:45',
    leagueCode: 'conference_league',
    homeTeam: 'Başakşehir',
    awayTeam: 'Fiorentina',
    homeShort: 'BŞK',
    awayShort: 'FIO',
    iddaaMatchCode: '9003',
    offers: [
      { kind: 'player_goal', playerName: 'Krzysztof Piątek', europeAvg: 2.85, iddaaOdds: 3.45 },
      { kind: 'totals_over', line: 2.5, europeAvg: 1.78, oppositeAvg: 2.02, iddaaOdds: 2.00 },
      { kind: 'h2h_away', europeAvg: 1.95, iddaaOdds: 1.80 },
    ],
  },

  // ================= +2 GÜN (offsetDays: 2) =================
  {
    id: 'epl-tot-mun',
    offsetDays: 2,
    hhmm: '18:30',
    leagueCode: 'premier_league',
    homeTeam: 'Tottenham',
    awayTeam: 'Manchester United',
    homeShort: 'TOT',
    awayShort: 'MUN',
    iddaaMatchCode: '2201',
    offers: [
      { kind: 'player_sot', playerName: 'Son Heung-Min', line: 1.5, europeAvg: 1.88, iddaaOdds: 2.38 },
      { kind: 'player_card', playerName: 'Bruno Fernandes', europeAvg: 2.70, iddaaOdds: 3.20 },
      { kind: 'corners_over', line: 11.5, europeAvg: 2.02, oppositeAvg: 1.78, iddaaOdds: 2.26 },
      { kind: 'h2h_home', europeAvg: 2.25, iddaaOdds: 2.06 },
    ],
  },
  {
    id: 'laliga-atm-sev',
    offsetDays: 2,
    hhmm: '21:00',
    leagueCode: 'la_liga',
    homeTeam: 'Atletico Madrid',
    awayTeam: 'Sevilla',
    homeShort: 'ATM',
    awayShort: 'SEV',
    iddaaMatchCode: '3112',
    offers: [
      { kind: 'player_sot', playerName: 'Julián Álvarez', line: 1.5, europeAvg: 1.95, iddaaOdds: 2.40 },
      { kind: 'cards_over', line: 5.5, europeAvg: 1.72, oppositeAvg: 2.08, iddaaOdds: 1.95 },
      { kind: 'h2h_home', europeAvg: 1.55, iddaaOdds: 1.44 },
    ],
  },
  {
    id: 'bund-lev-rbl',
    offsetDays: 2,
    hhmm: '19:30',
    leagueCode: 'bundesliga',
    homeTeam: 'Bayer Leverkusen',
    awayTeam: 'RB Leipzig',
    homeShort: 'B04',
    awayShort: 'RBL',
    iddaaMatchCode: '5104',
    offers: [
      { kind: 'player_assist', playerName: 'Florian Wirtz', europeAvg: 2.50, iddaaOdds: 3.10 },
      { kind: 'btts_yes', europeAvg: 1.50, oppositeAvg: 2.50, iddaaOdds: 1.65 },
      { kind: 'h2h_home', europeAvg: 1.76, iddaaOdds: 1.62 },
    ],
  },

  // ================= DÜN (offsetDays: -1) =================
  {
    id: 'sl-eyp-kas',
    offsetDays: -1,
    hhmm: '20:00',
    leagueCode: 'super_lig',
    homeTeam: 'Eyüpspor',
    awayTeam: 'Kasımpaşa',
    homeShort: 'EYP',
    awayShort: 'KAS',
    status: 'FT',
    score: { home: 2, away: 1 },
    iddaaMatchCode: '1002',
    offers: [
      { kind: 'btts_yes', europeAvg: 1.64, oppositeAvg: 2.20, iddaaOdds: 1.82 },
      { kind: 'totals_over', line: 2.5, europeAvg: 1.76, oppositeAvg: 2.04, iddaaOdds: 1.92 },
      { kind: 'h2h_home', europeAvg: 2.10, iddaaOdds: 1.94 },
    ],
  },
  {
    id: 'seriea-juv-nap',
    offsetDays: -1,
    hhmm: '22:45',
    leagueCode: 'serie_a',
    homeTeam: 'Juventus',
    awayTeam: 'Napoli',
    homeShort: 'JUV',
    awayShort: 'NAP',
    status: 'FT',
    score: { home: 1, away: 1 },
    iddaaMatchCode: '4005',
    offers: [
      { kind: 'player_sot', playerName: 'Dušan Vlahović', line: 1.5, europeAvg: 2.15, iddaaOdds: 2.55 },
      { kind: 'totals_under', line: 2.5, europeAvg: 1.72, oppositeAvg: 2.10, iddaaOdds: 1.86 },
      { kind: 'h2h_draw', europeAvg: 3.15, iddaaOdds: 3.38 },
    ],
  },
];

export function getDemoMatchBundles(): RawMatchBundle[] {
  return MATCH_SEEDS.map((seed) => {
    const dateKey = getIstanbulDateKey(seed.offsetDays);
    return {
      id: seed.id,
      leagueCode: seed.leagueCode,
      homeTeam: seed.homeTeam,
      awayTeam: seed.awayTeam,
      homeShort: seed.homeShort,
      awayShort: seed.awayShort,
      kickoffAt: makeKickoffIso(dateKey, seed.hhmm),
      dateKey,
      status: seed.status ?? 'NS',
      minute: seed.minute,
      score: seed.score,
      iddaaMatchCode: seed.iddaaMatchCode,
      dataMode: 'demo',
      offers: seed.offers.map((o) => buildOffer(seed.homeTeam, seed.awayTeam, o)),
    };
  });
}

export function getAvailableDateKeys(): { date: string; label: string; shortLabel: string }[] {
  const trWeekdays = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  const trMonths = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

  return [-1, 0, 1, 2].map((offset) => {
    const date = getIstanbulDateKey(offset);
    const d = new Date(`${date}T12:00:00+03:00`);
    const shortLabel = `${d.getDate()} ${trMonths[d.getMonth()]}`;
    const label =
      offset === -1
        ? 'Dün'
        : offset === 0
        ? 'Bugün'
        : offset === 1
        ? 'Yarın'
        : trWeekdays[d.getDay()];
    return { date, label, shortLabel };
  });
}
