import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { fetchRadar } from '@/api/client';
import { ErrorState } from '@/components/ErrorState';
import { SourceBanner } from '@/components/SourceBanner';
import { ValueOpportunityCard } from '@/components/ValueOpportunityCard';
import { useSettingsStore } from '@/store/settingsStore';
import { type ThemeColors, useThemeColors } from '@/theme/colors';

export default function RadarScreen() {
  const router = useRouter();
  const reference = useSettingsStore((s) => s.reference);
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const { data, isLoading, isRefetching, error, refetch } = useQuery({
    queryKey: ['radar-global-diff', reference],
    queryFn: () =>
      fetchRadar({
        date: 'all',
        league: 'all',
        category: 'all',
        minEdge: 0,
        reference,
        sort: 'diff',
      }),
  });

  const openMatch = (matchId: string) => {
    router.push({ pathname: '/match/[id]', params: { id: matchId } });
  };

  return (
    <View style={styles.container}>
      <SourceBanner status={data?.sourceStatus} />

      <View style={styles.summaryBar}>
        <Text style={styles.summaryText}>
          {data ? `${data.totalCount} değerli oran` : 'Taranıyor...'} · Tüm Dünya Ligleri
        </Text>
        <Text style={styles.summarySortTag}>Oran Farkı ↓</Text>
      </View>

      {isLoading && !data ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.emerald} />
          <Text style={styles.loadingText}>Tüm dünya ligleri taranıyor...</Text>
        </View>
      ) : error && !data ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Radar verisi alınamadı'}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : (
        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
              tintColor={colors.emerald}
            />
          }
        >
          {data?.opportunities.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Ionicons name="radio-outline" size={36} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>Şu an fark tespit edilen maç yok</Text>
              <Text style={styles.emptySub}>
                Avrupa ile iddaa.com arasında pozitif oran farkı oluştuğunda otomatik burada
                sıralanacaktır.
              </Text>
            </View>
          ) : (
            data?.opportunities.map((opp) => (
              <ValueOpportunityCard
                key={opp.id}
                item={opp}
                showMatchHeader
                highlightMode="diff"
                onPressMatch={openMatch}
              />
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    summaryBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      backgroundColor: colors.surfaceSubtle,
    },
    summaryText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    summarySortTag: {
      color: colors.emerald,
      fontSize: 11,
      fontWeight: '800',
    },
    list: {
      flex: 1,
    },
    listContent: {
      paddingHorizontal: 12,
      paddingTop: 10,
      paddingBottom: 24,
    },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
    },
    loadingText: {
      color: colors.textSecondary,
      fontSize: 13,
    },
    emptyWrap: {
      alignItems: 'center',
      paddingVertical: 54,
      paddingHorizontal: 24,
    },
    emptyTitle: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '800',
      marginTop: 10,
    },
    emptySub: {
      color: colors.textSecondary,
      fontSize: 13,
      textAlign: 'center',
      marginTop: 4,
      lineHeight: 19,
    },
  });
