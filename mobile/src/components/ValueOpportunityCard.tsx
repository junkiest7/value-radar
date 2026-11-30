import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getCategoryMeta, type ThemeColors, useThemeColors } from '@/theme/colors';
import type { ValueOpportunity } from '@/types/shared';
import {
  formatKickoffTime,
  formatOdds,
  formatSignedPct,
  getTierVisual,
} from '@/utils/format';

interface Props {
  item: ValueOpportunity;
  showMatchHeader?: boolean;
  onPressMatch?: (matchId: string) => void;
}

export function ValueOpportunityCard({
  item,
  showMatchHeader = false,
  onPressMatch,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const tier = getTierVisual(item.tier, colors);
  const catMeta = getCategoryMeta(colors)[item.category];

  const toggleExpand = () => {
    Haptics.selectionAsync().catch(() => {});
    setExpanded((prev) => !prev);
  };

  return (
    <Pressable
      onPress={toggleExpand}
      style={[
        styles.card,
        item.tier === 'EXTREME' && styles.cardExtreme,
        !item.isValue && styles.cardMuted,
      ]}
    >
      {/* Radar sekmesinde mac basligi gosterilir */}
      {showMatchHeader && (
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            if (onPressMatch) {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              onPressMatch(item.matchId);
            }
          }}
          style={styles.matchHeaderRow}
        >
          <View style={styles.matchHeaderLeft}>
            <Text style={styles.flag}>{item.leagueFlag}</Text>
            <Text style={styles.matchTitle} numberOfLines={1}>
              {item.homeTeam} – {item.awayTeam}
            </Text>
          </View>
          <View style={styles.matchHeaderRight}>
            {item.matchStatus === 'LIVE' ? (
              <View style={styles.liveChip}>
                <View style={styles.liveDot} />
                <Text style={styles.liveChipText}>
                  {item.minute !== undefined ? `${item.minute}'` : 'CANLI'}
                </Text>
              </View>
            ) : (
              <Text style={styles.kickoffText}>{formatKickoffTime(item.kickoffAt)}</Text>
            )}
            <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
          </View>
        </Pressable>
      )}

      {/* Ust rozetler: Kategori + Deger Rozeti */}
      <View style={styles.topRow}>
        <View style={styles.tagGroup}>
          <View style={[styles.catBadge, { borderColor: `${catMeta.color}55` }]}>
            <Text style={[styles.catText, { color: catMeta.color }]}>
              {catMeta.label.toUpperCase()}
            </Text>
          </View>
          {item.iddaaCode ? (
            <Text style={styles.iddaaCode}>{item.iddaaCode}</Text>
          ) : null}
        </View>

        <View
          style={[
            styles.valueBadge,
            { backgroundColor: tier.bg, borderColor: tier.border },
          ]}
        >
          <Text style={[styles.valueBadgeText, { color: tier.text }]}>
            {tier.icon} {formatSignedPct(item.valuePct)}
          </Text>
        </View>
      </View>

      {/* Secim basligi */}
      <Text style={styles.selectionTitle}>{item.selectionLabelTr}</Text>
      <Text style={styles.europeSubtitle} numberOfLines={1}>
        {item.marketLabelTr} · Avrupa: {item.europeMarketLabel}
      </Text>

      {/* 3 Sutunlu Oran Karsilastirma */}
      <View style={styles.oddsGrid}>
        <View style={styles.oddsBox}>
          <Text style={styles.oddsLabel}>AVRUPA ORT.</Text>
          <Text style={styles.oddsValueNeutral}>{formatOdds(item.europeAvgOdds)}</Text>
          <Text style={styles.oddsSubText}>{item.bookmakerCount} büro</Text>
        </View>

        <View style={styles.oddsBox}>
          <Text style={styles.oddsLabel}>ADİL (NO-VIG)</Text>
          <Text style={styles.oddsValueSub}>{formatOdds(item.fairOdds)}</Text>
          <Text style={styles.oddsSubText}>
            %{Math.round(item.fairProbability * 100)} olasılık
          </Text>
        </View>

        <View
          style={[
            styles.oddsBox,
            styles.oddsBoxIddaa,
            item.isValue
              ? { borderColor: tier.border, backgroundColor: tier.bg }
              : { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
          ]}
        >
          <Text style={[styles.oddsLabel, item.isValue && { color: tier.text }]}>
            İDDAA.COM
          </Text>
          <Text
            style={[
              styles.oddsValueIddaa,
              { color: item.isValue ? tier.text : colors.textSecondary },
            ]}
          >
            {formatOdds(item.iddaaOdds)}
          </Text>
          <Text style={styles.oddsSubText}>
            +{formatOdds(Math.max(0, item.iddaaOdds - item.europeAvgOdds))} fark
          </Text>
        </View>
      </View>

      {/* Alt bilgi ve acilir/kapanir gosterge */}
      <View style={styles.footerRow}>
        <View style={styles.footerMetrics}>
          {item.sharpOdds ? (
            <Text style={styles.footerMetricText}>
              Sharp: <Text style={styles.footerMetricStrong}>{formatOdds(item.sharpOdds)}</Text>
            </Text>
          ) : (
            <Text style={styles.footerMetricText}>
              Aralık:{' '}
              <Text style={styles.footerMetricStrong}>
                {formatOdds(item.europeMinOdds)}–{formatOdds(item.europeMaxOdds)}
              </Text>
            </Text>
          )}
        </View>

        <View style={styles.expandHint}>
          <Text style={styles.expandHintText}>
            {expanded ? 'Gizle' : 'Bürolar'}
          </Text>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={14}
            color={colors.textMuted}
          />
        </View>
      </View>

      {/* Genisletilmis Buro Kirilimi & Kural Notu */}
      {expanded && (
        <View style={styles.expandedSection}>
          <Text style={styles.expandedTitle}>AVRUPA BÜROLARI KIRILIMI</Text>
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

          {item.ruleNote && (
            <View style={styles.ruleNoteBox}>
              <Ionicons name="information-circle-outline" size={15} color={colors.gold} />
              <Text style={styles.ruleNoteText}>{item.ruleNote}</Text>
            </View>
          )}
        </View>
      )}
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      marginBottom: 10,
    },
    cardExtreme: {
      borderColor: colors.goldBorder,
    },
    cardMuted: {
      opacity: 0.72,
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
      fontSize: 14,
      marginRight: 6,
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
    liveChip: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.coralDim,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
      gap: 4,
    },
    liveDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.coral,
    },
    liveChipText: {
      color: colors.coral,
      fontSize: 11,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
    },
    tagGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    catBadge: {
      borderWidth: 1,
      borderRadius: 6,
      paddingHorizontal: 7,
      paddingVertical: 2,
      backgroundColor: colors.surfaceSubtle,
    },
    catText: {
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.5,
    },
    iddaaCode: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '600',
    },
    valueBadge: {
      borderWidth: 1,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    valueBadgeText: {
      fontSize: 13,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
    selectionTitle: {
      color: colors.textPrimary,
      fontSize: 16,
      fontWeight: '800',
      letterSpacing: -0.2,
      marginBottom: 2,
    },
    europeSubtitle: {
      color: colors.textMuted,
      fontSize: 12,
      marginBottom: 12,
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
      paddingHorizontal: 8,
      alignItems: 'center',
    },
    oddsBoxIddaa: {
      borderWidth: 1.5,
    },
    oddsLabel: {
      color: colors.textMuted,
      fontSize: 9,
      fontWeight: '800',
      letterSpacing: 0.5,
      marginBottom: 3,
    },
    oddsValueNeutral: {
      color: colors.textPrimary,
      fontSize: 18,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
    oddsValueSub: {
      color: colors.textSecondary,
      fontSize: 18,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    oddsValueIddaa: {
      fontSize: 20,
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
    },
    footerMetrics: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flexShrink: 1,
    },
    footerMetricText: {
      color: colors.textMuted,
      fontSize: 11,
    },
    footerMetricStrong: {
      color: colors.textSecondary,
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
    ruleNoteBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 6,
      marginTop: 8,
      backgroundColor: colors.goldDim,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 8,
    },
    ruleNoteText: {
      color: colors.textPrimary,
      fontSize: 11,
      lineHeight: 16,
      flex: 1,
    },
  });
