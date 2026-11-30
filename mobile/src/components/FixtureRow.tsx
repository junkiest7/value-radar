import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '@/theme/colors';
import type { FixtureSummary } from '@/types/shared';
import { formatKickoffTime, formatOdds, formatSignedPct } from '@/utils/format';

interface Props {
  match: FixtureSummary;
  onPress: (matchId: string) => void;
}

export function FixtureRow({ match, onPress }: Props) {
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
      {/* Sol saat / canli / kod sutunu */}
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

      {/* Orta takimlar + en degerli oran onizlemesi */}
      <View style={styles.centerCol}>
        <View style={styles.teamLine}>
          <Text style={styles.teamName} numberOfLines={1}>
            {match.homeTeam}
          </Text>
          {match.score !== undefined && (
            <Text style={[styles.scoreText, isLive && styles.scoreLive]}>
              {match.score.home}
            </Text>
          )}
        </View>
        <View style={styles.teamLine}>
          <Text style={styles.teamName} numberOfLines={1}>
            {match.awayTeam}
          </Text>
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

      {/* Sag deger rozeti */}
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
                  { color: hasHighValue ? COLORS.gold : COLORS.emerald },
                ]}
              >
                {formatSignedPct(match.topValuePct)}
              </Text>
            </View>
            <Text style={styles.countText}>
              {match.valueCount} fırsat
            </Text>
          </>
        ) : (
          <View style={styles.emptyPill}>
            <Text style={styles.emptyPillText}>0</Text>
          </View>
        )}
        <Ionicons
          name="chevron-forward"
          size={14}
          color={COLORS.textMuted}
          style={{ marginTop: 2 }}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  rowPressed: {
    backgroundColor: COLORS.surfaceElevated,
  },
  timeCol: {
    width: 48,
    alignItems: 'center',
    marginRight: 10,
  },
  timeText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  ftText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '800',
  },
  liveBadge: {
    backgroundColor: COLORS.coralDim,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  liveText: {
    color: COLORS.coral,
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  codeText: {
    color: COLORS.textMuted,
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
    marginBottom: 2,
  },
  teamName: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
    marginRight: 6,
  },
  scoreText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    minWidth: 16,
    textAlign: 'right',
  },
  scoreLive: {
    color: COLORS.coral,
  },
  previewLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    backgroundColor: COLORS.surfaceSubtle,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 6,
  },
  previewLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    flex: 1,
  },
  previewOdds: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  previewIddaa: {
    color: COLORS.emerald,
    fontWeight: '800',
  },
  noValueHint: {
    color: COLORS.textMuted,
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
    backgroundColor: COLORS.goldDim,
    borderColor: COLORS.goldBorder,
  },
  edgePillEmerald: {
    backgroundColor: COLORS.emeraldDim,
    borderColor: COLORS.emeraldBorder,
  },
  edgePillText: {
    fontSize: 12,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  countText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '700',
    marginTop: 3,
  },
  emptyPill: {
    backgroundColor: COLORS.surfaceSubtle,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  emptyPillText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
});
