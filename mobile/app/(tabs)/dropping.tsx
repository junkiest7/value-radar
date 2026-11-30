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
import { fetchDroppingOdds } from '@/api/client';
import { ErrorState } from '@/components/ErrorState';
import { SourceBanner } from '@/components/SourceBanner';
import { type ThemeColors, useThemeColors } from '@/theme/colors';
import type { DroppingOddsItem } from '@/types/shared';
import { copyToClipboard } from '@/utils/clipboard';
import { formatKickoffTime, formatOdds, formatSignedPct } from '@/utils/format';

function formatTrackingElapsed(iso: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'az önce';
  if (mins < 60) return `${mins} dk`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs} sa ${remMins} dk` : `${hrs} sa`;
}

function DroppingOddsCard({
  item,
  colors,
  styles,
  onPressMatch,
}: {
  item: DroppingOddsItem;
  colors: ThemeColors;
  styles: ReturnType<typeof createStyles>;
  onPressMatch: (matchId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const dropColor =
    item.europeChangePct <= -8
      ? colors.coral
      : item.europeChangePct <= -3
      ? colors.gold
      : colors.cyan;
  const dropBg =
    item.europeChangePct <= -8
      ? colors.coralDim
      : item.europeChangePct <= -3
      ? colors.goldDim
      : colors.cyanDim;

  const handleCopyCode = async () => {
    const payload = item.iddaaMatchCode
      ? `${item.iddaaMatchCode}`
      : `${item.homeTeam} - ${item.awayTeam} | ${item.selectionLabelTr} (${formatOdds(item.iddaaOdds)})`;
    const ok = await copyToClipboard(payload);
    if (ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        setExpanded((prev) => !prev);
      }}
      style={[styles.card, item.isSharpDrop && { borderColor: `${colors.coral}66` }]}
    >
      {/* Lig + Mac basligi */}
      <Pressable
        onPress={(e) => {
          e.stopPropagation();
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          onPressMatch(item.matchId);
        }}
        style={styles.matchHeaderRow}
      >
        <View style={styles.matchHeaderLeft}>
          <Text style={styles.flag}>{item.leagueFlag}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.leagueSubTitle} numberOfLines={1}>
              {item.leagueName}
            </Text>
            <Text style={styles.matchTitle} numberOfLines={1}>
              {item.homeTeam} – {item.awayTeam}
            </Text>
          </View>
        </View>
        <View style={styles.matchHeaderRight}>
          <Text style={styles.kickoffText}>{formatKickoffTime(item.kickoffAt)}</Text>
          <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
        </View>
      </Pressable>

      {/* Market + Dusus Rozeti */}
      <View style={styles.topRow}>
        <View style={styles.marketBadge}>
          <Text style={styles.marketBadgeText}>{item.marketLabelTr.toUpperCase()}</Text>
        </View>

        <View
          style={[
            styles.dropBadge,
            { backgroundColor: dropBg, borderColor: `${dropColor}55` },
          ]}
        >
          <Ionicons name="trending-down" size={13} color={dropColor} />
          <Text style={[styles.dropBadgeText, { color: dropColor }]}>
            {formatSignedPct(item.europeChangePct)}
          </Text>
        </View>
      </View>

      <Text style={styles.selectionTitle}>{item.selectionLabelTr}</Text>

      {/* 3 Sutunlu Acilis -> Guncel -> Iddaa */}
      <View style={styles.oddsGrid}>
        <View style={styles.oddsBox}>
          <Text style={styles.oddsLabel}>AVRUPA AÇILIŞ</Text>
          <Text style={styles.oddsOpening}>{formatOdds(item.openingEuropeAvgOdds)}</Text>
          <Text style={styles.oddsSubText}>{formatTrackingElapsed(item.trackedSince)} önce</Text>
        </View>

        <View style={[styles.oddsBox, { borderColor: `${dropColor}44`, backgroundColor: dropBg }]}>
          <Text style={[styles.oddsLabel, { color: dropColor }]}>AVRUPA GÜNCEL</Text>
          <Text style={[styles.oddsCurrent, { color: dropColor }]}>
            {formatOdds(item.currentEuropeAvgOdds)}
          </Text>
          <Text style={[styles.oddsSubText, { color: dropColor }]}>
            {item.europeDiff.toFixed(2)} düşüş
          </Text>
        </View>

        <View
          style={[
            styles.oddsBox,
            item.isIddaaHigher
              ? { borderColor: colors.emeraldBorder, backgroundColor: colors.emeraldDim }
              : { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
          ]}
        >
          <Text
            style={[
              styles.oddsLabel,
              item.isIddaaHigher && { color: colors.emerald },
            ]}
          >
            İDDAA.COM
          </Text>
          <Text
            style={[
              styles.oddsIddaa,
              { color: item.isIddaaHigher ? colors.emerald : colors.textPrimary },
            ]}
          >
            {formatOdds(item.iddaaOdds)}
          </Text>
          <Text
            style={[
              styles.oddsSubText,
              item.isIddaaHigher && { color: colors.emerald, fontWeight: '700' },
            ]}
          >
            {item.isIddaaHigher
              ? `+${formatOdds(item.iddaaOddsDiff)} üstte`
              : `${item.iddaaOddsDiff.toFixed(2)} fark`}
          </Text>
        </View>
      </View>

      {/* Alt bar */}
      <View style={styles.footerRow}>
        <Text style={styles.footerMeta}>
          {item.bookmakerCount} Avrupa bürosu
        </Text>

        <View style={styles.footerActions}>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              void handleCopyCode();
            }}
            style={[styles.copyBtn, copied && styles.copyBtnDone]}
          >
            <Ionicons
              name={copied ? 'checkmark' : 'copy-outline'}
              size={12}
              color={copied ? colors.emerald : colors.textSecondary}
            />
            <Text style={[styles.copyBtnText, copied && { color: colors.emerald }]}>
              {copied
                ? 'Kopyalandı'
                : item.iddaaMatchCode
                ? `#${item.iddaaMatchCode}`
                : 'Kopyala'}
            </Text>
          </Pressable>

          <View style={styles.expandHint}>
            <Text style={styles.expandHintText}>{expanded ? 'Gizle' : 'Bürolar'}</Text>
            <Ionicons
              name={expanded ? 'chevron-up' : 'chevron-down'}
              size={14}
              color={colors.textMuted}
            />
          </View>
        </View>
      </View>

      {expanded && (
        <View style={styles.expandedSection}>
          <Text style={styles.expandedTitle}>AVRUPA BÜROLARI</Text>
          <View style={styles.bookGrid}>
            {item.bookmakers.map((bm) => (
              <View key={bm.bookmakerKey} style={styles.bookRow}>
                <View style={styles.bookNameWrap}>
                  <Text style={styles.bookName}>{bm.bookmakerName}</Text>
                  {bm.isSharp && (
                    <View style={styles.sharpTag}>
                      <Text style={styles.sharpTagText}>SHARP</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.bookOdd}>{formatOdds(bm.odds)}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </Pressable>
  );
}

export default function DroppingOddsScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const { data, isLoading, isRefetching, error, refetch } = useQuery({
    queryKey: ['dropping-odds-global'],
    queryFn: () => fetchDroppingOdds(),
    refetchInterval: 90_000,
  });

  const openMatch = (matchId: string) => {
    router.push({ pathname: '/match/[id]', params: { id: matchId } });
  };

  return (
    <View style={styles.container}>
      <SourceBanner status={data?.sourceStatus} />

      <View style={styles.summaryBar}>
        <Text style={styles.summaryText}>
          {data
            ? `${data.totalCount} düşüş · ${data.trackedMatchesCount} İddaa maçı izleniyor`
            : 'Avrupa düşüşleri taranıyor...'}
        </Text>
        <Text style={styles.summarySortTag}>En Çok Düşen ↓</Text>
      </View>

      {isLoading && !data ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.coral} />
          <Text style={styles.loadingText}>Avrupa oran düşüşleri taranıyor...</Text>
        </View>
      ) : error && !data ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Düşen oranlar alınamadı'}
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
              tintColor={colors.coral}
            />
          }
        >
          {data?.items.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Ionicons name="trending-down-outline" size={38} color={colors.coral} />
              <Text style={styles.emptyTitle}>Canlı oran düşüş takibi aktif</Text>
              <Text style={styles.emptySub}>
                {data.trackedMatchesCount} İddaa maçında {data.trackedMarketsCount} ana market
                ({formatTrackingElapsed(data.trackingStartedAt)} süredir) izleniyor. Avrupa
                bürolarında oran düşüşü oluştuğunda en sert düşüşten başlayarak burada sıralanır.
              </Text>
            </View>
          ) : (
            data?.items.map((item) => (
              <DroppingOddsCard
                key={item.id}
                item={item}
                colors={colors}
                styles={styles}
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
      flex: 1,
      marginRight: 8,
    },
    summarySortTag: {
      color: colors.coral,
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
      paddingVertical: 52,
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
      marginTop: 6,
      lineHeight: 19,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      marginBottom: 10,
    },
    matchHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingBottom: 10,
      marginBottom: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    matchHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      marginRight: 8,
    },
    flag: {
      fontSize: 16,
      marginRight: 8,
    },
    leagueSubTitle: {
      color: colors.textMuted,
      fontSize: 10,
      fontWeight: '700',
      marginBottom: 1,
    },
    matchTitle: {
      color: colors.textPrimary,
      fontSize: 13,
      fontWeight: '700',
      flexShrink: 1,
    },
    matchHeaderRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    kickoffText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontVariant: ['tabular-nums'],
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
    },
    marketBadge: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 6,
      paddingHorizontal: 7,
      paddingVertical: 2,
      backgroundColor: colors.surfaceSubtle,
    },
    marketBadgeText: {
      color: colors.textSecondary,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.4,
    },
    dropBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      borderWidth: 1,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    dropBadgeText: {
      fontSize: 13,
      fontWeight: '900',
      fontVariant: ['tabular-nums'],
    },
    selectionTitle: {
      color: colors.textPrimary,
      fontSize: 16,
      fontWeight: '800',
      letterSpacing: -0.2,
      marginBottom: 10,
    },
    oddsGrid: {
      flexDirection: 'row',
      gap: 8,
    },
    oddsBox: {
      flex: 1,
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 9,
      paddingHorizontal: 6,
      alignItems: 'center',
    },
    oddsLabel: {
      color: colors.textMuted,
      fontSize: 9,
      fontWeight: '800',
      letterSpacing: 0.4,
      marginBottom: 3,
    },
    oddsOpening: {
      color: colors.textSecondary,
      fontSize: 17,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    oddsCurrent: {
      fontSize: 19,
      fontWeight: '900',
      fontVariant: ['tabular-nums'],
    },
    oddsIddaa: {
      fontSize: 19,
      fontWeight: '900',
      fontVariant: ['tabular-nums'],
    },
    oddsSubText: {
      color: colors.textMuted,
      fontSize: 10,
      marginTop: 2,
      fontVariant: ['tabular-nums'],
    },
    footerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 10,
      gap: 8,
    },
    footerMeta: {
      color: colors.textMuted,
      fontSize: 11,
    },
    footerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    copyBtn: {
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
    copyBtnDone: {
      backgroundColor: colors.emeraldDim,
      borderColor: colors.emeraldBorder,
    },
    copyBtnText: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    expandHint: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
    },
    expandHintText: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '600',
    },
    expandedSection: {
      marginTop: 12,
      paddingTop: 12,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    expandedTitle: {
      color: colors.textMuted,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.7,
      marginBottom: 8,
    },
    bookGrid: {
      gap: 6,
    },
    bookRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surfaceSubtle,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 8,
    },
    bookNameWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    bookName: {
      color: colors.textPrimary,
      fontSize: 13,
      fontWeight: '600',
    },
    sharpTag: {
      backgroundColor: colors.cyanDim,
      paddingHorizontal: 5,
      paddingVertical: 1,
      borderRadius: 4,
    },
    sharpTagText: {
      color: colors.cyan,
      fontSize: 9,
      fontWeight: '800',
    },
    bookOdd: {
      color: colors.textPrimary,
      fontSize: 14,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
  });
