import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { TeamLogo } from '@/components/TeamLogo';
import { type ThemeColors, useThemeColors } from '@/theme/colors';
import type { FixtureSummary } from '@/types/shared';
import { formatKickoffTime, formatOdds, formatSignedPct } from '@/utils/format';

interface Props {
  match: FixtureSummary;
  onPress: (matchId: string) => void;
}

export function FixtureRow({ match, onPress }: Props) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const isLive = match.status === 'LIVE' || match.status === 'HT';
  const isFinished = match.status === 'FT';
  const hasHighValue = (match.topValuePct ?? 0) >= 20;
  const hasValue = match.valueCount > 0;

  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress(match.id);
      }}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.timeCol}>
        {isLive ? (
          <View style={styles.liveBadge}>
            <Text style={styles.liveText}>
              {match.minute !== undefined ? `${match.minute}'` : 'CANLI'}
            </Text>
          </View>
        ) : isFinished ? (
          <Text style={styles.ftText}>MS</Text>
        ) : (
          <Text style={styles.timeText}>{formatKickoffTime(match.kickoffAt)}</Text>
        )}
        {match.iddaaMatchCode ? (
          <Text style={styles.codeText}>#{match.iddaaMatchCode}</Text>
        ) : null}
      </View>

      <View style={styles.centerCol}>
        <View style={styles.teamLine}>
          <View style={styles.teamIdentity}>
            <TeamLogo uri={match.homeLogoUrl} shortCode={match.homeShort} size={18} />
            <Text style={styles.teamName} numberOfLines={1}>
              {match.homeTeam}
            </Text>
          </View>
          {match.score !== undefined && (
            <Text style={[styles.scoreText, isLive && styles.scoreLive]}>
              {match.score.home}
            </Text>
          )}
        </View>
        <View style={styles.teamLine}>
          <View style={styles.teamIdentity}>
            <TeamLogo uri={match.awayLogoUrl} shortCode={match.awayShort} size={18} />
            <Text style={styles.teamName} numberOfLines={1}>
              {match.awayTeam}
            </Text>
          </View>
          {match.score !== undefined && (
            <Text style={[styles.scoreText, isLive && styles.scoreLive]}>
              {match.score.away}
            </Text>
          )}
        </View>

        {match.topOpportunityPreview ? (
          <View style={styles.previewLine}>
            <Text style={styles.previewLabel} numberOfLines={1}>
              {hasHighValue ? '🔥 ' : '⚡ '}
              {match.topOpportunityPreview.label}
            </Text>
            <Text style={styles.previewOdds}>
              {formatOdds(match.topOpportunityPreview.europeAvgOdds)} →{' '}
              <Text style={styles.previewIddaa}>
                {formatOdds(match.topOpportunityPreview.iddaaOdds)}
              </Text>
            </Text>
          </View>
        ) : (
          <Text style={styles.noValueHint}>Değerli oran tespit edilmedi</Text>
        )}
      </View>

      <View style={styles.rightCol}>
        {hasValue && match.topValuePct !== null ? (
          <>
            <View
              style={[
                styles.edgePill,
                hasHighValue ? styles.edgePillGold : styles.edgePillEmerald,
              ]}
            >
              <Text
                style={[
                  styles.edgePillText,
                  { color: hasHighValue ? colors.gold : colors.emerald },
                ]}
              >
                {formatSignedPct(match.topValuePct)}
              </Text>
            </View>
            <Text style={styles.countText}>{match.valueCount} fırsat</Text>
          </>
        ) : (
          <View style={styles.emptyPill}>
            <Text style={styles.emptyPillText}>0</Text>
          </View>
        )}
        <Ionicons
          name="chevron-forward"
          size={14}
          color={colors.textMuted}
          style={{ marginTop: 2 }}
        />
      </View>
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      paddingHorizontal: 12,
      paddingVertical: 11,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    rowPressed: {
      backgroundColor: colors.surfaceElevated,
    },
    timeCol: {
      width: 48,
      alignItems: 'center',
      marginRight: 10,
    },
    timeText: {
      color: colors.textPrimary,
      fontSize: 13,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    ftText: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '800',
    },
    liveBadge: {
      backgroundColor: colors.coralDim,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
    },
    liveText: {
      color: colors.coral,
      fontSize: 11,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
    codeText: {
      color: colors.textMuted,
      fontSize: 10,
      marginTop: 3,
      fontVariant: ['tabular-nums'],
    },
    centerCol: {
      flex: 1,
      marginRight: 8,
    },
    teamLine: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 3,
    },
    teamIdentity: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      gap: 7,
      marginRight: 6,
    },
    teamName: {
      color: colors.textPrimary,
      fontSize: 14,
      fontWeight: '700',
      flex: 1,
    },
    scoreText: {
      color: colors.textPrimary,
      fontSize: 14,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
      minWidth: 16,
      textAlign: 'right',
    },
    scoreLive: {
      color: colors.coral,
    },
    previewLine: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 4,
      backgroundColor: colors.surfaceSubtle,
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderRadius: 6,
      gap: 6,
    },
    previewLabel: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '600',
      flex: 1,
    },
    previewOdds: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    previewIddaa: {
      color: colors.emerald,
      fontWeight: '800',
    },
    noValueHint: {
      color: colors.textMuted,
      fontSize: 11,
      marginTop: 3,
    },
    rightCol: {
      alignItems: 'flex-end',
      justifyContent: 'center',
      minWidth: 66,
    },
    edgePill: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
      borderWidth: 1,
    },
    edgePillGold: {
      backgroundColor: colors.goldDim,
      borderColor: colors.goldBorder,
    },
    edgePillEmerald: {
      backgroundColor: colors.emeraldDim,
      borderColor: colors.emeraldBorder,
    },
    edgePillText: {
      fontSize: 12,
      fontWeight: '900',
      fontVariant: ['tabular-nums'],
    },
    countText: {
      color: colors.textSecondary,
      fontSize: 10,
      fontWeight: '700',
      marginTop: 3,
    },
    emptyPill: {
      backgroundColor: colors.surfaceSubtle,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
    },
    emptyPillText: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '700',
    },
  });
