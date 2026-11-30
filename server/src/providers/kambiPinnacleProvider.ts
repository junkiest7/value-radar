import { config } from '../config.js';
import {
  buildCanonicalMarketKey,
  formatPlayerPropLabelTr,
  teamsMatch,
} from '../engine/normalize.js';
import type { BookmakerOdd, LeagueCode } from '../types/shared.js';
import {
  fetchOddsMathGlobalFeed,
  mergeOddsMathFeedIntoEvents,
} from './oddsMathProvider.js';
import type { EuropeLiveEvent } from './types.js';

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) ValueRadar/1.0',
  Accept: 'application/json',
};

type TargetLeagueCode = Exclude<LeagueCode, 'other'>;

const KAMBI_LEAGUE_PATHS: Record<TargetLeagueCode, string> = {
  super_lig: 'football/turkey/super_lig',
  premier_league: 'football/england/premier_league',
  la_liga: 'football/spain/la_liga',
  serie_a: 'football/italy/serie_a',
  bundesliga: 'football/germany/bundesliga',
  ligue_1: 'football/france/ligue_1',
  champions_league: 'football/champions_league',
  europa_league: 'football/europa_league',
  conference_league: 'football/conference_league',
};

const PINNACLE_LEAGUE_IDS: Record<TargetLeagueCode, number> = {
  super_lig: 2592,
  premier_league: 1980,
  la_liga: 2196,
  serie_a: 2436,
  bundesliga: 1842,
  ligue_1: 2036,
  champions_league: 2627,
  europa_league: 2630,
  conference_league: 214101,
};

const PINNACLE_ID_TO_LEAGUE_CODE = new Map<number, TargetLeagueCode>(
  (Object.entries(PINNACLE_LEAGUE_IDS) as Array<[TargetLeagueCode, number]>).map(([code, id]) => [
    id,
    code,
  ])
);

const NON_REAL_FOOTBALL_RE =
  /(esport|e-?soccer|cyber|virtual|simulated|2x4|2x6|2x5|srl\b|gt leagues|volta|valhalla|h2h gg|battle\s*\()/i;

function isNonRealFootball(text: string): boolean {
  return NON_REAL_FOOTBALL_RE.test(text);
}

const COUNTRY_FLAGS: Record<string, string> = {
  turkey: '🇹🇷',
  turkiye: '🇹🇷',
  england: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  spain: '🇪🇸',
  italy: '🇮🇹',
  germany: '🇩🇪',
  france: '🇫🇷',
  portugal: '🇵🇹',
  netherlands: '🇳🇱',
  holland: '🇳🇱',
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
  'united states': '🇺🇸',
  mexico: '🇲🇽',
  colombia: '🇨🇴',
  chile: '🇨🇱',
  uruguay: '🇺🇾',
  peru: '🇵🇪',
  ecuador: '🇪🇨',
  paraguay: '🇵🇾',
  bolivia: '🇧🇴',
  japan: '🇯🇵',
  'south korea': '🇰🇷',
  korea: '🇰🇷',
  china: '🇨🇳',
  australia: '🇦🇺',
  'saudi arabia': '🇸🇦',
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
  international: '🌍',
  europe: '🇪🇺',
  uefa: '🏆',
  world: '🌍',
};

function resolveCountryFlag(countryOrLeague?: string): string {
  if (!countryOrLeague) return '⚽';
  const lower = countryOrLeague.toLowerCase();
  for (const [key, flag] of Object.entries(COUNTRY_FLAGS)) {
    if (lower.includes(key)) return flag;
  }
  return '⚽';
}

interface KambiOutcome {
  label?: string;
  englishLabel?: string;
  participant?: string;
  odds?: number;
  line?: number;
  status?: string;
  type?: string;
}

interface KambiBetOffer {
  criterion?: { label?: string; englishLabel?: string };
  betOfferType?: { name?: string; englishName?: string };
  suspended?: boolean;
  outcomes?: KambiOutcome[];
}

interface KambiEventWrapper {
  event?: {
    id: number;
    homeName?: string;
    awayName?: string;
    start?: string;
    state?: string;
    group?: string;
    path?: Array<{ name?: string; englishName?: string }>;
  };
  betOffers?: KambiBetOffer[];
}

interface PinnacleMatchup {
  id: number;
  type?: string;
  parentId?: number | null;
  isLive?: boolean;
  startTime?: string;
  league?: {
    id?: number;
    name?: string;
    group?: string;
  };
  participants?: Array<{ alignment?: string; name?: string }>;
}

interface PinnacleMarket {
  matchupId: number;
  period?: number;
  status?: string;
  type?: string;
  prices?: Array<{ designation?: string; points?: number; price?: number }>;
}

interface UnlimitedCache {
  events: EuropeLiveEvent[];
  fetchedAt: number;
  kambiCount: number;
  pinnacleCount: number;
  note: string;
}

let listCache: UnlimitedCache | null = null;
const kambiDetailCache = new Map<string, { event: EuropeLiveEvent; fetchedAt: number }>();

export function americanToDecimal(american: number): number {
  if (!Number.isFinite(american) || american === 0) return 0;
  const dec = american > 0 ? 1 + american / 100 : 1 + 100 / Math.abs(american);
  return Math.round(dec * 100) / 100;
}

function kambiOddsToDecimal(rawOdds?: number): number {
  if (!rawOdds || !Number.isFinite(rawOdds) || rawOdds <= 1010) return 0;
  return Math.round((rawOdds / 1000) * 100) / 100;
}

function kambiLineToNumber(rawLine?: number): number | undefined {
  if (rawLine === undefined || rawLine === null || !Number.isFinite(rawLine)) return undefined;
  return Math.round((rawLine / 1000) * 100) / 100;
}

function pushOfferBookmaker(
  map: EuropeLiveEvent['offersByCanonicalKey'],
  canonicalKey: string,
  meta: Omit<NonNullable<ReturnType<typeof map.get>>, 'bookmakers'>,
  odd: BookmakerOdd
) {
  if (!Number.isFinite(odd.odds) || odd.odds <= 1.01) return;
  const existing = map.get(canonicalKey);
  if (existing) {
    if (!existing.bookmakers.some((b) => b.bookmakerKey === odd.bookmakerKey)) {
      existing.bookmakers.push(odd);
    }
  } else {
    map.set(canonicalKey, { ...meta, bookmakers: [odd] });
  }
}

export function ingestKambiBetOffers(
  map: EuropeLiveEvent['offersByCanonicalKey'],
  homeTeam: string,
  awayTeam: string,
  betOffers: KambiBetOffer[],
  updatedAt: string
) {
  const bmKey = 'unibet_kambi';
  const bmName = 'Unibet (EU)';

  for (const bo of betOffers) {
    if (bo.suspended) continue;
    const rawLabel = (bo.criterion?.englishLabel ?? bo.criterion?.label ?? '').trim();
    const labelLower = rawLabel.toLowerCase();
    const outcomes = (bo.outcomes ?? []).filter(
      (o) => !o.status || o.status === 'OPEN'
    );
    if (outcomes.length === 0) continue;

    // 1) Mac Sonucu (Full Time 1X2)
    if (labelLower === 'full time') {
      for (const o of outcomes) {
        const dec = kambiOddsToDecimal(o.odds);
        if (!dec) continue;
        const lbl = (o.englishLabel ?? o.label ?? '').trim();
        let sel: 'home' | 'draw' | 'away' | null = null;
        let labelTr = '';
        if (lbl === '1' || o.type === 'OT_ONE') {
          sel = 'home';
          labelTr = `${homeTeam} Kazanır (MS 1)`;
        } else if (lbl === 'X' || o.type === 'OT_CROSS') {
          sel = 'draw';
          labelTr = 'Beraberlik (MS X)';
        } else if (lbl === '2' || o.type === 'OT_TWO') {
          sel = 'away';
          labelTr = `${awayTeam} Kazanır (MS 2)`;
        }
        if (!sel) continue;
        pushOfferBookmaker(
          map,
          buildCanonicalMarketKey({ marketType: 'h2h', selection: sel }),
          {
            category: 'main',
            marketKey: 'h2h',
            marketLabelTr: 'Maç Sonucu',
            selectionLabelTr: labelTr,
            europeMarketLabel: `1X2 · ${lbl}`,
          },
          { bookmakerKey: bmKey, bookmakerName: bmName, isSharp: false, odds: dec, updatedAt }
        );
      }
      continue;
    }

    // 2) Cifte Sans (Double Chance — sadece mac geneli)
    if (labelLower === 'double chance') {
      for (const o of outcomes) {
        const dec = kambiOddsToDecimal(o.odds);
        if (!dec) continue;
        const lbl = (o.englishLabel ?? o.label ?? '').trim().toUpperCase();
        const dcMap: Record<string, { sel: string; labelTr: string }> = {
          '1X': { sel: '1x', labelTr: `${homeTeam} veya Beraberlik (1X)` },
          '12': { sel: '12', labelTr: `${homeTeam} veya ${awayTeam} (12)` },
          X2: { sel: 'x2', labelTr: `Beraberlik veya ${awayTeam} (X2)` },
        };
        const hit = dcMap[lbl];
        if (!hit) continue;
        pushOfferBookmaker(
          map,
          buildCanonicalMarketKey({ marketType: 'double_chance', selection: hit.sel }),
          {
            category: 'main',
            marketKey: 'double_chance',
            marketLabelTr: 'Çifte Şans',
            selectionLabelTr: hit.labelTr,
            europeMarketLabel: `Double Chance · ${lbl}`,
          },
          { bookmakerKey: bmKey, bookmakerName: bmName, isSharp: false, odds: dec, updatedAt }
        );
      }
      continue;
    }

    // 3) Karsilikli Gol (Both Teams To Score — sadece mac geneli)
    if (labelLower === 'both teams to score') {
      const yesOut = outcomes.find((o) => (o.englishLabel ?? o.label ?? '').toLowerCase() === 'yes');
      const noOut = outcomes.find((o) => (o.englishLabel ?? o.label ?? '').toLowerCase() === 'no');
      const yesDec = kambiOddsToDecimal(yesOut?.odds);
      const noDec = kambiOddsToDecimal(noOut?.odds);
      if (yesDec) {
        pushOfferBookmaker(
          map,
          buildCanonicalMarketKey({ marketType: 'btts', selection: 'yes' }),
          {
            category: 'goals',
            marketKey: 'btts',
            marketLabelTr: 'Karşılıklı Gol',
            selectionLabelTr: 'KG Var',
            europeMarketLabel: 'BTTS · Yes',
          },
          {
            bookmakerKey: bmKey,
            bookmakerName: bmName,
            isSharp: false,
            odds: yesDec,
            oppositeOdds: noDec || undefined,
            updatedAt,
          }
        );
      }
      if (noDec) {
        pushOfferBookmaker(
          map,
          buildCanonicalMarketKey({ marketType: 'btts', selection: 'no' }),
          {
            category: 'goals',
            marketKey: 'btts',
            marketLabelTr: 'Karşılıklı Gol',
            selectionLabelTr: 'KG Yok',
            europeMarketLabel: 'BTTS · No',
          },
          {
            bookmakerKey: bmKey,
            bookmakerName: bmName,
            isSharp: false,
            odds: noDec,
            oppositeOdds: yesDec || undefined,
            updatedAt,
          }
        );
      }
      continue;
    }

    // 4) Toplam Gol / Korner / Kart Alt-Ust (sadece mac geneli: "Total Goals", "Total Corners", "Total Cards")
    if (
      labelLower === 'total goals' ||
      labelLower === 'total corners' ||
      labelLower === 'total cards'
    ) {
      const isCorner = labelLower === 'total corners';
      const isCard = labelLower === 'total cards';
      const overOut = outcomes.find((o) => (o.englishLabel ?? o.label ?? '').toLowerCase() === 'over');
      const underOut = outcomes.find((o) => (o.englishLabel ?? o.label ?? '').toLowerCase() === 'under');
      const line = kambiLineToNumber(overOut?.line ?? underOut?.line);
      if (line === undefined) continue;

      const overDec = kambiOddsToDecimal(overOut?.odds);
      const underDec = kambiOddsToDecimal(underOut?.odds);
      const unitTr = isCorner ? 'Korner' : isCard ? 'Kart' : 'Gol';
      const marketType = isCorner ? 'corners' : isCard ? 'cards' : 'totals';
      const marketKey = isCorner
        ? 'alternate_totals_corners'
        : isCard
        ? 'alternate_totals_cards'
        : 'totals';

      if (overDec) {
        pushOfferBookmaker(
          map,
          buildCanonicalMarketKey({ marketType, line, selection: 'over' }),
          {
            category: isCorner || isCard ? 'corners_cards' : 'goals',
            marketKey,
            marketLabelTr: `Toplam ${unitTr} ${line}`,
            selectionLabelTr: `${line} ${unitTr} Üst`,
            europeMarketLabel: `${rawLabel} Over ${line}`,
            line,
            ruleNote: isCard
              ? 'Kırmızı kart Avrupa bürolarında 2 kart puanı sayılabilir; İddaa kuralını kontrol edin.'
              : undefined,
          },
          {
            bookmakerKey: bmKey,
            bookmakerName: bmName,
            isSharp: false,
            odds: overDec,
            oppositeOdds: underDec || undefined,
            updatedAt,
          }
        );
      }
      if (underDec) {
        pushOfferBookmaker(
          map,
          buildCanonicalMarketKey({ marketType, line, selection: 'under' }),
          {
            category: isCorner || isCard ? 'corners_cards' : 'goals',
            marketKey,
            marketLabelTr: `Toplam ${unitTr} ${line}`,
            selectionLabelTr: `${line} ${unitTr} Alt`,
            europeMarketLabel: `${rawLabel} Under ${line}`,
            line,
          },
          {
            bookmakerKey: bmKey,
            bookmakerName: bmName,
            isSharp: false,
            odds: underDec,
            oppositeOdds: overDec || undefined,
            updatedAt,
          }
        );
      }
      continue;
    }

    // 4b) 1. Yari / 2. Yari Sonucu ("Half Time" / "2nd Half")
    if (labelLower === 'half time' || labelLower === '2nd half') {
      const is1H = labelLower === 'half time';
      const mType = is1H ? 'ht_h2h' : 'h2_h2h';
      const prefix = is1H ? '1. Yarı' : '2. Yarı';
      for (const o of outcomes) {
        const dec = kambiOddsToDecimal(o.odds);
        if (!dec) continue;
        const lbl = (o.englishLabel ?? o.label ?? '').trim();
        let sel: 'home' | 'draw' | 'away' | null = null;
        let labelTr = '';
        if (lbl === '1' || o.type === 'OT_ONE') {
          sel = 'home';
          labelTr = `${prefix}: ${homeTeam} Kazanır`;
        } else if (lbl === 'X' || o.type === 'OT_CROSS') {
          sel = 'draw';
          labelTr = `${prefix}: Beraberlik`;
        } else if (lbl === '2' || o.type === 'OT_TWO') {
          sel = 'away';
          labelTr = `${prefix}: ${awayTeam} Kazanır`;
        }
        if (!sel) continue;
        pushOfferBookmaker(
          map,
          buildCanonicalMarketKey({ marketType: mType, selection: sel }),
          {
            category: 'main',
            marketKey: mType,
            marketLabelTr: `${prefix} Sonucu`,
            selectionLabelTr: labelTr,
            europeMarketLabel: `${rawLabel} · ${lbl}`,
          },
          { bookmakerKey: bmKey, bookmakerName: bmName, isSharp: false, odds: dec, updatedAt }
        );
      }
      continue;
    }

    // 4c) 1. Yari Cifte Sans ("Double Chance - 1st Half")
    if (labelLower === 'double chance - 1st half') {
      for (const o of outcomes) {
        const dec = kambiOddsToDecimal(o.odds);
        if (!dec) continue;
        const lbl = (o.englishLabel ?? o.label ?? '').trim().toUpperCase();
        const dcMap: Record<string, { sel: string; labelTr: string }> = {
          '1X': { sel: '1x', labelTr: `1. Yarı: ${homeTeam} veya Beraberlik (1X)` },
          '12': { sel: '12', labelTr: `1. Yarı: ${homeTeam} veya ${awayTeam} (12)` },
          X2: { sel: 'x2', labelTr: `1. Yarı: Beraberlik veya ${awayTeam} (X2)` },
        };
        const hit = dcMap[lbl];
        if (!hit) continue;
        pushOfferBookmaker(
          map,
          buildCanonicalMarketKey({ marketType: 'ht_dc', selection: hit.sel }),
          {
            category: 'main',
            marketKey: 'ht_double_chance',
            marketLabelTr: '1. Yarı Çifte Şans',
            selectionLabelTr: hit.labelTr,
            europeMarketLabel: `1H Double Chance · ${lbl}`,
          },
          { bookmakerKey: bmKey, bookmakerName: bmName, isSharp: false, odds: dec, updatedAt }
        );
      }
      continue;
    }

    // 4d) 1. Yari Toplam Gol Alt/Ust & 1. Yari Toplam Korner Alt/Ust
    if (labelLower === 'total goals - 1st half' || labelLower === 'total corners - 1st half') {
      const isCorner = labelLower.includes('corners');
      const overOut = outcomes.find((o) => (o.englishLabel ?? o.label ?? '').toLowerCase() === 'over');
      const underOut = outcomes.find((o) => (o.englishLabel ?? o.label ?? '').toLowerCase() === 'under');
      const line = kambiLineToNumber(overOut?.line ?? underOut?.line);
      if (line === undefined) continue;

      const overDec = kambiOddsToDecimal(overOut?.odds);
      const underDec = kambiOddsToDecimal(underOut?.odds);
      const mType = isCorner ? 'ht_corners' : 'ht_totals';
      const title = isCorner ? '1. Yarı Korner' : '1. Yarı Toplam Gol';
      const cat = isCorner ? 'corners_cards' : 'goals';

      if (overDec) {
        pushOfferBookmaker(
          map,
          buildCanonicalMarketKey({ marketType: mType, line, selection: 'over' }),
          {
            category: cat,
            marketKey: mType,
            marketLabelTr: `${title} ${line}`,
            selectionLabelTr: `1. Yarı ${line} ${isCorner ? 'Korner ' : ''}Üst`,
            europeMarketLabel: `${rawLabel} Over ${line}`,
            line,
          },
          {
            bookmakerKey: bmKey,
            bookmakerName: bmName,
            isSharp: false,
            odds: overDec,
            oppositeOdds: underDec || undefined,
            updatedAt,
          }
        );
      }
      if (underDec) {
        pushOfferBookmaker(
          map,
          buildCanonicalMarketKey({ marketType: mType, line, selection: 'under' }),
          {
            category: cat,
            marketKey: mType,
            marketLabelTr: `${title} ${line}`,
            selectionLabelTr: `1. Yarı ${line} ${isCorner ? 'Korner ' : ''}Alt`,
            europeMarketLabel: `${rawLabel} Under ${line}`,
            line,
          },
          {
            bookmakerKey: bmKey,
            bookmakerName: bmName,
            isSharp: false,
            odds: underDec,
            oppositeOdds: overDec || undefined,
            updatedAt,
          }
        );
      }
      continue;
    }

    // 4e) 1. Yari / 2. Yari Karsilikli Gol
    if (
      labelLower === 'both teams to score - 1st half' ||
      labelLower === 'both teams to score - 2nd half'
    ) {
      const is1H = labelLower.includes('1st half');
      const mType = is1H ? 'ht_btts' : 'h2_btts';
      const prefix = is1H ? '1. Yarı' : '2. Yarı';
      const yesOut = outcomes.find((o) => (o.englishLabel ?? o.label ?? '').toLowerCase() === 'yes');
      const noOut = outcomes.find((o) => (o.englishLabel ?? o.label ?? '').toLowerCase() === 'no');
      const yesDec = kambiOddsToDecimal(yesOut?.odds);
      const noDec = kambiOddsToDecimal(noOut?.odds);
      if (yesDec) {
        pushOfferBookmaker(
          map,
          buildCanonicalMarketKey({ marketType: mType, selection: 'yes' }),
          {
            category: 'goals',
            marketKey: mType,
            marketLabelTr: `${prefix} Karşılıklı Gol`,
            selectionLabelTr: `${prefix} KG Var`,
            europeMarketLabel: `${rawLabel} · Yes`,
          },
          {
            bookmakerKey: bmKey,
            bookmakerName: bmName,
            isSharp: false,
            odds: yesDec,
            oppositeOdds: noDec || undefined,
            updatedAt,
          }
        );
      }
      if (noDec) {
        pushOfferBookmaker(
          map,
          buildCanonicalMarketKey({ marketType: mType, selection: 'no' }),
          {
            category: 'goals',
            marketKey: mType,
            marketLabelTr: `${prefix} Karşılıklı Gol`,
            selectionLabelTr: `${prefix} KG Yok`,
            europeMarketLabel: `${rawLabel} · No`,
          },
          {
            bookmakerKey: bmKey,
            bookmakerName: bmName,
            isSharp: false,
            odds: noDec,
            oppositeOdds: yesDec || undefined,
            updatedAt,
          }
        );
      }
      continue;
    }

    // 4f) Takim Toplam Gol / Korner ("Total Goals by X" / "Total Corners by X" — 1st/2nd half haric)
    if (
      (labelLower.startsWith('total goals by ') || labelLower.startsWith('total corners by ')) &&
      !labelLower.includes('1st half') &&
      !labelLower.includes('2nd half')
    ) {
      const isCorner = labelLower.startsWith('total corners by ');
      const teamPart = rawLabel.replace(/^total (goals|corners) by /i, '').trim();
      const isHome = teamsMatch(teamPart, homeTeam);
      const isAway = !isHome && teamsMatch(teamPart, awayTeam);
      if (!isHome && !isAway) continue;

      const overOut = outcomes.find((o) => (o.englishLabel ?? o.label ?? '').toLowerCase() === 'over');
      const underOut = outcomes.find((o) => (o.englishLabel ?? o.label ?? '').toLowerCase() === 'under');
      const line = kambiLineToNumber(overOut?.line ?? underOut?.line);
      if (line === undefined) continue;

      const overDec = kambiOddsToDecimal(overOut?.odds);
      const underDec = kambiOddsToDecimal(underOut?.odds);
      const mType = isCorner
        ? isHome
          ? 'home_corners'
          : 'away_corners'
        : isHome
        ? 'home_totals'
        : 'away_totals';
      const teamLabel = isHome ? homeTeam : awayTeam;
      const unitTr = isCorner ? 'Korner' : 'Gol';
      const cat = isCorner ? 'corners_cards' : 'goals';

      if (overDec) {
        pushOfferBookmaker(
          map,
          buildCanonicalMarketKey({ marketType: mType, line, selection: 'over' }),
          {
            category: cat,
            marketKey: mType,
            marketLabelTr: `${teamLabel} ${unitTr} ${line}`,
            selectionLabelTr: `${teamLabel} ${line} ${isCorner ? 'Korner ' : ''}Üst`,
            europeMarketLabel: `${rawLabel} Over ${line}`,
            line,
          },
          {
            bookmakerKey: bmKey,
            bookmakerName: bmName,
            isSharp: false,
            odds: overDec,
            oppositeOdds: underDec || undefined,
            updatedAt,
          }
        );
      }
      if (underDec) {
        pushOfferBookmaker(
          map,
          buildCanonicalMarketKey({ marketType: mType, line, selection: 'under' }),
          {
            category: cat,
            marketKey: mType,
            marketLabelTr: `${teamLabel} ${unitTr} ${line}`,
            selectionLabelTr: `${teamLabel} ${line} ${isCorner ? 'Korner ' : ''}Alt`,
            europeMarketLabel: `${rawLabel} Under ${line}`,
            line,
          },
          {
            bookmakerKey: bmKey,
            bookmakerName: bmName,
            isSharp: false,
            odds: underDec,
            oppositeOdds: overDec || undefined,
            updatedAt,
          }
        );
      }
      continue;
    }

    // 4g) Kim Daha Cok Korner Kullanir ("Most Corners")
    if (labelLower === 'most corners') {
      for (const o of outcomes) {
        const dec = kambiOddsToDecimal(o.odds);
        if (!dec) continue;
        const lbl = (o.englishLabel ?? o.label ?? '').trim();
        let sel: 'home' | 'draw' | 'away' | null = null;
        let labelTr = '';
        if (lbl === '1' || o.type === 'OT_ONE') {
          sel = 'home';
          labelTr = `Daha Çok Korner: ${homeTeam}`;
        } else if (lbl === 'X' || o.type === 'OT_CROSS') {
          sel = 'draw';
          labelTr = 'Korner Sayısı Eşit';
        } else if (lbl === '2' || o.type === 'OT_TWO') {
          sel = 'away';
          labelTr = `Daha Çok Korner: ${awayTeam}`;
        }
        if (!sel) continue;
        pushOfferBookmaker(
          map,
          buildCanonicalMarketKey({ marketType: 'most_corners', selection: sel }),
          {
            category: 'corners_cards',
            marketKey: 'most_corners',
            marketLabelTr: 'Kim Daha Çok Korner',
            selectionLabelTr: labelTr,
            europeMarketLabel: `Most Corners · ${lbl}`,
          },
          { bookmakerKey: bmKey, bookmakerName: bmName, isSharp: false, odds: dec, updatedAt }
        );
      }
      continue;
    }

    // 5) Oyuncu Ozel Bahisleri (Player Props — 1st/2nd Half haric, sadece mac geneli)
    if (labelLower.includes('1st half') || labelLower.includes('2nd half')) continue;

    let propType: 'shots_on_target' | 'shots' | 'anytime_goalscorer' | 'assists' | 'card' | null =
      null;
    let marketKey = '';
    let selectionKey = 'over';

    if (labelLower.startsWith("player's shots on target") || labelLower.startsWith('player’s shots on target')) {
      propType = 'shots_on_target';
      marketKey = 'player_shots_on_target';
    } else if (labelLower.startsWith("player's shots") || labelLower.startsWith('player’s shots')) {
      propType = 'shots';
      marketKey = 'player_shots';
    } else if (labelLower === 'to score') {
      propType = 'anytime_goalscorer';
      marketKey = 'player_goal_scorer_anytime';
      selectionKey = 'yes';
    } else if (labelLower.startsWith('to give an assist')) {
      propType = 'assists';
      marketKey = 'player_assists';
    } else if (labelLower === 'to get a card') {
      propType = 'card';
      marketKey = 'player_to_receive_card';
      selectionKey = 'yes';
    }

    if (propType) {
      for (const o of outcomes) {
        const side = (o.englishLabel ?? o.label ?? '').toLowerCase();
        if (side === 'under' || side === 'no') continue;
        const playerName = (o.participant ?? '').trim();
        const dec = kambiOddsToDecimal(o.odds);
        if (!playerName || !dec) continue;

        let line = kambiLineToNumber(o.line);
        if (propType === 'anytime_goalscorer' || propType === 'card') {
          line = undefined;
        } else if (propType === 'assists') {
          line = 0.5;
        }

        const labels = formatPlayerPropLabelTr(propType, playerName, line);
        pushOfferBookmaker(
          map,
          buildCanonicalMarketKey({
            marketType: propType,
            playerName,
            line,
            selection: selectionKey,
          }),
          {
            category: 'player_props',
            marketKey,
            marketLabelTr: labels.marketLabelTr,
            selectionLabelTr: labels.selectionLabelTr,
            europeMarketLabel: labels.europeMarketLabel,
            playerName,
            line,
            ruleNote: labels.ruleNote,
          },
          { bookmakerKey: bmKey, bookmakerName: bmName, isSharp: false, odds: dec, updatedAt }
        );
      }
    }
  }
}

function parseKambiEventItem(
  item: KambiEventWrapper,
  forcedLeagueCode: LeagueCode | null,
  now: string
): EuropeLiveEvent | null {
  const ev = item.event;
  if (!ev?.id || !ev.homeName || !ev.awayName || !ev.start) return null;
  if (ev.state && ev.state !== 'NOT_STARTED') return null;

  const pathNames = (ev.path ?? []).map((p) => p.englishName ?? p.name ?? '').filter(Boolean);
  const fullContext = `${pathNames.join(' ')} ${ev.group ?? ''} ${ev.homeName} ${ev.awayName}`;
  if (isNonRealFootball(fullContext)) return null;

  const country = pathNames.length >= 2 ? pathNames[1] : undefined;
  const rawGroup = ev.group || pathNames[pathNames.length - 1] || undefined;
  const leagueName =
    country && rawGroup && !rawGroup.toLowerCase().includes(country.toLowerCase())
      ? `${country} - ${rawGroup}`
      : rawGroup;

  const offersByCanonicalKey: EuropeLiveEvent['offersByCanonicalKey'] = new Map();
  ingestKambiBetOffers(offersByCanonicalKey, ev.homeName, ev.awayName, item.betOffers ?? [], now);

  return {
    id: `kambi_${ev.id}`,
    leagueCode: forcedLeagueCode ?? 'other',
    leagueName,
    leagueCountry: country,
    leagueFlag: resolveCountryFlag(`${country ?? ''} ${leagueName ?? ''}`),
    homeTeam: ev.homeName,
    awayTeam: ev.awayName,
    kickoffAt: ev.start,
    offersByCanonicalKey,
  };
}

async function fetchKambiLeagueEvents(leagueCode: TargetLeagueCode): Promise<EuropeLiveEvent[]> {
  const path = KAMBI_LEAGUE_PATHS[leagueCode];
  const url = `https://eu-offering-api.kambicdn.com/offering/v2018/ub/listView/${path}.json?lang=en_GB&market=GB&client_id=2&channel_id=1&useCombined=true`;
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(7000) });
  if (!res.ok) return [];

  const data = (await res.json()) as { events?: KambiEventWrapper[] };
  const now = new Date().toISOString();
  const out: EuropeLiveEvent[] = [];

  for (const item of data.events ?? []) {
    const parsed = parseKambiEventItem(item, leagueCode, now);
    if (parsed) out.push(parsed);
  }
  return out;
}

async function fetchKambiAllFootballEvents(): Promise<EuropeLiveEvent[]> {
  const url =
    'https://eu-offering-api.kambicdn.com/offering/v2018/ub/listView/football/all/all/all/matches.json?lang=en_GB&market=GB&client_id=2&channel_id=1&useCombined=true';
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(8000) });
  if (!res.ok) return [];

  const data = (await res.json()) as { events?: KambiEventWrapper[] };
  const now = new Date().toISOString();
  const out: EuropeLiveEvent[] = [];

  for (const item of data.events ?? []) {
    const parsed = parseKambiEventItem(item, null, now);
    if (parsed && parsed.offersByCanonicalKey.size > 0) {
      out.push(parsed);
    }
  }
  return out;
}

async function fetchPinnacleAllFootballEvents(
  iddaaEvents?: Array<{ homeTeam: string; awayTeam: string }>
): Promise<EuropeLiveEvent[]> {
  const matchupsRes = await fetch(
    'https://guest.api.arcadia.pinnacle.com/0.1/sports/29/matchups?withSpecials=false',
    {
      headers: HEADERS,
      signal: AbortSignal.timeout(10000),
    }
  );
  if (!matchupsRes.ok) return [];

  const matchups = (await matchupsRes.json()) as PinnacleMatchup[];
  const now = new Date().toISOString();

  // Sadece Iddaa'da bulunan veya 9 ana ligdeki baslamamis maclari sec (Render 512MB RAM dostu)
  const selectedMatchups: Array<{
    mu: PinnacleMatchup;
    home: string;
    away: string;
    leagueId: number;
    leagueCode: LeagueCode;
    rawLeagueName: string;
    rawLeagueGroup: string;
  }> = [];
  const leagueIdsToFetch = new Set<number>(Object.values(PINNACLE_LEAGUE_IDS));

  for (const mu of matchups) {
    if (mu.type !== 'matchup' || mu.parentId || mu.isLive) continue;
    const home = mu.participants?.find((p) => p.alignment === 'home')?.name;
    const away = mu.participants?.find((p) => p.alignment === 'away')?.name;
    const leagueId = mu.league?.id;
    if (!home || !away || !mu.startTime || !leagueId) continue;

    const rawLeagueName = mu.league?.name ?? '';
    const rawLeagueGroup = mu.league?.group ?? '';
    if (isNonRealFootball(`${rawLeagueName} ${rawLeagueGroup} ${home} ${away}`)) continue;

    const leagueCode: LeagueCode = PINNACLE_ID_TO_LEAGUE_CODE.get(leagueId) ?? 'other';
    const isTargetLeague = leagueCode !== 'other';
    const matchesIddaa =
      !iddaaEvents ||
      iddaaEvents.length === 0 ||
      iddaaEvents.some((ev) => teamsMatch(ev.homeTeam, home) && teamsMatch(ev.awayTeam, away));

    if (!isTargetLeague && !matchesIddaa) continue;

    leagueIdsToFetch.add(leagueId);
    selectedMatchups.push({
      mu,
      home,
      away,
      leagueId,
      leagueCode,
      rawLeagueName,
      rawLeagueGroup,
    });
  }

  if (selectedMatchups.length === 0) return [];

  const selectedIds = new Set(selectedMatchups.map((s) => s.mu.id));
  const marketsByMatchup = new Map<number, PinnacleMarket[]>();

  // 18.7MB tek dev JSON yerine sadece eslesen liglerin kucuk primaryOnly=true marketlerini 12'serli grupla cek
  const leagueIdList = Array.from(leagueIdsToFetch);
  const BATCH_SIZE = 12;
  for (let i = 0; i < leagueIdList.length; i += BATCH_SIZE) {
    const batch = leagueIdList.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (lid) => {
        try {
          const res = await fetch(
            `https://guest.api.arcadia.pinnacle.com/0.1/leagues/${lid}/markets/straight?primaryOnly=true`,
            {
              headers: HEADERS,
              signal: AbortSignal.timeout(5000),
            }
          );
          if (!res.ok) return;
          const leagueMarkets = (await res.json()) as PinnacleMarket[];
          for (const m of leagueMarkets) {
            if (!selectedIds.has(m.matchupId)) continue;
            if (m.period !== 0 || m.status !== 'open') continue;
            if (m.type !== 'moneyline' && m.type !== 'total') continue;
            const arr = marketsByMatchup.get(m.matchupId) ?? [];
            arr.push(m);
            marketsByMatchup.set(m.matchupId, arr);
          }
        } catch {
          // Tekil lig hatasi diger ligleri etkilemez
        }
      })
    );
  }

  const out: EuropeLiveEvent[] = [];
  for (const { mu, home, away, leagueCode, rawLeagueName, rawLeagueGroup } of selectedMatchups) {
    const offersByCanonicalKey: EuropeLiveEvent['offersByCanonicalKey'] = new Map();
    const muMarkets = marketsByMatchup.get(mu.id) ?? [];

    for (const m of muMarkets) {
      if (m.type === 'moneyline') {
        for (const p of m.prices ?? []) {
          const dec = americanToDecimal(p.price ?? 0);
          if (!dec) continue;
          const sel =
            p.designation === 'home'
              ? 'home'
              : p.designation === 'away'
              ? 'away'
              : p.designation === 'draw'
              ? 'draw'
              : null;
          if (!sel) continue;
          const labelTr =
            sel === 'home'
              ? `${home} Kazanır (MS 1)`
              : sel === 'away'
              ? `${away} Kazanır (MS 2)`
              : 'Beraberlik (MS X)';
          pushOfferBookmaker(
            offersByCanonicalKey,
            buildCanonicalMarketKey({ marketType: 'h2h', selection: sel }),
            {
              category: 'main',
              marketKey: 'h2h',
              marketLabelTr: 'Maç Sonucu',
              selectionLabelTr: labelTr,
              europeMarketLabel: `1X2 · ${sel}`,
            },
            {
              bookmakerKey: 'pinnacle',
              bookmakerName: 'Pinnacle',
              isSharp: true,
              odds: dec,
              updatedAt: now,
            }
          );
        }
      } else if (m.type === 'total') {
        const overP = m.prices?.find((p) => p.designation === 'over');
        const underP = m.prices?.find((p) => p.designation === 'under');
        const line = overP?.points ?? underP?.points;
        if (line === undefined || line % 0.5 !== 0) continue; // Sadece .5 cizgileri (Iddaa uyumlu)

        const overDec = americanToDecimal(overP?.price ?? 0);
        const underDec = americanToDecimal(underP?.price ?? 0);

        if (overDec) {
          pushOfferBookmaker(
            offersByCanonicalKey,
            buildCanonicalMarketKey({ marketType: 'totals', line, selection: 'over' }),
            {
              category: 'goals',
              marketKey: 'totals',
              marketLabelTr: `Toplam Gol ${line}`,
              selectionLabelTr: `${line} Üst`,
              europeMarketLabel: `Goals Over ${line}`,
              line,
            },
            {
              bookmakerKey: 'pinnacle',
              bookmakerName: 'Pinnacle',
              isSharp: true,
              odds: overDec,
              oppositeOdds: underDec || undefined,
              updatedAt: now,
            }
          );
        }
        if (underDec) {
          pushOfferBookmaker(
            offersByCanonicalKey,
            buildCanonicalMarketKey({ marketType: 'totals', line, selection: 'under' }),
            {
              category: 'goals',
              marketKey: 'totals',
              marketLabelTr: `Toplam Gol ${line}`,
              selectionLabelTr: `${line} Alt`,
              europeMarketLabel: `Goals Under ${line}`,
              line,
            },
            {
              bookmakerKey: 'pinnacle',
              bookmakerName: 'Pinnacle',
              isSharp: true,
              odds: underDec,
              oppositeOdds: overDec || undefined,
              updatedAt: now,
            }
          );
        }
      }
    }

    if (offersByCanonicalKey.size > 0) {
      out.push({
        id: `pin_${mu.id}`,
        leagueCode,
        leagueName: rawLeagueName || undefined,
        leagueCountry: rawLeagueGroup || undefined,
        leagueFlag: resolveCountryFlag(`${rawLeagueGroup} ${rawLeagueName}`),
        homeTeam: home,
        awayTeam: away,
        kickoffAt: mu.startTime!,
        offersByCanonicalKey,
      });
    }
  }
  return out;
}

let inFlightUnlimited: Promise<{
  events: EuropeLiveEvent[];
  status: 'live' | 'demo';
  lastSyncAt: string;
  note: string;
}> | null = null;

/**
 * Unibet (Kambi EU) + Pinnacle (Sharp EU) sinirsiz, API anahtarsiz TUM DUNYA futbol oranlarini ceker
 * ve ayni maclari birlestirerek coklu buro ortalamasi + keskin (Sharp) Pinnacle orani sunar.
 */
export async function fetchUnlimitedEuropeEvents(
  iddaaEvents?: Array<{ homeTeam: string; awayTeam: string }>
): Promise<{
  events: EuropeLiveEvent[];
  status: 'live' | 'demo';
  lastSyncAt: string;
  note: string;
}> {
  const now = Date.now();
  if (!config.europeLiveEnabled) {
    return {
      events: [],
      status: 'demo',
      lastSyncAt: new Date(now).toISOString(),
      note: 'EUROPE_LIVE_ENABLED=false — Demo simülasyon modu.',
    };
  }

  if (listCache && now - listCache.fetchedAt < config.oddsCacheTtlMs) {
    return {
      events: listCache.events,
      status: listCache.events.length > 0 ? 'live' : 'demo',
      lastSyncAt: new Date(listCache.fetchedAt).toISOString(),
      note: listCache.note,
    };
  }

  if (inFlightUnlimited) {
    return inFlightUnlimited;
  }

  const promise = (async () => {
    const targetLeagueCodes = Object.keys(KAMBI_LEAGUE_PATHS) as TargetLeagueCode[];
    const [kambiTargetLists, kambiGlobalEvents, pinnacleEvents, oddsMathFeed] = await Promise.all([
      Promise.all(targetLeagueCodes.map((c) => fetchKambiLeagueEvents(c).catch(() => []))),
      fetchKambiAllFootballEvents().catch(() => []),
      fetchPinnacleAllFootballEvents(iddaaEvents).catch(() => []),
      fetchOddsMathGlobalFeed().catch(() => null),
    ]);

    // Kambi event'lerini deduplicate et (9 hedef lig varsa oncelikli lig kodunu koru)
    const kambiById = new Map<string, EuropeLiveEvent>();
    for (const ev of kambiTargetLists.flat()) {
      kambiById.set(ev.id, ev);
    }
    for (const ev of kambiGlobalEvents) {
      if (!kambiById.has(ev.id)) {
        kambiById.set(ev.id, ev);
      }
    }

    const kambiEvents = Array.from(kambiById.values());
    const merged: EuropeLiveEvent[] = [...kambiEvents];

    // Pinnacle (Sharp) oranlarini eslesen Kambi maclarina ekle; eslesmeyenleri yeni mac olarak ekle
    const MAX_DIFF_MS = 18 * 60 * 60 * 1000;
    for (const pinEv of pinnacleEvents) {
      const pinMs = new Date(pinEv.kickoffAt).getTime();
      const target = merged.find(
        (ev) =>
          teamsMatch(ev.homeTeam, pinEv.homeTeam) &&
          teamsMatch(ev.awayTeam, pinEv.awayTeam) &&
          Math.abs(new Date(ev.kickoffAt).getTime() - pinMs) <= MAX_DIFF_MS
      );

      if (target) {
        if (target.leagueCode === 'other' && pinEv.leagueCode !== 'other') {
          target.leagueCode = pinEv.leagueCode;
        }
        if (!target.leagueName && pinEv.leagueName) {
          target.leagueName = pinEv.leagueName;
        }
        if (!target.leagueCountry && pinEv.leagueCountry) {
          target.leagueCountry = pinEv.leagueCountry;
        }
        if ((!target.leagueFlag || target.leagueFlag === '⚽') && pinEv.leagueFlag) {
          target.leagueFlag = pinEv.leagueFlag;
        }
        for (const [key, pinOffer] of pinEv.offersByCanonicalKey.entries()) {
          for (const bm of pinOffer.bookmakers) {
            pushOfferBookmaker(target.offersByCanonicalKey, key, pinOffer, bm);
          }
        }
      } else {
        merged.push(pinEv);
      }
    }

    // 1XBET, Marathonbet ve Betway oranlarini sifir ek ag gecikmesiyle birlestir
    mergeOddsMathFeedIntoEvents(merged, oddsMathFeed, iddaaEvents);

    if (
      merged.length === 0 &&
      listCache &&
      listCache.events.length > 0 &&
      Date.now() - listCache.fetchedAt < 15 * 60 * 1000
    ) {
      return {
        events: listCache.events,
        status: 'live' as const,
        lastSyncAt: new Date(listCache.fetchedAt).toISOString(),
        note: listCache.note,
      };
    }

    const syncedAt = Date.now();
    const note =
      merged.length > 0
        ? `Pinnacle, Betfair, SBOBET, Marathonbet, 1XBET, Betway, Unibet canlı besleme (${merged.length} dünya maçı).`
        : 'Avrupa canlı beslemesi geçici olarak boş döndü.';

    listCache = {
      events: merged,
      fetchedAt: syncedAt,
      kambiCount: kambiEvents.length,
      pinnacleCount: pinnacleEvents.length,
      note,
    };

    return {
      events: merged,
      status: merged.length > 0 ? ('live' as const) : ('demo' as const),
      lastSyncAt: new Date(syncedAt).toISOString(),
      note,
    };
  })().finally(() => {
    inFlightUnlimited = null;
  });

  inFlightUnlimited = promise;
  return promise;
}

/**
 * Mac detayina tiklandiginda Kambi'den o macin 100–690 marketini (oyuncu isabetli sut,
 * oyuncu sut, gol atar, asist, kart, korner, KG, cifte sans, tum alt/ust) sinirsiz ceker.
 */
export async function fetchKambiEventDeepMarkets(
  eventId: string,
  leagueCode: LeagueCode,
  homeTeam: string,
  awayTeam: string,
  kickoffAt: string
): Promise<EuropeLiveEvent | null> {
  if (!config.europeLiveEnabled || !eventId.startsWith('kambi_')) return null;

  const cached = kambiDetailCache.get(eventId);
  if (cached && Date.now() - cached.fetchedAt < config.oddsCacheTtlMs) {
    return cached.event;
  }

  const numericId = eventId.replace('kambi_', '');
  try {
    const url = `https://eu-offering-api.kambicdn.com/offering/v2018/ub/betoffer/event/${numericId}.json?lang=en_GB&market=GB&client_id=2&channel_id=1&includeParticipants=true`;
    const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(7000) });
    if (!res.ok) return null;

    const data = (await res.json()) as { betOffers?: KambiBetOffer[] };
    const offersByCanonicalKey: EuropeLiveEvent['offersByCanonicalKey'] = new Map();
    ingestKambiBetOffers(
      offersByCanonicalKey,
      homeTeam,
      awayTeam,
      data.betOffers ?? [],
      new Date().toISOString()
    );

    const parsed: EuropeLiveEvent = {
      id: eventId,
      leagueCode,
      homeTeam,
      awayTeam,
      kickoffAt,
      offersByCanonicalKey,
    };
    if (kambiDetailCache.size >= 60) {
      const oldestKey = kambiDetailCache.keys().next().value;
      if (oldestKey) kambiDetailCache.delete(oldestKey);
    }
    kambiDetailCache.set(eventId, { event: parsed, fetchedAt: Date.now() });
    return parsed;
  } catch {
    return null;
  }
}
