import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fetchSystemStatus } from '@/api/client';
import { type ThemeMode, useSettingsStore } from '@/store/settingsStore';
import { type ThemeColors, useThemeColors } from '@/theme/colors';
import type { ReferenceMode } from '@/types/shared';
import { formatRelativeSync } from '@/utils/format';

const REFERENCE_OPTIONS: { key: ReferenceMode; title: string; desc: string }[] = [
  {
    key: 'europeAvg',
    title: 'Avrupa Ortalaması',
    desc: 'Tüm Avrupa bürolarının ortalama oranıyla karşılaştırır (örn. 1.40 vs 2.00).',
  },
  {
    key: 'sharp',
    title: 'Sharp Piyasa (Pinnacle / Betfair)',
    desc: 'En düşük marjlı keskin büroları veya adil (no-vig) oranı baz alır.',
  },
  {
    key: 'europeMin',
    title: 'Avrupa En Düşük Oran',
    desc: 'En sert oran düşüşü yapan büroya göre en agresif fırsatları yakalar.',
  },
];

const THEME_OPTIONS: { key: ThemeMode; label: string; icon: 'moon' | 'sunny' }[] = [
  { key: 'dark', label: 'Karanlık Tema', icon: 'moon' },
  { key: 'light', label: 'Aydınlık Tema', icon: 'sunny' },
];

export default function SettingsScreen() {
  const { reference, themeMode, setReference, setThemeMode } = useSettingsStore();
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const { data: status, refetch, isFetching } = useQuery({
    queryKey: ['status'],
    queryFn: fetchSystemStatus,
  });

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Tema Secici */}
      <Text style={[styles.sectionTitle, { marginTop: 4 }]}>GÖRÜNÜM</Text>
      <View style={styles.themeRow}>
        {THEME_OPTIONS.map((opt) => {
          const active = themeMode === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setThemeMode(opt.key);
              }}
              style={[styles.themeCard, active && styles.themeCardActive]}
            >
              <Ionicons
                name={opt.icon}
                size={20}
                color={active ? colors.emerald : colors.textMuted}
              />
              <Text style={[styles.themeLabel, active && styles.themeLabelActive]}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Referans Piyasa */}
      <Text style={styles.sectionTitle}>KARŞILAŞTIRMA REFERANSI</Text>
      <View style={styles.card}>
        {REFERENCE_OPTIONS.map((opt, idx) => {
          const active = reference === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setReference(opt.key);
              }}
              style={[
                styles.optionRow,
                idx < REFERENCE_OPTIONS.length - 1 && styles.optionBorder,
              ]}
            >
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={[styles.optionTitle, active && { color: colors.emerald }]}>
                  {opt.title}
                </Text>
                <Text style={styles.optionDesc}>{opt.desc}</Text>
              </View>
              <Ionicons
                name={active ? 'checkmark-circle' : 'ellipse-outline'}
                size={22}
                color={active ? colors.emerald : colors.textMuted}
              />
            </Pressable>
          );
        })}
      </View>

      {/* Veri Kaynaklari Durumu */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionTitle, { marginTop: 0, marginBottom: 0 }]}>
          VERİ KAYNAKLARI DURUMU
        </Text>
        <Pressable
          onPress={() => {
            void refetch();
          }}
          style={styles.refreshLink}
        >
          <Ionicons name="refresh" size={14} color={colors.emerald} />
          <Text style={styles.refreshText}>{isFetching ? 'Kontrol...' : 'Yenile'}</Text>
        </Pressable>
      </View>
      <View style={styles.card}>
        <View style={[styles.statusRow, styles.optionBorder]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.optionTitle}>Türkiye (İddaa)</Text>
            <Text style={styles.optionDesc}>
              {status?.iddaa.label ?? 'Bağlanıyor...'}
              {status?.iddaa.note ? `\n${status.iddaa.note}` : ''}
            </Text>
          </View>
          <View
            style={[
              styles.statusPill,
              status?.iddaa.status === 'live' ? styles.statusLive : styles.statusDemo,
            ]}
          >
            <Text
              style={[
                styles.statusPillText,
                {
                  color:
                    status?.iddaa.status === 'live' ? colors.emerald : colors.gold,
                },
              ]}
            >
              {status?.iddaa.status === 'live' ? 'CANLI' : 'SİM'}
            </Text>
          </View>
        </View>

        <View style={styles.statusRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.optionTitle}>Avrupa Oranları</Text>
            <Text style={styles.optionDesc}>
              {status?.europe.label ?? 'Bağlanıyor...'}
              {status?.europe.requestsRemaining !== null &&
              status?.europe.requestsRemaining !== undefined
                ? `\nKalan aylık kredi: ${status.europe.requestsRemaining}`
                : ''}
              {status?.europe.note ? `\n${status.europe.note}` : ''}
            </Text>
            {status?.europe.lastSyncAt && (
              <Text style={styles.syncTime}>
                Son senkron: {formatRelativeSync(status.europe.lastSyncAt)}
              </Text>
            )}
          </View>
          <View
            style={[
              styles.statusPill,
              status?.europe.status === 'live' ? styles.statusLive : styles.statusDemo,
            ]}
          >
            <Text
              style={[
                styles.statusPillText,
                {
                  color:
                    status?.europe.status === 'live' ? colors.emerald : colors.gold,
                },
              ]}
            >
              {status?.europe.status === 'live' ? 'CANLI' : 'DEMO'}
            </Text>
          </View>
        </View>
      </View>

      {/* Sorumlu Kullanim Notu */}
      <View style={styles.disclaimer}>
        <Ionicons name="shield-outline" size={16} color={colors.textMuted} />
        <Text style={styles.disclaimerText}>
          Sorumlu Kullanım (18+): Value Radar yalnızca İddaa ve Avrupa piyasa oranları arasındaki
          istatistiksel farkları karşılaştırır; kazanç garantisi vermez.
        </Text>
      </View>
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    content: {
      padding: 14,
      paddingBottom: 32,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 20,
      marginBottom: 8,
    },
    sectionTitle: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.8,
      marginTop: 18,
      marginBottom: 8,
    },
    themeRow: {
      flexDirection: 'row',
      gap: 10,
    },
    themeCard: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: 14,
      paddingVertical: 14,
    },
    themeCardActive: {
      backgroundColor: colors.emeraldDim,
      borderColor: colors.emerald,
    },
    themeLabel: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: '800',
    },
    themeLabelActive: {
      color: colors.emerald,
    },
    refreshLink: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    refreshText: {
      color: colors.emerald,
      fontSize: 12,
      fontWeight: '700',
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
    },
    optionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 10,
    },
    statusRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      paddingVertical: 10,
      gap: 10,
    },
    optionBorder: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    optionTitle: {
      color: colors.textPrimary,
      fontSize: 14,
      fontWeight: '800',
    },
    optionDesc: {
      color: colors.textSecondary,
      fontSize: 12,
      marginTop: 3,
      lineHeight: 17,
    },
    syncTime: {
      color: colors.textMuted,
      fontSize: 11,
      marginTop: 4,
    },
    statusPill: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
    },
    statusLive: {
      backgroundColor: colors.emeraldDim,
    },
    statusDemo: {
      backgroundColor: colors.goldDim,
    },
    statusPillText: {
      fontSize: 10,
      fontWeight: '900',
    },
    disclaimer: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
      marginTop: 22,
      paddingHorizontal: 4,
    },
    disclaimerText: {
      color: colors.textMuted,
      fontSize: 11,
      lineHeight: 16,
      flex: 1,
    },
  });
