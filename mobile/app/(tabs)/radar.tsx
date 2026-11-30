import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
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
import { CATEGORY_META, COLORS } from '@/theme/colors';
import type { LeagueCode, MarketCategory } from '@/types/shared';
import { formatSignedPct } from '@/utils/format';

const EDGE_THRESHOLDS = [3, 5, 10, 15, 20];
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
  const defaultMinEdge = useSettingsStore((s) => s.minEdgePct);
  const reference = useSettingsStore((s) => s.reference);
  const apiUrl = useSettingsStore((s) => s.customApiUrl);

  const [dateScope, setDateScope] = useState<'today' | 'all'>('today');
  const [category, setCategory] = useState<MarketCategory | 'all'>('all');
  const [league, setLeague] = useState<LeagueCode | 'all'>('all');
  const [minEdge, setMinEdge] = useState<number>(defaultMinEdge);
  const [sort, setSort] = useState<'edge' | 'odds' | 'kickoff'>('edge');

  useEffect(() => {
    setMinEdge(defaultMinEdge);
  }, [defaultMinEdge]);

  const { data, isLoading, isRefetching, error, refetch } = useQuery({
    queryKey: ['radar', dateScope, league, category, minEdge, reference, sort, apiUrl],
    queryFn: () =>
      fetchRadar({
        date: dateScope === 'all' ? 'all' : undefined,
        league,
        category,
        minEdge,
        reference,
        sort,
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
          <Text style={[styles.kpiValue, { color: COLORS.gold }]}>
            {data && data.topValuePct > 0 ? formatSignedPct(data.topValuePct) : '-'}
          </Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>ORT. DEĞER</Text>
          <Text style={[styles.kpiValue, { color: COLORS.emerald }]}>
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
              { key: 'edge', label: 'Değer %' },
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

      {/* Kategori Filtreleri */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.stripScroll}
        contentContainerStyle={styles.stripContent}
      >
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          const meta = CATEGORY_META[cat];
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

      {/* Minimum Edge Esik + Lig Filtresi */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.stripScroll}
        contentContainerStyle={styles.stripContent}
      >
        {EDGE_THRESHOLDS.map((th) => {
          const active = minEdge === th;
          return (
            <Pressable
              key={th}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setMinEdge(th);
              }}
              style={[styles.edgeChip, active && styles.edgeChipActive]}
            >
              <Text style={[styles.edgeChipText, active && styles.edgeChipTextActive]}>
                ≥%{th}
              </Text>
            </Pressable>
          );
        })}

        <View style={styles.dividerV} />

        <Pressable
          onPress={() => setLeague('all')}
          style={[styles.edgeChip, league === 'all' && styles.edgeChipActive]}
        >
          <Text style={[styles.edgeChipText, league === 'all' && styles.edgeChipTextActive]}>
            Tüm Ligler
          </Text>
        </Pressable>
        {(data?.sourceStatus.leagues ?? []).map((lg) => (
          <Pressable
            key={lg.code}
            onPress={() => setLeague(lg.code)}
            style={[styles.edgeChip, league === lg.code && styles.edgeChipActive]}
          >
            <Text style={[styles.edgeChipText, league === lg.code && styles.edgeChipTextActive]}>
              {lg.flag} {lg.shortName}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Liste */}
      {isLoading && !data ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.emerald} />
          <Text style={styles.loadingText}>Değerli oranlar hesaplanıyor...</Text>
        </View>
      ) : error && !data ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Radar verisi alınamadı'}
          onRetry={() => refetch()}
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
              tintColor={COLORS.emerald}
            />
          }
        >
          {data?.opportunities.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Ionicons name="radio-outline" size={36} color={COLORS.textMuted} />
              <Text style={styles.emptyTitle}>Seçili eşikte fırsat bulunamadı</Text>
              <Text style={styles.emptySub}>
                Minimum değer eşiğini düşürebilir veya &quot;Tüm Bülten&quot; kapsamını açabilirsiniz.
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  kpiRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingTop: 10,
    gap: 8,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 9,
    alignItems: 'center',
  },
  kpiLabel: {
    color: COLORS.textMuted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  kpiValue: {
    color: COLORS.textPrimary,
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
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 2,
  },
  segmentBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  segmentBtnActive: {
    backgroundColor: COLORS.emerald,
  },
  segmentText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  segmentTextActive: {
    color: COLORS.bg,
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
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sortChipActive: {
    borderColor: COLORS.cyan,
    backgroundColor: COLORS.cyanDim,
  },
  sortText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  sortTextActive: {
    color: COLORS.cyan,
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
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipActive: {
    backgroundColor: COLORS.emerald,
    borderColor: COLORS.emerald,
  },
  chipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  chipTextActive: {
    color: COLORS.bg,
    fontWeight: '800',
  },
  edgeChip: {
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  edgeChipActive: {
    borderColor: COLORS.gold,
    backgroundColor: COLORS.goldDim,
  },
  edgeChipText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  edgeChipTextActive: {
    color: COLORS.gold,
    fontWeight: '800',
  },
  dividerV: {
    width: 1,
    height: 18,
    backgroundColor: COLORS.border,
    marginHorizontal: 2,
  },
  list: {
    flex: 1,
    marginTop: 10,
  },
  listContent: {
    paddingHorizontal: 12,
    paddingBottom: 28,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 54,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '800',
    marginTop: 10,
  },
  emptySub: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 19,
  },
});
