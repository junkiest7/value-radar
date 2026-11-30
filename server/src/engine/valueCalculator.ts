import type { BookmakerOdd, ReferenceMode, ValueTier } from '../types/shared.js';

export interface ValueMetrics {
  europeAvgOdds: number;
  europeMinOdds: number;
  europeMaxOdds: number;
  sharpOdds: number | null;
  fairOdds: number;
  fairProbability: number;
  edgeVsEuropeAvgPct: number;
  evPct: number;
  edgeVsSharpPct: number | null;
  activeValuePct: number;
  oddsDiff: number;
  kellyQuarterPct: number;
  tier: ValueTier;
  isValue: boolean;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

/**
 * İki taraflı market (odds + oppositeOdds) mevcutsa çarpımsal de-vig (marj arındırma)
 * ile gerçek olasılığı hesaplar. Karşı taraf oranı yoksa muhafazakar varsayılan
 * piyasa marjı (%5 sharp / %7 soft) düşerek adil olasılık tahmin eder.
 */
export function computeFairProbability(
  bookmakers: BookmakerOdd[],
  assumedMarginWhenOneSided = 0.06
): number {
  const sharpWithOpposite = bookmakers.filter(
    (b) => b.isSharp && b.odds > 1.01 && b.oppositeOdds && b.oppositeOdds > 1.01
  );
  const anyWithOpposite = bookmakers.filter(
    (b) => b.odds > 1.01 && b.oppositeOdds && b.oppositeOdds > 1.01
  );

  const pairPool = sharpWithOpposite.length > 0 ? sharpWithOpposite : anyWithOpposite;

  if (pairPool.length > 0) {
    const probs = pairPool.map((b) => {
      const p1 = 1 / b.odds;
      const p2 = 1 / (b.oppositeOdds as number);
      return p1 / (p1 + p2);
    });
    const avgProb = probs.reduce((acc, v) => acc + v, 0) / probs.length;
    return Math.min(0.98, Math.max(0.02, avgProb));
  }

  // Tek taraflı market (ör. 2+ İsabetli Şut - sadece Over oranı sunulmuş)
  const sharpOnly = bookmakers.filter((b) => b.isSharp && b.odds > 1.01);
  const pool = sharpOnly.length > 0 ? sharpOnly : bookmakers.filter((b) => b.odds > 1.01);
  const avgOdds = pool.reduce((acc, b) => acc + b.odds, 0) / Math.max(1, pool.length);
  const margin = sharpOnly.length > 0 ? 0.04 : assumedMarginWhenOneSided;
  const implied = 1 / avgOdds;
  const fairProb = implied / (1 + margin);
  return Math.min(0.98, Math.max(0.02, fairProb));
}

export function classifyValueTier(valuePct: number): ValueTier {
  if (valuePct >= 20) return 'EXTREME';
  if (valuePct >= 12) return 'HIGH';
  if (valuePct >= 5) return 'GOOD';
  if (valuePct >= 2) return 'MARGINAL';
  return 'NONE';
}

/**
 * Çeyrek Kelly (0.25x Kelly Criterion):
 * f* = ((b * p) - q) / b, burada b = iddaaOdds - 1, q = 1 - p
 * Risk kontrolü için 0.25 ile çarpılır ve %0 - %5 aralığında sınırlandırılır.
 */
export function computeQuarterKellyPct(iddaaOdds: number, fairProb: number): number {
  const b = iddaaOdds - 1;
  if (b <= 0) return 0;
  const q = 1 - fairProb;
  const fullKelly = (b * fairProb - q) / b;
  if (fullKelly <= 0) return 0;
  return round2(Math.min(5, fullKelly * 0.25 * 100));
}

export function calculateValueMetrics(params: {
  iddaaOdds: number;
  bookmakers: BookmakerOdd[];
  reference: ReferenceMode;
  minEdgePct: number;
}): ValueMetrics {
  const validBooks = params.bookmakers.filter((b) => b.odds > 1.01);
  if (validBooks.length === 0 || params.iddaaOdds <= 1.01) {
    return {
      europeAvgOdds: 0,
      europeMinOdds: 0,
      europeMaxOdds: 0,
      sharpOdds: null,
      fairOdds: 0,
      fairProbability: 0,
      edgeVsEuropeAvgPct: -100,
      evPct: -100,
      edgeVsSharpPct: null,
      activeValuePct: -100,
      oddsDiff: 0,
      kellyQuarterPct: 0,
      tier: 'NONE',
      isValue: false,
    };
  }

  const oddsList = validBooks.map((b) => b.odds);
  const europeAvgOdds = round2(oddsList.reduce((a, b) => a + b, 0) / oddsList.length);
  const europeMinOdds = round2(Math.min(...oddsList));
  const europeMaxOdds = round2(Math.max(...oddsList));

  const sharpBooks = validBooks.filter((b) => b.isSharp);
  const sharpOdds =
    sharpBooks.length > 0
      ? round2(sharpBooks.reduce((a, b) => a + b.odds, 0) / sharpBooks.length)
      : null;

  const fairProbability = round4(computeFairProbability(validBooks));
  const fairOdds = round2(1 / fairProbability);

  const edgeVsEuropeAvgPct = round2(((params.iddaaOdds / europeAvgOdds) - 1) * 100);
  const evPct = round2(((params.iddaaOdds * fairProbability) - 1) * 100);
  const edgeVsSharpPct =
    sharpOdds !== null ? round2(((params.iddaaOdds / sharpOdds) - 1) * 100) : null;
  const edgeVsEuropeMinPct = round2(((params.iddaaOdds / europeMinOdds) - 1) * 100);

  let activeValuePct: number;
  let refOdds: number;
  if (params.reference === 'sharp') {
    activeValuePct = edgeVsSharpPct ?? evPct;
    refOdds = sharpOdds ?? fairOdds;
  } else if (params.reference === 'europeMin') {
    activeValuePct = edgeVsEuropeMinPct;
    refOdds = europeMinOdds;
  } else {
    // Varsayilan: Avrupa ortalamasina gore deger farki
    activeValuePct = edgeVsEuropeAvgPct;
    refOdds = europeAvgOdds;
  }

  const oddsDiff = round2(params.iddaaOdds - refOdds);
  const kellyQuarterPct = computeQuarterKellyPct(params.iddaaOdds, fairProbability);
  const tier = classifyValueTier(activeValuePct);
  const meetsThreshold =
    params.minEdgePct > 0 ? activeValuePct >= params.minEdgePct : activeValuePct > 0;
  const isValue = meetsThreshold && params.iddaaOdds > refOdds;

  return {
    europeAvgOdds,
    europeMinOdds,
    europeMaxOdds,
    sharpOdds,
    fairOdds,
    fairProbability,
    edgeVsEuropeAvgPct,
    evPct,
    edgeVsSharpPct,
    activeValuePct,
    oddsDiff,
    kellyQuarterPct,
    tier,
    isValue,
  };
}
