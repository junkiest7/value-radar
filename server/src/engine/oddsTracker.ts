import type { OddsMovement } from '../types/shared.js';

interface SnapshotEntry {
  openingEuropeAvgOdds: number;
  openingIddaaOdds: number;
  trackedSince: string;
  lastSeenMs: number;
}

const MAX_AGE_MS = 48 * 60 * 60 * 1000;
const snapshots = new Map<string, SnapshotEntry>();

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Her (matchId::canonicalKey) icin acilis/ilk gorulen Avrupa ortalamasini ve Iddaa oranini
 * takip eder. Avrupa oraninda sert dusus (<= -8%) varken Iddaa yuksek kalmissa
 * `isSharpDrop: true` olarak isaretler.
 */
export function trackOddsMovement(params: {
  id: string;
  currentEuropeAvgOdds: number;
  currentIddaaOdds: number;
  seedOpeningEuropeAvg?: number;
  seedOpeningIddaa?: number;
}): OddsMovement | undefined {
  if (params.currentEuropeAvgOdds <= 1.01 || params.currentIddaaOdds <= 1.01) {
    return undefined;
  }

  const nowMs = Date.now();
  let entry = snapshots.get(params.id);

  if (!entry) {
    const openingEuropeAvgOdds =
      params.seedOpeningEuropeAvg && params.seedOpeningEuropeAvg > 1.01
        ? round2(params.seedOpeningEuropeAvg)
        : round2(params.currentEuropeAvgOdds);
    const openingIddaaOdds =
      params.seedOpeningIddaa && params.seedOpeningIddaa > 1.01
        ? round2(params.seedOpeningIddaa)
        : round2(params.currentIddaaOdds);

    // Seed acilisi varsa ~2 saat oncesinden beri takip ediliyormus gibi goster
    const sinceMs = params.seedOpeningEuropeAvg ? nowMs - 2 * 60 * 60 * 1000 : nowMs;
    entry = {
      openingEuropeAvgOdds,
      openingIddaaOdds,
      trackedSince: new Date(sinceMs).toISOString(),
      lastSeenMs: nowMs,
    };
    snapshots.set(params.id, entry);
  } else {
    entry.lastSeenMs = nowMs;
  }

  // Bellek temizligi (48 saatten eski kayitlari sil)
  if (snapshots.size > 4000) {
    for (const [k, v] of snapshots.entries()) {
      if (nowMs - v.lastSeenMs > MAX_AGE_MS) {
        snapshots.delete(k);
      }
    }
  }

  const europeChangePct = round1(
    ((params.currentEuropeAvgOdds - entry.openingEuropeAvgOdds) / entry.openingEuropeAvgOdds) * 100
  );
  const iddaaChangePct = round1(
    ((params.currentIddaaOdds - entry.openingIddaaOdds) / entry.openingIddaaOdds) * 100
  );

  // Avrupa'da %8+ sert dusus varken Iddaa Avrupa'nin ustunde kalmissa sert dusus firsati
  const isSharpDrop =
    europeChangePct <= -8 && params.currentIddaaOdds > params.currentEuropeAvgOdds;

  return {
    openingEuropeAvgOdds: entry.openingEuropeAvgOdds,
    currentEuropeAvgOdds: round2(params.currentEuropeAvgOdds),
    europeChangePct,
    openingIddaaOdds: entry.openingIddaaOdds,
    currentIddaaOdds: round2(params.currentIddaaOdds),
    iddaaChangePct,
    isSharpDrop,
    trackedSince: entry.trackedSince,
  };
}

export function resetOddsTrackerForTests(): void {
  snapshots.clear();
}
