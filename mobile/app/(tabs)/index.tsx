import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useState } from 'react';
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
import { COLORS } from '@/theme/colors';
import type { LeagueCode } from '@/types/shared';
import { getReferenceLabel } from '@/utils/format';

export default function FixturesScreen() {
  const router = useRouter();
  const minEdge = useSettingsStore((s) => s.minEdgePct);
  const reference = useSettingsStore((s) => s.reference);
  const apiUrl = useSettingsStore((s) => s.customApiUrl);

  const [selectedDate, setSelectedDate] = useState<string | undefined>(undefined);
  const [selectedLeague, setSelectedLeague] = useState<LeagueCode | 'all'>('all');
  const [search, setSearch] = useState('');

  const { data, isLoading, isRefetching, error, refetch } = useQuery({
    queryKey: ['fixtures', selectedDate, selectedLeague, search, minEdge, reference, apiUrl],
    queryFn: () =>
      fetchFixtures({
        date: selectedDate,
        league: selectedLeague,
        search: search.trim() || undefined,
        minEdge,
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

      {/* Tarih Seridi (Mackolik tarzi) */}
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

      {/* Arama + Aktif Filtre Ozeti */}
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={16} color={COLORS.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Takım, lig veya oyuncu ara (örn. Osimhen)..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>
        <View style={styles.metaPill}>
          <Text style={styles.metaPillText}>≥%{minEdge}</Text>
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
          <ActivityIndicator size="large" color={COLORS.emerald} />
          <Text style={styles.loadingText}>Oranlar taranıyor...</Text>
        </View>
      ) : error && !data ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Sunucuya bağlanılamadı'}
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
          {/* Ozet Banner */}
          {data && (
            <Pressable
              onPress={() => router.push('/(tabs)/radar')}
              style={styles.summaryStrip}
            >
              <View>
                <Text style={styles.summaryTitle}>
                  {data.totalValueOpportunities} Değerli Oran Yakalandı
                </Text>
                <Text style={styles.summarySub}>
                  Referans: {getReferenceLabel(reference)} · Eşik: +%{minEdge}
                </Text>
              </View>
              <View style={styles.radarCta}>
                <Text style={styles.radarCtaText}>Radara Git</Text>
                <Ionicons name="arrow-forward" size={14} color={COLORS.bg} />
              </View>
            </Pressable>
          )}

          {data?.groups.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Ionicons name="calendar-outline" size={34} color={COLORS.textMuted} />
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  dateStripWrap: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  dateStrip: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  dateChip: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 7,
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  dateChipActive: {
    backgroundColor: COLORS.emeraldDim,
    borderColor: COLORS.emerald,
  },
  dateLabel: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '800',
  },
  dateLabelActive: {
    color: COLORS.emerald,
  },
  dateShort: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  dateShortActive: {
    color: COLORS.textPrimary,
  },
  dateBadge: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  dateBadgeActive: {
    backgroundColor: COLORS.emerald,
  },
  dateBadgeText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  dateBadgeTextActive: {
    color: COLORS.bg,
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
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 11,
    height: 40,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 13,
  },
  metaPill: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 40,
    justifyContent: 'center',
  },
  metaPillText: {
    color: COLORS.emerald,
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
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
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
    gap: 5,
  },
  leagueChipActive: {
    backgroundColor: COLORS.emerald,
    borderColor: COLORS.emerald,
  },
  leagueFlag: {
    fontSize: 12,
  },
  leagueChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  leagueChipTextActive: {
    color: COLORS.bg,
    fontWeight: '800',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 12,
    paddingBottom: 28,
  },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 12,
  },
  summaryTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  summarySub: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  radarCta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.emerald,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    gap: 4,
  },
  radarCtaText: {
    color: COLORS.bg,
    fontSize: 12,
    fontWeight: '800',
  },
  leagueCard: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
    backgroundColor: COLORS.surface,
  },
  leagueHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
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
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '800',
  },
  leagueHeaderCountry: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  leagueValueBadge: {
    backgroundColor: COLORS.emeraldDim,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  leagueValueBadgeText: {
    color: COLORS.emerald,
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
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 48,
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
  },
});
