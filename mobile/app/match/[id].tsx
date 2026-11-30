import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { fetchMatchDetail } from '@/api/client';
import { ErrorState } from '@/components/ErrorState';
import { ValueOpportunityCard } from '@/components/ValueOpportunityCard';
import { useSettingsStore } from '@/store/settingsStore';
import { CATEGORY_META, COLORS } from '@/theme/colors';
import type { MarketCategory } from '@/types/shared';
import { formatKickoffTime, formatSignedPct, getReferenceLabel } from '@/utils/format';

const CATEGORIES: (MarketCategory | 'all')[] = [
  'all',
  'player_props',
  'goals',
  'corners_cards',
  'main',
  'handicap',
];

const THRESHOLDS = [3, 5, 10, 15, 20];

export default function MatchDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const defaultMinEdge = useSettingsStore((s) => s.minEdgePct);
  const reference = useSettingsStore((s) => s.reference);
  const apiUrl = useSettingsStore((s) => s.customApiUrl);

  const [category, setCategory] = useState<MarketCategory | 'all'>('all');
  const [minEdge, setMinEdge] = useState<number>(defaultMinEdge);
  const [showAll, setShowAll] = useState<boolean>(false);

  useEffect(() => {
    setMinEdge(defaultMinEdge);
  }, [defaultMinEdge]);

  const { data, isLoading, isRefetching, error, refetch } = useQuery({
    queryKey: ['match', id, category, minEdge, reference, showAll, apiUrl],
    queryFn: () =>
      fetchMatchDetail(String(id), {
        minEdge,
        category,
        reference,
        showAll,
      }),
    enabled: Boolean(id),
  });

  const match = data?.match;

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          title: match ? `${match.homeShort} – ${match.awayShort}` : 'Maç Detayı',
        }}
      />

      {isLoading && !data ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.emerald} />
          <Text style={styles.loadingText}>İddaa ve Avrupa oranları karşılaştırılıyor...</Text>
        </View>
      ) : error && !data ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Maç detayları alınamadı'}
          onRetry={() => refetch()}
        />
      ) : match ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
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
          {/* Mac Baslik Karti */}
          <View style={styles.heroCard}>
            <View style={styles.heroLeagueRow}>
              <Text style={styles.heroLeague}>
                {match.leagueFlag} {match.leagueName}
              </Text>
              {match.iddaaMatchCode ? (
                <Text style={styles.heroCode}>İddaa #{match.iddaaMatchCode}</Text>
              ) : null}
            </View>

            <View style={styles.heroTeamsRow}>
              <View style={styles.teamCol}>
                <View style={styles.badgeCircle}>
                  <Text style={styles.badgeLetters}>{match.homeShort}</Text>
                </View>
                <Text style={styles.heroTeamName} numberOfLines={2}>
                  {match.homeTeam}
                </Text>
              </View>

              <View style={styles.scoreCol}>
                {match.score !== undefined ? (
                  <>
                    <Text style={styles.heroScore}>
                      {match.score.home} – {match.score.away}
                    </Text>
                    <Text style={styles.heroStatus}>
                      {match.status === 'LIVE'
                        ? match.minute !== undefined
                          ? `${match.minute}' CANLI`
                          : 'CANLI'
                        : 'MAÇ SONU'}
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.heroTime}>
                      {match.status === 'LIVE' ? 'CANLI' : formatKickoffTime(match.kickoffAt)}
                    </Text>
                    <Text style={styles.heroDate}>{match.dateKey}</Text>
                  </>
                )}
              </View>

              <View style={styles.teamCol}>
                <View style={styles.badgeCircle}>
                  <Text style={styles.badgeLetters}>{match.awayShort}</Text>
                </View>
                <Text style={styles.heroTeamName} numberOfLines={2}>
                  {match.awayTeam}
                </Text>
              </View>
            </View>

            {/* Ozet Istatistikler */}
            <View style={styles.heroStatsBar}>
              <View style={styles.heroStatItem}>
                <Text style={styles.heroStatVal}>{data.valueCount}</Text>
                <Text style={styles.heroStatLbl}>Değerli Oran</Text>
              </View>
              <View style={styles.heroStatDivider} />
              <View style={styles.heroStatItem}>
                <Text style={[styles.heroStatVal, { color: COLORS.gold }]}>
                  {match.topValuePct ? formatSignedPct(match.topValuePct) : '-'}
                </Text>
                <Text style={styles.heroStatLbl}>En Yüksek Fark</Text>
              </View>
              <View style={styles.heroStatDivider} />
              <View style={styles.heroStatItem}>
                <Text style={styles.heroStatVal}>{data.totalComparedCount}</Text>
                <Text style={styles.heroStatLbl}>Taranan Market</Text>
              </View>
            </View>
          </View>

          {/* Sadece Degerli Oranlar Toggle */}
          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleTitle}>
                {showAll ? 'Tüm Eşleşen Oranlar Gösteriliyor' : 'Sadece Değerli Oranlar'}
              </Text>
              <Text style={styles.toggleSub}>
                Referans: {getReferenceLabel(reference)} · Eşik: +%{minEdge}
              </Text>
            </View>
            <Switch
              value={!showAll}
              onValueChange={(onlyVal) => {
                Haptics.selectionAsync().catch(() => {});
                setShowAll(!onlyVal);
              }}
              trackColor={{ false: COLORS.border, true: COLORS.emerald }}
              thumbColor={COLORS.textPrimary}
            />
          </View>

          {/* Kategori Filtreleri */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.strip}
            contentContainerStyle={styles.stripInner}
          >
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              const meta = CATEGORY_META[cat];
              const count =
                cat === 'all'
                  ? showAll
                    ? data.totalComparedCount
                    : data.valueCount
                  : data.categoryCounts[cat];

              return (
                <Pressable
                  key={cat}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setCategory(cat);
                  }}
                  style={[styles.catChip, active && styles.catChipActive]}
                >
                  <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                    {meta.short} ({count})
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Min Edge Filtreleri */}
          {!showAll && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.strip}
              contentContainerStyle={styles.stripInner}
            >
              {THRESHOLDS.map((th) => {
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
                      En az +%{th}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {/* Oran Kartlari */}
          <View style={styles.cardsWrap}>
            {data.opportunities.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="filter-outline" size={30} color={COLORS.textMuted} />
                <Text style={styles.emptyTitle}>Bu filtrede değerli oran yok</Text>
                <Text style={styles.emptySub}>
                  Minimum +% eşiğini düşürebilir veya üstteki anahtarla Avrupa&apos;dan düşük
                  kalan tüm oranları da inceleyebilirsiniz.
                </Text>
              </View>
            ) : (
              data.opportunities.map((opp) => (
                <ValueOpportunityCard key={opp.id} item={opp} />
              ))
            )}
          </View>
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 12,
    paddingBottom: 32,
  },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 12,
  },
  heroLeagueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  heroLeague: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  heroCode: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  heroTeamsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  teamCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  badgeCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeLetters: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '900',
  },
  heroTeamName: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
  scoreCol: {
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  heroScore: {
    color: COLORS.textPrimary,
    fontSize: 24,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  heroStatus: {
    color: COLORS.coral,
    fontSize: 10,
    fontWeight: '800',
    marginTop: 2,
  },
  heroTime: {
    color: COLORS.emerald,
    fontSize: 20,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  heroDate: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  heroStatsBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  heroStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  heroStatVal: {
    color: COLORS.emerald,
    fontSize: 16,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  heroStatLbl: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
  heroStatDivider: {
    width: 1,
    height: 24,
    backgroundColor: COLORS.border,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  toggleTitle: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '800',
  },
  toggleSub: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  strip: {
    flexGrow: 0,
    marginBottom: 8,
  },
  stripInner: {
    gap: 6,
  },
  catChip: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  catChipActive: {
    backgroundColor: COLORS.emerald,
    borderColor: COLORS.emerald,
  },
  catChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  catChipTextActive: {
    color: COLORS.bg,
    fontWeight: '800',
  },
  edgeChip: {
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 10,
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
  },
  edgeChipTextActive: {
    color: COLORS.gold,
    fontWeight: '800',
  },
  cardsWrap: {
    marginTop: 4,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '800',
    marginTop: 10,
  },
  emptySub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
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
});
