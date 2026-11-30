import { DARK_COLORS, type ThemeColors } from '@/theme/colors';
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

export function getTierVisual(
  tier: ValueTier,
  colors: ThemeColors = DARK_COLORS
): {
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
        bg: colors.goldDim,
        border: colors.goldBorder,
        text: colors.gold,
        icon: '🔥',
      };
    case 'HIGH':
      return {
        label: 'YÜKSEK DEĞER',
        bg: colors.emeraldDim,
        border: colors.emeraldBorder,
        text: colors.emerald,
        icon: '💎',
      };
    case 'GOOD':
      return {
        label: 'DEĞERLİ',
        bg: colors.cyanDim,
        border: `${colors.cyan}55`,
        text: colors.cyan,
        icon: '⚡',
      };
    case 'MARGINAL':
      return {
        label: 'DEĞERLİ',
        bg: colors.emeraldDim,
        border: colors.emeraldBorder,
        text: colors.emerald,
        icon: '✓',
      };
    default:
      return {
        label: 'DEĞER YOK',
        bg: colors.coralDim,
        border: `${colors.coral}45`,
        text: colors.coral,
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
