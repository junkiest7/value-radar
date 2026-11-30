import type { PlayerFormSummary } from '../types/shared.js';
import { normalizePlayerName, overLineToMilestone } from './normalize.js';

interface PlayerProfile {
  shotsOnTarget: number[];
  shots: number[];
  goals: number[];
  assists: number[];
  cards: number[];
}

/**
 * Super Lig + 5 Buyuk Lig + UEFA one cikan oyunculari icin son 5 mac istatistik profilleri.
 * Anahtar: normalizePlayerName(name) -> "v_osimhen", "m_salah" vb.
 */
const PLAYER_PROFILES: Record<string, PlayerProfile> = {
  v_osimhen: { shotsOnTarget: [3, 2, 1, 2, 4], shots: [5, 4, 3, 5, 6], goals: [1, 1, 0, 2, 1], assists: [0, 1, 0, 0, 0], cards: [0, 0, 1, 0, 0] },
  y_nesyri: { shotsOnTarget: [2, 2, 1, 3, 2], shots: [4, 3, 2, 5, 4], goals: [1, 1, 0, 2, 0], assists: [0, 0, 0, 0, 1], cards: [0, 0, 0, 1, 0] },
  d_tadic: { shotsOnTarget: [1, 0, 1, 1, 2], shots: [2, 1, 2, 2, 3], goals: [0, 0, 1, 0, 1], assists: [1, 1, 0, 1, 0], cards: [0, 0, 0, 0, 0] },
  r_silva: { shotsOnTarget: [1, 2, 1, 2, 1], shots: [3, 3, 2, 4, 2], goals: [1, 0, 1, 1, 0], assists: [0, 1, 0, 1, 0], cards: [0, 0, 0, 0, 1] },
  g_fernandes: { shotsOnTarget: [1, 0, 1, 0, 1], shots: [2, 1, 2, 1, 2], goals: [0, 0, 1, 0, 0], assists: [0, 0, 0, 1, 0], cards: [1, 0, 1, 1, 0] },
  s_szymanski: { shotsOnTarget: [1, 1, 0, 2, 1], shots: [3, 2, 1, 3, 2], goals: [0, 1, 0, 1, 0], assists: [1, 0, 0, 0, 1], cards: [0, 1, 0, 0, 0] },
  k_piatek: { shotsOnTarget: [2, 1, 2, 1, 2], shots: [4, 2, 3, 3, 4], goals: [1, 0, 1, 1, 0], assists: [0, 0, 0, 0, 0], cards: [0, 0, 1, 0, 0] },
  m_salah: { shotsOnTarget: [2, 2, 1, 3, 2], shots: [4, 5, 3, 5, 4], goals: [1, 1, 0, 2, 1], assists: [1, 0, 1, 0, 1], cards: [0, 0, 0, 0, 0] },
  b_saka: { shotsOnTarget: [2, 1, 2, 1, 2], shots: [4, 3, 3, 2, 4], goals: [1, 0, 1, 0, 1], assists: [0, 1, 1, 0, 1], cards: [0, 0, 0, 1, 0] },
  a_allister: { shotsOnTarget: [1, 0, 1, 0, 0], shots: [2, 1, 2, 1, 1], goals: [0, 0, 0, 0, 0], assists: [0, 1, 0, 0, 0], cards: [1, 0, 1, 0, 1] },
  e_haaland: { shotsOnTarget: [3, 2, 2, 1, 3], shots: [5, 4, 4, 3, 6], goals: [2, 1, 1, 0, 2], assists: [0, 0, 0, 0, 0], cards: [0, 0, 0, 0, 0] },
  c_palmer: { shotsOnTarget: [2, 1, 2, 1, 3], shots: [4, 3, 4, 2, 5], goals: [1, 0, 1, 1, 2], assists: [1, 1, 0, 0, 1], cards: [0, 1, 0, 0, 0] },
  k_mbappe: { shotsOnTarget: [3, 2, 2, 1, 3], shots: [6, 5, 4, 3, 5], goals: [1, 2, 1, 0, 1], assists: [0, 1, 0, 0, 0], cards: [0, 0, 0, 0, 0] },
  l_yamal: { shotsOnTarget: [1, 2, 1, 1, 2], shots: [3, 4, 2, 3, 4], goals: [0, 1, 0, 1, 0], assists: [1, 1, 0, 1, 1], cards: [0, 0, 0, 0, 0] },
  v_junior: { shotsOnTarget: [2, 1, 2, 2, 1], shots: [4, 3, 4, 5, 3], goals: [1, 0, 1, 1, 0], assists: [1, 0, 0, 1, 1], cards: [1, 0, 1, 0, 0] },
  gavi: { shotsOnTarget: [0, 1, 0, 0, 1], shots: [1, 1, 1, 0, 2], goals: [0, 0, 0, 0, 0], assists: [0, 0, 1, 0, 0], cards: [1, 1, 0, 1, 0] },
  l_martinez: { shotsOnTarget: [2, 1, 2, 2, 1], shots: [4, 3, 4, 3, 3], goals: [1, 0, 1, 1, 0], assists: [0, 0, 0, 1, 0], cards: [0, 1, 0, 0, 0] },
  t_hernandez: { shotsOnTarget: [1, 0, 0, 1, 0], shots: [2, 1, 1, 2, 1], goals: [0, 0, 0, 0, 0], assists: [1, 0, 0, 0, 0], cards: [1, 0, 1, 0, 1] },
  h_kane: { shotsOnTarget: [2, 3, 2, 1, 2], shots: [4, 5, 4, 3, 5], goals: [1, 2, 1, 0, 1], assists: [1, 0, 0, 1, 0], cards: [0, 0, 0, 0, 0] },
  j_musiala: { shotsOnTarget: [1, 2, 1, 2, 1], shots: [3, 4, 2, 3, 3], goals: [1, 1, 0, 1, 0], assists: [0, 1, 0, 0, 1], cards: [0, 0, 0, 0, 0] },
  o_dembele: { shotsOnTarget: [1, 2, 1, 1, 2], shots: [4, 3, 3, 2, 4], goals: [0, 1, 0, 1, 1], assists: [1, 0, 1, 0, 1], cards: [0, 0, 0, 0, 0] },
  s_min: { shotsOnTarget: [2, 1, 2, 2, 1], shots: [4, 3, 3, 4, 2], goals: [1, 0, 1, 1, 0], assists: [0, 1, 0, 0, 1], cards: [0, 0, 0, 0, 0] },
  b_fernandes: { shotsOnTarget: [1, 1, 0, 2, 1], shots: [3, 3, 2, 4, 3], goals: [0, 1, 0, 1, 0], assists: [1, 0, 1, 0, 1], cards: [1, 0, 1, 0, 1] },
  j_alvarez: { shotsOnTarget: [2, 2, 1, 2, 1], shots: [4, 3, 3, 4, 2], goals: [1, 1, 0, 1, 0], assists: [0, 0, 1, 0, 0], cards: [0, 0, 0, 0, 0] },
  f_wirtz: { shotsOnTarget: [1, 2, 1, 1, 2], shots: [3, 3, 2, 3, 4], goals: [0, 1, 1, 0, 1], assists: [1, 1, 0, 1, 0], cards: [0, 0, 0, 0, 0] },
};

function resolveStatType(marketKey: string): {
  field: keyof PlayerProfile;
  statLabel: string;
  unitTr: string;
} | null {
  if (marketKey.includes('shots_on_target')) {
    return { field: 'shotsOnTarget', statLabel: 'İsabetli Şut / Maç', unitTr: 'isabetli şut' };
  }
  if (marketKey.includes('player_shots')) {
    return { field: 'shots', statLabel: 'Toplam Şut / Maç', unitTr: 'şut' };
  }
  if (marketKey.includes('goal_scorer')) {
    return { field: 'goals', statLabel: 'Gol / Maç', unitTr: 'gol' };
  }
  if (marketKey.includes('assist')) {
    return { field: 'assists', statLabel: 'Asist / Maç', unitTr: 'asist' };
  }
  if (marketKey.includes('card')) {
    return { field: 'cards', statLabel: 'Kart / Maç', unitTr: 'kart' };
  }
  return null;
}

/**
 * Canli bultenden gelen profili kayitli olmayan bir oyuncu icin Avrupa adil olasiligindan
 * deterministik son 5 mac tahmini olusturur (isEstimated: true olarak isaretlenir).
 */
function buildEstimatedLast5(fairProb: number, threshold: number, seedKey: string): number[] {
  const expectedHits = Math.max(1, Math.min(4, Math.round(fairProb * 5)));
  let hash = 0;
  for (let i = 0; i < seedKey.length; i++) {
    hash = (hash * 31 + seedKey.charCodeAt(i)) % 997;
  }
  const vals = [0, 0, 0, 0, 0];
  for (let i = 0; i < 5; i++) {
    const idx = (i + hash) % 5;
    if (i < expectedHits) {
      vals[idx] = threshold + (i === 0 && fairProb > 0.65 ? 1 : 0);
    } else {
      vals[idx] = Math.max(0, threshold - 1);
    }
  }
  return vals;
}

export function getPlayerFormSummary(params: {
  playerName?: string;
  marketKey: string;
  line?: number;
  fairProbability: number;
}): PlayerFormSummary | undefined {
  if (!params.playerName) return undefined;
  const stat = resolveStatType(params.marketKey);
  if (!stat) return undefined;

  const threshold =
    params.line !== undefined ? overLineToMilestone(params.line) : 1;

  const normKey = normalizePlayerName(params.playerName);
  const profile = PLAYER_PROFILES[normKey];
  const isEstimated = !profile;
  const last5Values = profile
    ? profile[stat.field]
    : buildEstimatedLast5(params.fairProbability, threshold, `${normKey}:${params.marketKey}`);

  const sampleSize = last5Values.length;
  const hitCount = last5Values.filter((v) => v >= threshold).length;
  const average = Math.round((last5Values.reduce((a, b) => a + b, 0) / sampleSize) * 10) / 10;
  const hitRatePct = Math.round((hitCount / sampleSize) * 100);

  const targetPhrase =
    stat.field === 'goals'
      ? `${threshold}+ gol`
      : stat.field === 'assists'
      ? `${threshold}+ asist`
      : stat.field === 'cards'
      ? 'kart'
      : `${threshold}+ ${stat.unitTr}`;

  const summaryText = `Son ${sampleSize} maçta ${hitCount} kez ${targetPhrase} · Ort. ${average.toFixed(1)}`;

  return {
    statLabel: stat.statLabel,
    last5Values,
    threshold,
    average,
    hitCount,
    sampleSize,
    hitRatePct,
    summaryText,
    isEstimated,
  };
}
