import type { MarketCategory } from '../types/shared.js';

const TR_CHAR_MAP: Record<string, string> = {
  ç: 'c',
  Ç: 'c',
  ğ: 'g',
  Ğ: 'g',
  ı: 'i',
  İ: 'i',
  ö: 'o',
  Ö: 'o',
  ş: 's',
  Ş: 's',
  ü: 'u',
  Ü: 'u',
  é: 'e',
  è: 'e',
  ê: 'e',
  á: 'a',
  à: 'a',
  ä: 'a',
  ñ: 'n',
  ó: 'o',
  ú: 'u',
  ý: 'y',
};

const TEAM_ALIASES: Record<string, string> = {
  'galatasaray sk': 'galatasaray',
  'galatasaray a s': 'galatasaray',
  'galatasaray istanbul': 'galatasaray',
  'fenerbahce sk': 'fenerbahce',
  'fenerbahce istanbul': 'fenerbahce',
  'besiktas jk': 'besiktas',
  'besiktas istanbul': 'besiktas',
  'trabzonspor a s': 'trabzonspor',
  'istanbul basaksehir': 'basaksehir',
  'rams basaksehir': 'basaksehir',
  'basaksehir fk': 'basaksehir',
  'samsunspor': 'samsunspor',
  'goztepe sk': 'goztepe',
  'eyupspor': 'eyupspor',
  'man city': 'manchester city',
  'man utd': 'manchester united',
  'man united': 'manchester united',
  'spurs': 'tottenham hotspur',
  'tottenham': 'tottenham hotspur',
  'wolves': 'wolverhampton wanderers',
  'newcastle': 'newcastle united',
  'real madrid cf': 'real madrid',
  'fc barcelona': 'barcelona',
  'atletico de madrid': 'atletico madrid',
  'atl madrid': 'atletico madrid',
  'inter milan': 'inter',
  'internazionale': 'inter',
  'ac milan': 'milan',
  'bayern munich': 'bayern munih',
  'fc bayern munchen': 'bayern munih',
  'fc bayern munich': 'bayern munih',
  'borussia dortmund': 'dortmund',
  'bvb dortmund': 'dortmund',
  'bayer 04 leverkusen': 'bayer leverkusen',
  'paris saint germain': 'psg',
  'paris sg': 'psg',
  'olympique marseille': 'marsilya',
  'olympique de marseille': 'marsilya',
  'as roma': 'roma',
  'acf fiorentina': 'fiorentina',
};

const NOISE_TOKENS = new Set(['fc', 'fk', 'sk', 'jk', 'sc', 'ac', 'as', 'cf', 'afc', 'ssc', 'as']);

export function normalizeText(input: string): string {
  const replaced = input
    .split('')
    .map((ch) => TR_CHAR_MAP[ch] ?? ch)
    .join('')
    .toLowerCase();

  return replaced
    .replace(/[^a-z0-9\s.+]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeTeamName(name: string): string {
  const clean = normalizeText(name);
  if (TEAM_ALIASES[clean]) return TEAM_ALIASES[clean];
  const tokens = clean.split(' ').filter((t) => t && !NOISE_TOKENS.has(t));
  const compact = tokens.join(' ');
  return TEAM_ALIASES[compact] ?? compact;
}

/**
 * Iki oyuncu ismini (orn. "Victor Osimhen" vs "V. Osimhen" veya "Osimhen, Victor")
 * ortak anahtara normalize eder.
 */
export function normalizePlayerName(name: string): string {
  let clean = normalizeText(name);
  if (name.includes(',')) {
    const [last, first] = name.split(',').map((s) => normalizeText(s));
    clean = `${first ?? ''} ${last ?? ''}`.trim();
  }
  const parts = clean.split(' ').filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  const firstInitial = parts[0][0];
  const lastName = parts[parts.length - 1];
  return `${firstInitial}_${lastName}`;
}

export function diceSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const shorter = Math.min(a.length, b.length);
  const longer = Math.max(a.length, b.length);
  if ((a.includes(b) || b.includes(a)) && shorter / longer >= 0.72) {
    return 0.9;
  }

  const bigrams = (s: string) => {
    const set = new Map<string, number>();
    for (let i = 0; i < s.length - 1; i++) {
      const bg = s.slice(i, i + 2);
      set.set(bg, (set.get(bg) ?? 0) + 1);
    }
    return set;
  };

  const mapA = bigrams(a);
  const mapB = bigrams(b);
  let overlap = 0;
  for (const [bg, countA] of mapA.entries()) {
    const countB = mapB.get(bg) ?? 0;
    overlap += Math.min(countA, countB);
  }
  return (2 * overlap) / (Math.max(1, a.length - 1) + Math.max(1, b.length - 1));
}

export function teamsMatch(teamA: string, teamB: string): boolean {
  const na = normalizeTeamName(teamA);
  const nb = normalizeTeamName(teamB);
  if (!na || !nb) return false;
  if (na === nb) return true;
  // Farkli takimlari yanlis eslestirmemek icin (orn. Manchester City vs Manchester United)
  const tokA = na.split(' ');
  const tokB = nb.split(' ');
  if (tokA.length > 1 && tokB.length > 1 && tokA[0] === tokB[0] && tokA[1] !== tokB[1]) {
    return false;
  }
  return diceSimilarity(na, nb) >= 0.84;
}

/**
 * Iddaa oyuncu secim metnini ayristirir:
 *  - "Victor Osimhen 2+" -> { playerName: "Victor Osimhen", milestone: 2, line: 1.5 }
 *  - "Yunus Akgun"       -> { playerName: "Yunus Akgun", milestone: undefined, line: undefined }
 */
export function parseIddaaPlayerSelection(raw: string): {
  playerName: string;
  milestone?: number;
  line?: number;
} {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(.*?)\s+(\d+)\+$/);
  if (match) {
    const playerName = match[1].trim();
    const milestone = Number(match[2]);
    return {
      playerName,
      milestone,
      line: milestoneToOverLine(milestone),
    };
  }
  return { playerName: trimmed };
}

export function playersMatch(playerA: string, playerB: string): boolean {
  const fullA = normalizeText(playerA);
  const fullB = normalizeText(playerB);
  if (fullA === fullB) return true;
  if (normalizePlayerName(playerA) === normalizePlayerName(playerB)) return true;
  return diceSimilarity(fullA, fullB) >= 0.84;
}

/**
 * Iddaa'daki "2+ Isabetli Sut" -> Avrupa "Over 1.5" esik donusumu.
 * Ornek:
 *  - milestone "1+" -> line 0.5 (Over 0.5)
 *  - milestone "2+" -> line 1.5 (Over 1.5)
 *  - milestone "3+" -> line 2.5 (Over 2.5)
 */
export function milestoneToOverLine(milestoneCount: number): number {
  return Number((milestoneCount - 0.5).toFixed(1));
}

export function overLineToMilestone(overLine: number): number {
  return Math.floor(overLine) + 1;
}

export interface CanonicalMarketMeta {
  canonicalKey: string;
  category: MarketCategory;
  marketLabelTr: string;
  europeMarketLabel: string;
  ruleNote?: string;
}

export function buildCanonicalMarketKey(params: {
  marketType: string;
  selection: string;
  line?: number;
  playerName?: string;
}): string {
  const parts = [
    params.marketType.toLowerCase(),
    params.playerName ? normalizePlayerName(params.playerName) : '',
    params.line !== undefined ? String(params.line) : '',
    normalizeText(params.selection),
  ].filter(Boolean);
  return parts.join('::');
}

export function formatPlayerPropLabelTr(
  propType: 'shots_on_target' | 'shots' | 'anytime_goalscorer' | 'assists' | 'card',
  playerName: string,
  line?: number
): { marketLabelTr: string; selectionLabelTr: string; europeMarketLabel: string; ruleNote: string } {
  switch (propType) {
    case 'shots_on_target': {
      const milestone = line !== undefined ? overLineToMilestone(line) : 1;
      return {
        marketLabelTr: 'Oyuncu İsabetli Şut',
        selectionLabelTr: `${playerName} · ${milestone}+ İsabetli Şut`,
        europeMarketLabel: `Player Shots on Target Over ${line ?? 0.5}`,
        ruleNote: 'İddaa kuralı: Oyuncu ilk 11 başlamazsa veya süre almazsa kupon iade (1.00) olabilir.',
      };
    }
    case 'shots': {
      const milestone = line !== undefined ? overLineToMilestone(line) : 2;
      return {
        marketLabelTr: 'Oyuncu Toplam Şut',
        selectionLabelTr: `${playerName} · ${milestone}+ Şut`,
        europeMarketLabel: `Player Shots Over ${line ?? 1.5}`,
        ruleNote: 'İddaa kuralı: Direkten dönen şutlar toplam şut sayılır, isabetli şut sayılmaz.',
      };
    }
    case 'anytime_goalscorer':
      return {
        marketLabelTr: 'Oyuncu Gol Atar',
        selectionLabelTr: `${playerName} · Gol Atar`,
        europeMarketLabel: 'Anytime Goalscorer (Yes)',
        ruleNote: 'İddaa kuralı: Kendi kalesine goller ve seri penaltılar dahil edilmez.',
      };
    case 'assists':
      return {
        marketLabelTr: 'Oyuncu Asist Yapar',
        selectionLabelTr: `${playerName} · Asist Yapar`,
        europeMarketLabel: `Player Assists Over ${line ?? 0.5}`,
        ruleNote: 'İddaa kuralı: Asist değerlendirmesi resmi maç veri sağlayıcısına göre yapılır.',
      };
    case 'card':
      return {
        marketLabelTr: 'Oyuncu Kart Görür',
        selectionLabelTr: `${playerName} · Kart Görür`,
        europeMarketLabel: 'Player to Receive a Card (Yes)',
        ruleNote: 'İddaa kuralı: Yedek kulübesinde görülen kartlar geçerli sayılmaz.',
      };
  }
}
