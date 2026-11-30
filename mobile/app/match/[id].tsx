import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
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
import { getCategoryMeta, type ThemeColors, useThemeColors } from '@/theme/colors';
import type { MarketCategory } from '@/types/shared';
import { copyToClipboard } from '@/utils/clipboard';
import { formatKickoffTime, formatSignedPct, getReferenceLabel } from '@/utils/format';

const CATEGORIES: (MarketCategory | 'all')[] = [
  'all',
  'player_props',
  'goals',
  'corners_cards',
  'main',
  'handicap',
];

export default function MatchDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const reference = useSettingsStore((s) => s.reference);
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const categoryMeta = useMemo(() => getCategoryMeta(colors), [colors]);

  const [category, setCategory] = useState<MarketCategory | 'all'>('all');
  const [showAll, setShowAll] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  const { data, isLoading, isRefetching, error, refetch } = useQuery({
    queryKey: ['match', id, category, reference, showAll],
    queryFn: () =>
      fetchMatchDetail(String(id), {
        minEdge: 0,
        category,
        reference,
        showAll,
      }),
    enabled: Boolean(id),
  });

  const match = data?.match;

  const handleCopyMatchCode = async () => {
    if (!match?.iddaaMatchCode) return;
    const ok = await copyToClipboard(match.iddaaMatchCode);
    if (ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          title: match ? `${match.homeShort} – ${match.awayShort}` : 'Maç Detayı',
        }}
      />

      {isLoading && !data ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.emerald} />
          <Text style={styles.loadingText}>İddaa ve Avrupa oranları karşılaştırılıyor...</Text>
        </View>
      ) : error && !data ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Maç detayları alınamadı'}
          onRetry={() => {
            void refetch();
          }}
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
              tintColor={colors.emerald}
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
                <Pressable
                  onPress={() => {
                    void handleCopyMatchCode();
                  }}
                  style={[styles.heroCodeBtn, copiedCode && styles.heroCodeBtnDone]}
                >
                  <Ionicons
                    name={copiedCode ? 'checkmark' : 'copy-outline'}
                    size={12}
                    color={copiedCode ? colors.emerald : colors.textSecondary}
                  />
                  <Text style={[styles.heroCode, copiedCode && { color: colors.emerald }]}>
                    {copiedCode ? 'Kopyalandı' : `İddaa #${match.iddaaMatchCode}`}
                  </Text>
                </Pressable>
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
                <Text style={[styles.heroStatVal, { color: colors.gold }]}>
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
                Referans: {getReferenceLabel(reference)} · Avrupa&apos;dan yüksek tüm oranlar
              </Text>
            </View>
            <Switch
              value={!showAll}
              onValueChange={(onlyVal) => {
                Haptics.selectionAsync().catch(() => {});
                setShowAll(!onlyVal);
              }}
              trackColor={{ false: colors.border, true: colors.emerald }}
              thumbColor={colors.isDark ? colors.textPrimary : '#FFFFFF'}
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
              const meta = categoryMeta[cat];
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

          {/* Oran Kartlari */}
          <View style={styles.cardsWrap}>
            {data.opportunities.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="filter-outline" size={30} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>Bu kategoride değerli oran yok</Text>
                <Text style={styles.emptySub}>
                  Farklı bir kategori seçebilir veya üstteki anahtarla tüm oranları inceleyebilirsiniz.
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

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    scroll: {
      flex: 1,
    },
    content: {
      padding: 12,
      paddingBottom: 32,
    },
    heroCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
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
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    heroCodeBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    heroCodeBtnDone: {
      backgroundColor: colors.emeraldDim,
      borderColor: colors.emeraldBorder,
    },
    heroCode: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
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
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeLetters: {
      color: colors.textPrimary,
      fontSize: 13,
      fontWeight: '900',
    },
    heroTeamName: {
      color: colors.textPrimary,
      fontSize: 13,
      fontWeight: '800',
      textAlign: 'center',
    },
    scoreCol: {
      alignItems: 'center',
      paddingHorizontal: 8,
    },
    heroScore: {
      color: colors.textPrimary,
      fontSize: 24,
      fontWeight: '900',
      fontVariant: ['tabular-nums'],
    },
    heroStatus: {
      color: colors.coral,
      fontSize: 10,
      fontWeight: '800',
      marginTop: 2,
    },
    heroTime: {
      color: colors.emerald,
      fontSize: 20,
      fontWeight: '900',
      fontVariant: ['tabular-nums'],
    },
    heroDate: {
      color: colors.textMuted,
      fontSize: 11,
      marginTop: 2,
    },
    heroStatsBar: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 12,
      paddingVertical: 10,
      alignItems: 'center',
    },
    heroStatItem: {
      flex: 1,
      alignItems: 'center',
    },
    heroStatVal: {
      color: colors.emerald,
      fontSize: 16,
      fontWeight: '900',
      fontVariant: ['tabular-nums'],
    },
    heroStatLbl: {
      color: colors.textMuted,
      fontSize: 10,
      fontWeight: '600',
      marginTop: 2,
    },
    heroStatDivider: {
      width: 1,
      height: 24,
      backgroundColor: colors.border,
    },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginBottom: 10,
    },
    toggleTitle: {
      color: colors.textPrimary,
      fontSize: 13,
      fontWeight: '800',
    },
    toggleSub: {
      color: colors.textMuted,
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
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    catChipActive: {
      backgroundColor: colors.emerald,
      borderColor: colors.emerald,
    },
    catChipText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    catChipTextActive: {
      color: colors.onAccent,
      fontWeight: '800',
    },
    cardsWrap: {
      marginTop: 4,
    },
    emptyBox: {
      alignItems: 'center',
      paddingVertical: 40,
      paddingHorizontal: 20,
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },
    emptyTitle: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '800',
      marginTop: 10,
    },
    emptySub: {
      color: colors.textSecondary,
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
      color: colors.textSecondary,
      fontSize: 13,
    },
  });
