import { useSettingsStore } from '@/store/settingsStore';

export interface ThemeColors {
  isDark: boolean;
  bg: string;
  surface: string;
  surfaceElevated: string;
  surfaceSubtle: string;
  border: string;
  borderActive: string;

  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  onAccent: string;

  emerald: string;
  emeraldDim: string;
  emeraldBorder: string;

  gold: string;
  goldDim: string;
  goldBorder: string;

  cyan: string;
  cyanDim: string;

  coral: string;
  coralDim: string;

  purple: string;
  purpleDim: string;
}

export const DARK_COLORS: ThemeColors = {
  isDark: true,
  bg: '#070B14',
  surface: '#101726',
  surfaceElevated: '#162033',
  surfaceSubtle: '#0C1220',
  border: '#1F2B42',
  borderActive: '#00E58A',

  textPrimary: '#F3F6FC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  onAccent: '#070B14',

  emerald: '#00E58A',
  emeraldDim: 'rgba(0, 229, 138, 0.14)',
  emeraldBorder: 'rgba(0, 229, 138, 0.38)',

  gold: '#FFB020',
  goldDim: 'rgba(255, 176, 32, 0.15)',
  goldBorder: 'rgba(255, 176, 32, 0.42)',

  cyan: '#38BDF8',
  cyanDim: 'rgba(56, 189, 248, 0.14)',

  coral: '#FF5A5F',
  coralDim: 'rgba(255, 90, 95, 0.15)',

  purple: '#A78BFA',
  purpleDim: 'rgba(167, 139, 250, 0.15)',
};

export const LIGHT_COLORS: ThemeColors = {
  isDark: false,
  bg: '#F3F6FB',
  surface: '#FFFFFF',
  surfaceElevated: '#EEF3FA',
  surfaceSubtle: '#F8FAFC',
  border: '#DCE4F0',
  borderActive: '#059669',

  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  onAccent: '#FFFFFF',

  emerald: '#059669',
  emeraldDim: 'rgba(5, 150, 105, 0.12)',
  emeraldBorder: 'rgba(5, 150, 105, 0.38)',

  gold: '#D97706',
  goldDim: 'rgba(217, 119, 6, 0.13)',
  goldBorder: 'rgba(217, 119, 6, 0.40)',

  cyan: '#0284C7',
  cyanDim: 'rgba(2, 132, 199, 0.12)',

  coral: '#E11D48',
  coralDim: 'rgba(225, 29, 72, 0.12)',

  purple: '#7C3AED',
  purpleDim: 'rgba(124, 58, 237, 0.12)',
};

export const COLORS = DARK_COLORS;

export function useThemeColors(): ThemeColors {
  const mode = useSettingsStore((s) => s.themeMode);
  return mode === 'light' ? LIGHT_COLORS : DARK_COLORS;
}

export function getCategoryMeta(colors: ThemeColors) {
  return {
    all: { label: 'Tümü', short: 'Tümü', color: colors.emerald },
    player_props: { label: 'Oyuncu Özel', short: 'Oyuncu', color: colors.gold },
    main: { label: 'Maç Sonucu', short: 'MS 1X2', color: colors.cyan },
    goals: { label: 'Gol & KG', short: 'Gol/KG', color: colors.emerald },
    corners_cards: { label: 'Korner & Kart', short: 'Krn/Krt', color: colors.purple },
    handicap: { label: 'Handikap', short: 'Handikap', color: colors.textSecondary },
  } as const;
}
