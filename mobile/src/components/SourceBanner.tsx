import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { type ThemeColors, useThemeColors } from '@/theme/colors';
import type { DataSourceStatus } from '@/types/shared';

interface Props {
  status?: DataSourceStatus;
}

export function SourceBanner({ status }: Props) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  if (!status) return null;

  const isLive = status.mode === 'live';
  const isHybrid = status.mode === 'hybrid';
  const dotColor = isLive ? colors.emerald : isHybrid ? colors.cyan : colors.gold;
  const isUnlimited = status.europe.provider === 'kambi-pinnacle';
  const label = isLive
    ? isUnlimited
      ? 'Canlı İddaa + Avrupa (Sınırsız)'
      : 'Canlı İddaa + Avrupa'
    : isHybrid
    ? status.iddaa.status === 'live'
      ? 'İddaa Canlı · Avrupa Demo'
      : 'Avrupa Canlı · İddaa Sim.'
    : 'Demo Modu · Canlı API Hazır';

  return (
    <View style={styles.banner}>
      <View style={[styles.dot, { backgroundColor: dotColor }]} />
      <Text style={styles.text} numberOfLines={1}>
        {label}
      </Text>
      {isUnlimited ? (
        <Text style={styles.quota}>∞ Sınırsız</Text>
      ) : status.europe.requestsRemaining !== null &&
        status.europe.requestsRemaining !== undefined ? (
        <Text style={styles.quota}>Kalan: {status.europe.requestsRemaining}</Text>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surfaceSubtle,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      paddingHorizontal: 14,
      paddingVertical: 6,
      gap: 7,
    },
    dot: {
      width: 7,
      height: 7,
      borderRadius: 4,
    },
    text: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '600',
      flex: 1,
    },
    quota: {
      color: colors.emerald,
      fontSize: 11,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
  });
