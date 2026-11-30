import { normalizeTeamName, teamsMatch } from '../engine/normalize.js';

const ESPN_LEAGUES = [
  'tur.1',
  'eng.1',
  'esp.1',
  'ita.1',
  'ger.1',
  'fra.1',
  'uefa.champions',
  'uefa.europa',
  'uefa.europa.conf',
];

const LOGO_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Ilk acilista sifir gecikmeyle kullanilacak yerlesik resmi ESPN PNG kulup logolari.
 * Arka planda 9 ligdeki tum 222+ takim dinamik olarak ESPN'den cekilip bu sozluge eklenir.
 */
const STATIC_TEAM_LOGOS: Record<string, string> = {
  galatasaray: 'https://a.espncdn.com/i/teamlogos/soccer/500/432.png',
  fenerbahce: 'https://a.espncdn.com/i/teamlogos/soccer/500/436.png',
  besiktas: 'https://a.espncdn.com/i/teamlogos/soccer/500/1895.png',
  trabzonspor: 'https://a.espncdn.com/i/teamlogos/soccer/500/997.png',
  basaksehir: 'https://a.espncdn.com/i/teamlogos/soccer/500/7914.png',
  goztepe: 'https://a.espncdn.com/i/teamlogos/soccer/500/789.png',
  samsunspor: 'https://a.espncdn.com/i/teamlogos/soccer/500/2462.png',
  alanyaspor: 'https://a.espncdn.com/i/teamlogos/soccer/500/9078.png',
  kasimpasa: 'https://a.espncdn.com/i/teamlogos/soccer/500/997.png',
  arsenal: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png',
  liverpool: 'https://a.espncdn.com/i/teamlogos/soccer/500/364.png',
  'manchester city': 'https://a.espncdn.com/i/teamlogos/soccer/500/382.png',
  'manchester united': 'https://a.espncdn.com/i/teamlogos/soccer/500/360.png',
  chelsea: 'https://a.espncdn.com/i/teamlogos/soccer/500/363.png',
  'tottenham hotspur': 'https://a.espncdn.com/i/teamlogos/soccer/500/367.png',
  'real madrid': 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png',
  barcelona: 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png',
  'atletico madrid': 'https://a.espncdn.com/i/teamlogos/soccer/500/1068.png',
  sevilla: 'https://a.espncdn.com/i/teamlogos/soccer/500/243.png',
  espanyol: 'https://a.espncdn.com/i/teamlogos/soccer/500/88.png',
  getafe: 'https://a.espncdn.com/i/teamlogos/soccer/500/2922.png',
  inter: 'https://a.espncdn.com/i/teamlogos/soccer/500/110.png',
  milan: 'https://a.espncdn.com/i/teamlogos/soccer/500/103.png',
  juventus: 'https://a.espncdn.com/i/teamlogos/soccer/500/111.png',
  napoli: 'https://a.espncdn.com/i/teamlogos/soccer/500/114.png',
  roma: 'https://a.espncdn.com/i/teamlogos/soccer/500/104.png',
  fiorentina: 'https://a.espncdn.com/i/teamlogos/soccer/500/109.png',
  'bayern munih': 'https://a.espncdn.com/i/teamlogos/soccer/500/132.png',
  dortmund: 'https://a.espncdn.com/i/teamlogos/soccer/500/124.png',
  'bayer leverkusen': 'https://a.espncdn.com/i/teamlogos/soccer/500/131.png',
  'rb leipzig': 'https://a.espncdn.com/i/teamlogos/soccer/500/11420.png',
  psg: 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png',
  marsilya: 'https://a.espncdn.com/i/teamlogos/soccer/500/176.png',
};

const KNOWN_SHORT_CODES: Record<string, string> = {
  galatasaray: 'GS',
  fenerbahce: 'FB',
  besiktas: 'BJK',
  trabzonspor: 'TS',
  basaksehir: 'BŞK',
  goztepe: 'GÖZ',
  samsunspor: 'SAM',
  eyupspor: 'EYP',
  kasimpasa: 'KAS',
  arsenal: 'ARS',
  liverpool: 'LIV',
  'manchester city': 'MCI',
  'manchester united': 'MUN',
  chelsea: 'CHE',
  'tottenham hotspur': 'TOT',
  'real madrid': 'RMA',
  barcelona: 'BAR',
  'atletico madrid': 'ATM',
  espanyol: 'ESP',
  getafe: 'GET',
  inter: 'INT',
  milan: 'MIL',
  juventus: 'JUV',
  napoli: 'NAP',
  roma: 'ROM',
  fiorentina: 'FIO',
  'bayern munih': 'BAY',
  dortmund: 'BVB',
  'bayer leverkusen': 'B04',
  'rb leipzig': 'RBL',
  psg: 'PSG',
  marsilya: 'OM',
};

const dynamicLogos = new Map<string, string>(Object.entries(STATIC_TEAM_LOGOS));
let lastRefreshMs = 0;
let inflightRefresh: Promise<void> | null = null;

export async function ensureTeamLogosLoaded(): Promise<void> {
  const now = Date.now();
  if (lastRefreshMs > 0 && now - lastRefreshMs < LOGO_CACHE_TTL_MS) {
    return;
  }
  if (inflightRefresh) {
    await inflightRefresh;
    return;
  }

  inflightRefresh = (async () => {
    try {
      await Promise.all(
        ESPN_LEAGUES.map(async (slug) => {
          try {
            const res = await fetch(
              `https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/teams?limit=100`,
              {
                headers: { 'User-Agent': 'Mozilla/5.0 ValueRadar/1.0' },
                signal: AbortSignal.timeout(4500),
              }
            );
            if (!res.ok) return;
            const json = (await res.json()) as {
              sports?: Array<{
                leagues?: Array<{
                  teams?: Array<{
                    team?: {
                      displayName?: string;
                      shortDisplayName?: string;
                      name?: string;
                      logos?: Array<{ href?: string }>;
                    };
                  }>;
                }>;
              }>;
            };
            const teams = json.sports?.[0]?.leagues?.[0]?.teams ?? [];
            for (const entry of teams) {
              const t = entry.team;
              const href = t?.logos?.[0]?.href;
              if (!t || !href) continue;
              const names = [t.displayName, t.shortDisplayName, t.name].filter(
                (v): v is string => Boolean(v)
              );
              for (const n of names) {
                const key = normalizeTeamName(n);
                if (key) dynamicLogos.set(key, href);
              }
            }
          } catch {
            // Tek lig hatasi digerlerini etkilemesin
          }
        })
      );
      lastRefreshMs = Date.now();
    } finally {
      inflightRefresh = null;
    }
  })();

  await inflightRefresh;
}

export function resolveTeamLogoUrl(teamName: string): string | undefined {
  const norm = normalizeTeamName(teamName);
  if (!norm) return undefined;
  const direct = dynamicLogos.get(norm);
  if (direct) return direct;

  for (const [key, url] of dynamicLogos.entries()) {
    if (teamsMatch(norm, key)) {
      return url;
    }
  }
  return undefined;
}

export function resolveTeamShortCode(teamName: string): string {
  const norm = normalizeTeamName(teamName);
  if (KNOWN_SHORT_CODES[norm]) return KNOWN_SHORT_CODES[norm];
  const cleaned = teamName
    .replace(/\b(FC|FK|SK|JK|SC|AC|AS|CF|AFC|SSC)\b/gi, '')
    .replace(/[^A-Za-zÇĞİÖŞÜçğıöşü\s]/g, '')
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0].slice(0, 2) + words[1].slice(0, 1)).toUpperCase();
  }
  return (cleaned || teamName).slice(0, 3).toUpperCase();
}
