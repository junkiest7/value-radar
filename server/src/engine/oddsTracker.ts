import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { BookmakerOdd, OddsMovement } from '../types/shared.js';

interface SnapshotEntry {
  openingEuropeAvgOdds: number;
  openingByBookmaker?: Record<string, number>;
  openingIddaaOdds: number;
  trackedSince: string;
  lastSeenMs: number;
}

const MAX_AGE_MS = 48 * 60 * 60 * 1000;
const SNAPSHOT_FILE = join(tmpdir(), 'value-radar-odds-snapshots-v1.json');
const IS_TEST = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);

const snapshots = new Map<string, SnapshotEntry>();
let trackingStartedAt = new Date().toISOString();
let lastPersistMs = 0;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function loadPersistedSnapshots(): void {
  if (IS_TEST) return;
  try {
    if (!existsSync(SNAPSHOT_FILE)) return;
    const raw = readFileSync(SNAPSHOT_FILE, 'utf8');
    const parsed = JSON.parse(raw) as {
      trackingStartedAt?: string;
      entries?: Record<string, SnapshotEntry>;
    };
    const nowMs = Date.now();
    let earliestMs = nowMs;
    for (const [k, v] of Object.entries(parsed.entries ?? {})) {
      if (!v || typeof v.openingEuropeAvgOdds !== 'number') continue;
      if (nowMs - (v.lastSeenMs ?? 0) > MAX_AGE_MS) continue;
      snapshots.set(k, v);
      const tMs = new Date(v.trackedSince).getTime();
      if (Number.isFinite(tMs) && tMs < earliestMs) {
        earliestMs = tMs;
      }
    }
    if (snapshots.size > 0) {
      trackingStartedAt = parsed.trackingStartedAt ?? new Date(earliestMs).toISOString();
    }
  } catch {
    // Bozuk/okunamayan gecici dosya sessizce yoksayilir
  }
}

function persistSnapshotsThrottled(): void {
  if (IS_TEST) return;
  const nowMs = Date.now();
  if (nowMs - lastPersistMs < 60_000) return;
  lastPersistMs = nowMs;
  try {
    const entries: Record<string, SnapshotEntry> = {};
    for (const [k, v] of snapshots.entries()) {
      if (nowMs - v.lastSeenMs <= MAX_AGE_MS) {
        entries[k] = v;
      }
    }
    writeFileSync(
      SNAPSHOT_FILE,
      JSON.stringify({ trackingStartedAt, entries }),
      'utf8'
    );
  } catch {
    // Disk yazma hatasi akisi durdurmaz
  }
}

loadPersistedSnapshots();

/**
 * Her (matchId::canonicalKey) icin acilis/ilk gorulen Avrupa oranlarini ve Iddaa oranini
 * takip eder. Buro sayisi degisse bile sadece ortak burolari karsilastirarak sahte dusus
 * uretmez. Avrupa oraninda sert dusus (<= -8%) varken Iddaa yuksek kalmissa `isSharpDrop: true`.
 */
export function trackOddsMovement(params: {
  id: string;
  currentEuropeAvgOdds: number;
  currentIddaaOdds: number;
  bookmakers?: BookmakerOdd[];
  seedOpeningEuropeAvg?: number;
  seedOpeningIddaa?: number;
}): OddsMovement | undefined {
  if (params.currentEuropeAvgOdds <= 1.01 || params.currentIddaaOdds <= 1.01) {
    return undefined;
  }

  const nowMs = Date.now();
  const validBooks = (params.bookmakers ?? []).filter((b) => b.odds > 1.01);
  let entry = snapshots.get(params.id);
  let dirty = false;

  if (!entry) {
    const openingEuropeAvgOdds =
      params.seedOpeningEuropeAvg && params.seedOpeningEuropeAvg > 1.01
        ? round2(params.seedOpeningEuropeAvg)
        : round2(params.currentEuropeAvgOdds);
    const openingIddaaOdds =
      params.seedOpeningIddaa && params.seedOpeningIddaa > 1.01
        ? round2(params.seedOpeningIddaa)
        : round2(params.currentIddaaOdds);

    const openingByBookmaker: Record<string, number> = {};
    if (!params.seedOpeningEuropeAvg) {
      for (const bm of validBooks) {
        openingByBookmaker[bm.bookmakerKey] = round2(bm.odds);
      }
    }

    // Seed acilisi varsa ~2 saat oncesinden beri takip ediliyormus gibi goster
    const sinceMs = params.seedOpeningEuropeAvg ? nowMs - 2 * 60 * 60 * 1000 : nowMs;
    entry = {
      openingEuropeAvgOdds,
      openingByBookmaker:
        Object.keys(openingByBookmaker).length > 0 ? openingByBookmaker : undefined,
      openingIddaaOdds,
      trackedSince: new Date(sinceMs).toISOString(),
      lastSeenMs: nowMs,
    };
    snapshots.set(params.id, entry);
    dirty = true;
  } else {
    entry.lastSeenMs = nowMs;
    if (!params.seedOpeningEuropeAvg && validBooks.length > 0) {
      if (!entry.openingByBookmaker) {
        entry.openingByBookmaker = {};
      }
      for (const bm of validBooks) {
        if (entry.openingByBookmaker[bm.bookmakerKey] === undefined) {
          entry.openingByBookmaker[bm.bookmakerKey] = round2(bm.odds);
          dirty = true;
        }
      }
    }
  }

  // Bellek temizligi (48 saatten eski kayitlari sil)
  if (snapshots.size > 12000) {
    for (const [k, v] of snapshots.entries()) {
      if (nowMs - v.lastSeenMs > MAX_AGE_MS) {
        snapshots.delete(k);
      }
    }
  }

  if (dirty) {
    persistSnapshotsThrottled();
  }

  // Ayni burolar uzerinden elma-elma acilis vs guncel karsilastirmasi
  let comparableOpening = entry.openingEuropeAvgOdds;
  let comparableCurrent = round2(params.currentEuropeAvgOdds);

  if (!params.seedOpeningEuropeAvg && entry.openingByBookmaker && validBooks.length > 0) {
    const commonPairs = validBooks
      .map((bm) => ({
        open: entry!.openingByBookmaker![bm.bookmakerKey],
        curr: bm.odds,
      }))
      .filter((pair) => typeof pair.open === 'number' && pair.open > 1.01);

    if (commonPairs.length > 0) {
      comparableOpening = round2(
        commonPairs.reduce((sum, p) => sum + p.open, 0) / commonPairs.length
      );
      comparableCurrent = round2(
        commonPairs.reduce((sum, p) => sum + p.curr, 0) / commonPairs.length
      );
    }
  }

  const europeChangePct = round1(
    ((comparableCurrent - comparableOpening) / comparableOpening) * 100
  );
  const iddaaChangePct = round1(
    ((params.currentIddaaOdds - entry.openingIddaaOdds) / entry.openingIddaaOdds) * 100
  );

  // Avrupa'da %8+ sert dusus varken Iddaa Avrupa'nin ustunde kalmissa sert dusus firsati
  const isSharpDrop =
    europeChangePct <= -8 && params.currentIddaaOdds > comparableCurrent;

  return {
    openingEuropeAvgOdds: comparableOpening,
    currentEuropeAvgOdds: comparableCurrent,
    europeChangePct,
    openingIddaaOdds: entry.openingIddaaOdds,
    currentIddaaOdds: round2(params.currentIddaaOdds),
    iddaaChangePct,
    isSharpDrop,
    trackedSince: entry.trackedSince,
  };
}

export function getOddsTrackingMeta(): {
  trackingStartedAt: string;
  trackedCount: number;
} {
  return {
    trackingStartedAt,
    trackedCount: snapshots.size,
  };
}

export function resetOddsTrackerForTests(): void {
  snapshots.clear();
  trackingStartedAt = new Date().toISOString();
}
