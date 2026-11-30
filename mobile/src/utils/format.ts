import { COLORS } from '@/theme/colors';
import type { ReferenceMode, ValueTier } from '@/types/shared';

export function formatOdds(odds: number | null | undefined): string {
  if (!odds || !Number.isFinite(odds)) return '-';
  return odds.toFixed(2);
}

export function formatSignedPct(pct: number | null | undefined): string {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return '-';
  const sign = pct > 0 ? '+' : '';
  return `${sign}%${pct.toFixed(1)}`;
}

export function formatKickoffTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      timeZone: 'Europe/Istanbul',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '--:--';
  }
}

export function formatRelativeSync(iso: string): string {
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      timeZone: 'Europe/Istanbul',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '-';
  }
}

export function getTierVisual(tier: ValueTier): {
  label: string;
  bg: string;
  border: string;
  text: string;
  icon: string;
} {
  switch (tier) {
    case 'EXTREME':
      return {
        label: 'SÜPER DEĞER',
        bg: COLORS.goldDim,
        border: COLORS.goldBorder,
        text: COLORS.gold,
        icon: '🔥',
      };
    case 'HIGH':
      return {
        label: 'YÜKSEK DEĞER',
        bg: COLORS.emeraldDim,
        border: COLORS.emeraldBorder,
        text: COLORS.emerald,
        icon: '💎',
      };
    case 'GOOD':
      return {
        label: 'DEĞERLİ',
        bg: COLORS.cyanDim,
        border: 'rgba(56, 189, 248, 0.35)',
        text: COLORS.cyan,
        icon: '⚡',
      };
    case 'MARGINAL':
      return {
        label: 'SINIRDA',
        bg: 'rgba(148, 163, 184, 0.12)',
        border: 'rgba(148, 163, 184, 0.25)',
        text: COLORS.textSecondary,
        icon: '•',
      };
    default:
      return {
        label: 'DEĞER YOK',
        bg: COLORS.coralDim,
        border: 'rgba(255, 90, 95, 0.28)',
        text: COLORS.coral,
        icon: '−',
      };
  }
}

export function getReferenceLabel(mode: ReferenceMode): string {
  switch (mode) {
    case 'europeAvg':
      return 'Avrupa Ort.';
    case 'sharp':
      return 'Sharp (Pinnacle)';
    case 'europeMin':
      return 'Avrupa En Düşük';
  }
}
