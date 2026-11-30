export const COLORS = {
  bg: '#070B14',
  surface: '#101726',
  surfaceElevated: '#162033',
  surfaceSubtle: '#0C1220',
  border: '#1F2B42',
  borderActive: '#00E58A',

  textPrimary: '#F3F6FC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',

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
} as const;

export const CATEGORY_META = {
  all: { label: 'Tümü', short: 'Tümü', color: COLORS.emerald },
  player_props: { label: 'Oyuncu Özel', short: 'Oyuncu', color: COLORS.gold },
  main: { label: 'Maç Sonucu', short: 'MS 1X2', color: COLORS.cyan },
  goals: { label: 'Gol & KG', short: 'Gol/KG', color: COLORS.emerald },
  corners_cards: { label: 'Korner & Kart', short: 'Krn/Krt', color: COLORS.purple },
  handicap: { label: 'Handikap', short: 'Handikap', color: COLORS.textSecondary },
} as const;
