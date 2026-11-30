import { Ionicons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { type ThemeColors, useThemeColors } from '@/theme/colors';

interface Props {
  message: string;
  onRetry: () => void;
}

export function ErrorState({ message, onRetry }: Props) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.wrap}>
      <Ionicons name="cloud-offline-outline" size={38} color={colors.coral} />
      <Text style={styles.title}>Veri Alınamadı</Text>
      <Text style={styles.msg}>{message}</Text>
      <Pressable onPress={onRetry} style={styles.btn}>
        <Ionicons name="refresh" size={16} color={colors.onAccent} />
        <Text style={styles.btnText}>Yeniden Dene</Text>
      </Pressable>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    wrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 28,
      paddingVertical: 48,
    },
    title: {
      color: colors.textPrimary,
      fontSize: 17,
      fontWeight: '800',
      marginTop: 12,
    },
    msg: {
      color: colors.textSecondary,
      fontSize: 13,
      textAlign: 'center',
      marginTop: 6,
      lineHeight: 19,
    },
    btn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.emerald,
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: 12,
      marginTop: 18,
    },
    btnText: {
      color: colors.onAccent,
      fontSize: 14,
      fontWeight: '800',
    },
  });
