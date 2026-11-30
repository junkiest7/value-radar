import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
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
import { getCategoryMeta, type ThemeColors, useThemeColors } from '@/theme/colors';
import type { LeagueCode, MarketCategory } from '@/types/shared';
import { formatSignedPct } from '@/utils/format';

const CATEGORIES: (MarketCategory | 'all')[] = [
  'all',
  'player_props',
  'goals',
  'corners_cards',
  'main',
  'handicap',
];

export default function RadarScreen() {
  const router = useRouter();
  const reference = useSettingsStore((s) => s.reference);
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const categoryMeta = useMemo(() => getCategoryMeta(colors), [colors]);

  const [dateScope, setDateScope] = useState<'today' | 'all'>('today');
  const [category, setCategory] = useState<MarketCategory | 'all'>('all');
  const [league, setLeague] = useState<LeagueCode | 'all'>('all');
  const [sort, setSort] = useState<'edge' | 'odds' | 'kickoff'>('edge');
  const [droppingOnly, setDroppingOnly] = useState<boolean>(false);

  const { data, isLoading, isRefetching, error, refetch } = useQuery({
    queryKey: ['radar', dateScope, league, category, reference, sort, droppingOnly],
    queryFn: () =>
      fetchRadar({
        date: dateScope === 'all' ? 'all' : undefined,
        league,
        category,
        minEdge: 0,
        reference,
        sort,
        droppingOnly,
      }),
  });

  const openMatch = (matchId: string) => {
    router.push({ pathname: '/match/[id]', params: { id: matchId } });
  };

  return (
    <View style={styles.container}>
      <SourceBanner status={data?.sourceStatus} />

      {/* Ust KPI Seridi */}
      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>FIRSAT</Text>
          <Text style={styles.kpiValue}>{data?.totalCount ?? '-'}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>EN YÜKSEK</Text>
          <Text style={[styles.kpiValue, { color: colors.gold }]}>
            {data && data.topValuePct > 0 ? formatSignedPct(data.topValuePct) : '-'}
          </Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>ORT. DEĞER</Text>
          <Text style={[styles.kpiValue, { color: colors.emerald }]}>
            {data && data.avgValuePct > 0 ? formatSignedPct(data.avgValuePct) : '-'}
          </Text>
        </View>
      </View>

      {/* Kapsam + Siralama satiri */}
      <View style={styles.controlsRow}>
        <View style={styles.segmentWrap}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setDateScope('today');
            }}
            style={[styles.segmentBtn, dateScope === 'today' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, dateScope === 'today' && styles.segmentTextActive]}>
              Bugün
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setDateScope('all');
            }}
            style={[styles.segmentBtn, dateScope === 'all' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, dateScope === 'all' && styles.segmentTextActive]}>
              Tüm Bülten
            </Text>
          </Pressable>
        </View>

        <View style={styles.sortRow}>
          {(
            [
              { key: 'edge', label: 'Değer' },
              { key: 'odds', label: 'Oran' },
              { key: 'kickoff', label: 'Saat' },
            ] as const
          ).map((s) => (
            <Pressable
              key={s.key}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setSort(s.key);
              }}
              style={[styles.sortChip, sort === s.key && styles.sortChipActive]}
            >
              <Text style={[styles.sortText, sort === s.key && styles.sortTextActive]}>
                {s.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Kategori Filtreleri + Sert Dusenler */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.stripScroll}
        contentContainerStyle={styles.stripContent}
      >
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setDroppingOnly((prev) => !prev);
          }}
          style={[
            styles.chip,
            droppingOnly && { backgroundColor: colors.coral, borderColor: colors.coral },
          ]}
        >
          <Text
            style={[
              styles.chipText,
              droppingOnly && { color: '#FFFFFF', fontWeight: '800' },
            ]}
          >
            📉 Sert Düşenler
          </Text>
        </Pressable>

        {CATEGORIES.map((cat) => {
          const active = category === cat;
          const meta = categoryMeta[cat];
          return (
            <Pressable
              key={cat}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setCategory(cat);
              }}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Lig Filtresi */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.stripScroll}
        contentContainerStyle={styles.stripContent}
      >
        <Pressable
          onPress={() => setLeague('all')}
          style={[styles.leagueChip, league === 'all' && styles.leagueChipActive]}
        >
          <Text style={[styles.leagueChipText, league === 'all' && styles.leagueChipTextActive]}>
            Tüm Ligler
          </Text>
        </Pressable>
        {(data?.sourceStatus.leagues ?? []).map((lg) => (
          <Pressable
            key={lg.code}
            onPress={() => setLeague(lg.code)}
            style={[styles.leagueChip, league === lg.code && styles.leagueChipActive]}
          >
            <Text style={[styles.leagueChipText, league === lg.code && styles.leagueChipTextActive]}>
              {lg.flag} {lg.shortName}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Liste */}
      {isLoading && !data ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.emerald} />
          <Text style={styles.loadingText}>Değerli oranlar hesaplanıyor...</Text>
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
              <Text style={styles.emptyTitle}>Bu filtrede fırsat bulunamadı</Text>
              <Text style={styles.emptySub}>
                Farklı bir kategori/lig seçebilir veya &quot;Tüm Bülten&quot; kapsamını açabilirsiniz.
              </Text>
            </View>
          ) : (
            data?.opportunities.map((opp) => (
              <ValueOpportunityCard
                key={opp.id}
                item={opp}
                showMatchHeader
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
    kpiRow: {
      flexDirection: 'row',
      paddingHorizontal: 12,
      paddingTop: 10,
      gap: 8,
    },
    kpiCard: {
      flex: 1,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingVertical: 9,
      alignItems: 'center',
    },
    kpiLabel: {
      color: colors.textMuted,
      fontSize: 9,
      fontWeight: '800',
      letterSpacing: 0.6,
    },
    kpiValue: {
      color: colors.textPrimary,
      fontSize: 18,
      fontWeight: '900',
      marginTop: 2,
      fontVariant: ['tabular-nums'],
    },
    controlsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 12,
      paddingTop: 10,
      gap: 8,
    },
    segmentWrap: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 2,
    },
    segmentBtn: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
    },
    segmentBtnActive: {
      backgroundColor: colors.emerald,
    },
    segmentText: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '700',
    },
    segmentTextActive: {
      color: colors.onAccent,
      fontWeight: '800',
    },
    sortRow: {
      flexDirection: 'row',
      gap: 4,
    },
    sortChip: {
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderRadius: 8,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    sortChipActive: {
      borderColor: colors.cyan,
      backgroundColor: colors.cyanDim,
    },
    sortText: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '700',
    },
    sortTextActive: {
      color: colors.cyan,
    },
    stripScroll: {
      flexGrow: 0,
      marginTop: 8,
    },
    stripContent: {
      paddingHorizontal: 12,
      gap: 6,
      alignItems: 'center',
    },
    chip: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    chipActive: {
      backgroundColor: colors.emerald,
      borderColor: colors.emerald,
    },
    chipText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    chipTextActive: {
      color: colors.onAccent,
      fontWeight: '800',
    },
    leagueChip: {
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 8,
      paddingHorizontal: 9,
      paddingVertical: 5,
    },
    leagueChipActive: {
      borderColor: colors.gold,
      backgroundColor: colors.goldDim,
    },
    leagueChipText: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '700',
    },
    leagueChipTextActive: {
      color: colors.gold,
      fontWeight: '800',
    },
    list: {
      flex: 1,
      marginTop: 10,
    },
    listContent: {
      paddingHorizontal: 12,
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
