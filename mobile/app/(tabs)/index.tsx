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
  TextInput,
  View,
} from 'react-native';
import { fetchFixtures } from '@/api/client';
import { ErrorState } from '@/components/ErrorState';
import { FixtureRow } from '@/components/FixtureRow';
import { SourceBanner } from '@/components/SourceBanner';
import { useSettingsStore } from '@/store/settingsStore';
import { type ThemeColors, useThemeColors } from '@/theme/colors';
import type { LeagueCode } from '@/types/shared';
import { getReferenceLabel } from '@/utils/format';

export default function FixturesScreen() {
  const router = useRouter();
  const reference = useSettingsStore((s) => s.reference);
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [selectedDate, setSelectedDate] = useState<string | undefined>(undefined);
  const [selectedLeague, setSelectedLeague] = useState<LeagueCode | 'all'>('all');
  const [search, setSearch] = useState('');

  const { data, isLoading, isRefetching, error, refetch } = useQuery({
    queryKey: ['fixtures', selectedDate, selectedLeague, search, reference],
    queryFn: () =>
      fetchFixtures({
        date: selectedDate,
        league: selectedLeague,
        search: search.trim() || undefined,
        minEdge: 0,
        reference,
      }),
  });

  const activeDate = selectedDate ?? data?.date;

  const openMatch = (matchId: string) => {
    router.push({ pathname: '/match/[id]', params: { id: matchId } });
  };

  return (
    <View style={styles.container}>
      <SourceBanner status={data?.sourceStatus} />

      {/* Tarih Seridi (Bugun ve yaklasan gunler - dun yok) */}
      {data?.availableDates && (
        <View style={styles.dateStripWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dateStrip}
          >
            {data.availableDates.map((d) => {
              const active = d.date === activeDate;
              return (
                <Pressable
                  key={d.date}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setSelectedDate(d.date);
                  }}
                  style={[styles.dateChip, active && styles.dateChipActive]}
                >
                  <Text style={[styles.dateLabel, active && styles.dateLabelActive]}>
                    {d.label}
                  </Text>
                  <Text style={[styles.dateShort, active && styles.dateShortActive]}>
                    {d.shortLabel}
                  </Text>
                  {d.valueCount > 0 && (
                    <View style={[styles.dateBadge, active && styles.dateBadgeActive]}>
                      <Text style={[styles.dateBadgeText, active && styles.dateBadgeTextActive]}>
                        {d.valueCount}
                      </Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Arama Cubugu */}
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Takım, lig veya oyuncu ara (örn. Osimhen)..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>
      </View>

      {/* Lig Filtre Cipleri */}
      <View style={styles.leagueStripWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.leagueStrip}
        >
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setSelectedLeague('all');
            }}
            style={[styles.leagueChip, selectedLeague === 'all' && styles.leagueChipActive]}
          >
            <Text
              style={[
                styles.leagueChipText,
                selectedLeague === 'all' && styles.leagueChipTextActive,
              ]}
            >
              Tümü ({data?.totalMatches ?? 0})
            </Text>
          </Pressable>

          {(data?.sourceStatus.leagues ?? []).map((lg) => {
            const active = selectedLeague === lg.code;
            return (
              <Pressable
                key={lg.code}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setSelectedLeague(lg.code);
                }}
                style={[styles.leagueChip, active && styles.leagueChipActive]}
              >
                <Text style={styles.leagueFlag}>{lg.flag}</Text>
                <Text style={[styles.leagueChipText, active && styles.leagueChipTextActive]}>
                  {lg.shortName}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Icerik */}
      {isLoading && !data ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.emerald} />
          <Text style={styles.loadingText}>Oranlar taranıyor...</Text>
        </View>
      ) : error && !data ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Sunucuya bağlanılamadı'}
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
          {data && (
            <Pressable
              onPress={() => router.push('/(tabs)/radar')}
              style={styles.summaryStrip}
            >
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.summaryTitle}>
                  {data.totalValueOpportunities} Değerli Oran Yakalandı
                </Text>
                <Text style={styles.summarySub}>
                  Referans: {getReferenceLabel(reference)} · Avrupa&apos;dan yüksek tüm oranlar
                </Text>
              </View>
              <View style={styles.radarCta}>
                <Text style={styles.radarCtaText}>Radara Git</Text>
                <Ionicons name="arrow-forward" size={14} color={colors.onAccent} />
              </View>
            </Pressable>
          )}

          {data?.groups.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Ionicons name="calendar-outline" size={34} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>Bu filtrede maç bulunamadı</Text>
              <Text style={styles.emptySub}>
                Farklı bir tarih veya lig seçerek değerli oranları tarayabilirsiniz.
              </Text>
            </View>
          ) : (
            data?.groups.map((group) => (
              <View key={group.league.code} style={styles.leagueCard}>
                <View style={styles.leagueHeader}>
                  <View style={styles.leagueHeaderLeft}>
                    <Text style={styles.leagueHeaderFlag}>{group.league.flag}</Text>
                    <View>
                      <Text style={styles.leagueHeaderName}>{group.league.name}</Text>
                      <Text style={styles.leagueHeaderCountry}>{group.league.country}</Text>
                    </View>
                  </View>
                  <View style={styles.leagueValueBadge}>
                    <Text style={styles.leagueValueBadgeText}>
                      {group.totalValueCount} fırsat
                    </Text>
                  </View>
                </View>

                {group.matches.map((match) => (
                  <FixtureRow key={match.id} match={match} onPress={openMatch} />
                ))}
              </View>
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
    dateStripWrap: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    dateStrip: {
      paddingHorizontal: 12,
      paddingVertical: 10,
      gap: 8,
    },
    dateChip: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 7,
      alignItems: 'center',
      flexDirection: 'row',
      gap: 6,
    },
    dateChipActive: {
      backgroundColor: colors.emeraldDim,
      borderColor: colors.emerald,
    },
    dateLabel: {
      color: colors.textPrimary,
      fontSize: 13,
      fontWeight: '800',
    },
    dateLabelActive: {
      color: colors.emerald,
    },
    dateShort: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '600',
    },
    dateShortActive: {
      color: colors.textPrimary,
    },
    dateBadge: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 999,
      paddingHorizontal: 6,
      paddingVertical: 1,
    },
    dateBadgeActive: {
      backgroundColor: colors.emerald,
    },
    dateBadgeText: {
      color: colors.textSecondary,
      fontSize: 10,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
    dateBadgeTextActive: {
      color: colors.onAccent,
    },
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingTop: 10,
      gap: 8,
    },
    searchBox: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 11,
      height: 40,
      gap: 8,
    },
    searchInput: {
      flex: 1,
      color: colors.textPrimary,
      fontSize: 13,
    },
    leagueStripWrap: {
      paddingVertical: 9,
    },
    leagueStrip: {
      paddingHorizontal: 12,
      gap: 7,
    },
    leagueChip: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 999,
      paddingHorizontal: 11,
      paddingVertical: 6,
      gap: 5,
    },
    leagueChipActive: {
      backgroundColor: colors.emerald,
      borderColor: colors.emerald,
    },
    leagueFlag: {
      fontSize: 12,
    },
    leagueChipText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    leagueChipTextActive: {
      color: colors.onAccent,
      fontWeight: '800',
    },
    list: {
      flex: 1,
    },
    listContent: {
      paddingHorizontal: 12,
      paddingBottom: 24,
    },
    summaryStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.emeraldBorder,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 11,
      marginBottom: 12,
    },
    summaryTitle: {
      color: colors.textPrimary,
      fontSize: 14,
      fontWeight: '800',
    },
    summarySub: {
      color: colors.textSecondary,
      fontSize: 11,
      marginTop: 2,
    },
    radarCta: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.emerald,
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: 10,
      gap: 4,
    },
    radarCtaText: {
      color: colors.onAccent,
      fontSize: 12,
      fontWeight: '800',
    },
    leagueCard: {
      borderRadius: 14,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 14,
      backgroundColor: colors.surface,
    },
    leagueHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surfaceElevated,
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    leagueHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    leagueHeaderFlag: {
      fontSize: 17,
    },
    leagueHeaderName: {
      color: colors.textPrimary,
      fontSize: 13,
      fontWeight: '800',
    },
    leagueHeaderCountry: {
      color: colors.textMuted,
      fontSize: 10,
      fontWeight: '600',
    },
    leagueValueBadge: {
      backgroundColor: colors.emeraldDim,
      borderRadius: 999,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    leagueValueBadgeText: {
      color: colors.emerald,
      fontSize: 11,
      fontWeight: '800',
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
      paddingVertical: 48,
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
    },
  });
