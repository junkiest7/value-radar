import { useMemo, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { type ThemeColors, useThemeColors } from '@/theme/colors';

interface Props {
  uri?: string;
  shortCode: string;
  size?: number;
}

export function TeamLogo({ uri, shortCode, size = 48 }: Props) {
  const [failed, setFailed] = useState(false);
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  if (uri && !failed) {
    return (
      <View style={[styles.logoWrap, { width: size, height: size }]}>
        <Image
          source={{ uri }}
          style={{ width: size, height: size }}
          resizeMode="contain"
          onError={() => setFailed(true)}
        />
      </View>
    );
  }

  const fontSize = Math.max(8, Math.round(size * 0.28));
  return (
    <View
      style={[
        styles.fallbackCircle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
      ]}
    >
      <Text style={[styles.fallbackText, { fontSize }]} numberOfLines={1}>
        {shortCode}
      </Text>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    logoWrap: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    fallbackCircle: {
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    fallbackText: {
      color: colors.textPrimary,
      fontWeight: '900',
    },
  });
