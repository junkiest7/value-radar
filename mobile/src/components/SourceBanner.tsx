import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '@/theme/colors';
import type { DataSourceStatus } from '@/types/shared';

interface Props {
  status?: DataSourceStatus;
}

export function SourceBanner({ status }: Props) {
  if (!status) return null;

  const isLive = status.mode === 'live';
  const isHybrid = status.mode === 'hybrid';
  const dotColor = isLive ? COLORS.emerald : isHybrid ? COLORS.cyan : COLORS.gold;
  const label = isLive
    ? 'Canlı İddaa + Avrupa'
    : isHybrid
    ? 'Hibrit Canlı Mod'
    : 'Demo Simülasyon Modu · API Anahtarı Hazır';

  return (
    <View style={styles.banner}>
      <View style={[styles.dot, { backgroundColor: dotColor }]} />
      <Text style={styles.text} numberOfLines={1}>
        {label}
      </Text>
      {status.europe.requestsRemaining !== null &&
      status.europe.requestsRemaining !== undefined ? (
        <Text style={styles.quota}>Kalan: {status.europe.requestsRemaining}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceSubtle,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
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
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    flex: 1,
  },
  quota: {
    color: COLORS.emerald,
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
