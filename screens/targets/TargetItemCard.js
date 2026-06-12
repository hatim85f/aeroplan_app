import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';
import { formatMoney, formatNumber } from './targetUtils';
import { formatGroupedMoney } from './targetDashboardUtils';

const overallAchievement = 68;
const achievementByChannel = {
  direct: 78,
  institution: 50,
  upp: 60,
};

const channelStyles = {
  direct: { bg: '#f0fbf6', fg: '#20a66a', icon: 'person-outline' },
  institution: { bg: '#f7f2ff', fg: '#7c3aed', icon: 'business-outline' },
  upp: { bg: '#f2f7ff', fg: colors.primary, icon: 'cart-outline' },
};

export default function TargetItemCard({ group, onPress, useMonthValues }) {
  const totalValues = useMonthValues ? group.monthValuesByCurrency : group.valuesByCurrency;
  const content = (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.productIcon}>
          <MaterialCommunityIcons color={colors.white} name="pill" size={26} />
        </View>
        <View style={styles.titleBlock}>
          <Text numberOfLines={2} style={styles.productName}>{group.productName}</Text>
          {group.productNickname && group.productNickname !== '-' ? (
            <Text numberOfLines={1} style={styles.productSub}>{group.productNickname}</Text>
          ) : null}
        </View>
        <View style={styles.overallBadge}>
          <Text style={styles.overallBadgeText}>{overallAchievement}%</Text>
        </View>
      </View>
      <Text style={styles.overallLabel}>Overall Achievement</Text>

      <View style={styles.channels}>
        {group.channelRows.map((row) => {
          const key = normalizeChannel(row.channelName);
          const theme = channelStyles[key] || { bg: '#f8fafc', fg: colors.textPrimary, icon: 'layers-outline' };
          const units = useMonthValues ? row.monthUnits : row.units;
          const value = useMonthValues ? row.monthValue : row.value;
          const achievement = achievementByChannel[key] ?? overallAchievement;

          return (
            <View key={row.channelName} style={[styles.channelRow, { backgroundColor: theme.bg }]}>
              <View style={styles.channelIcon}>
                <Ionicons color={theme.fg} name={theme.icon} size={23} />
              </View>
              <View style={styles.channelMetrics}>
                <Text style={[styles.channelName, { color: theme.fg }]}>{row.channelName}</Text>
                <View style={styles.metricPair}>
                  <Metric label="Units" value={formatNumber(units)} />
                  <Metric label="Value" value={formatMoney(value, row.currency)} />
                </View>
              </View>
              <Achievement color={theme.fg} value={achievement} />
            </View>
          );
        })}
      </View>

      <View style={styles.totalRow}>
        <View style={styles.totalCopy}>
          <Text style={styles.totalLabel}>Total Target Value</Text>
          <Text style={styles.totalValue}>{formatGroupedMoney(totalValues)}</Text>
        </View>
        <Achievement color="#20a66a" compact value={overallAchievement} />
      </View>
    </View>
  );

  if (!onPress) return content;
  return <Pressable onPress={onPress}>{content}</Pressable>;
}

function Metric({ label, value }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

function Achievement({ color, compact, value }) {
  return (
    <View style={compact ? styles.achievementCompact : styles.achievement}>
      <Text style={styles.achievementLabel}>{compact ? 'Overall Achievement' : 'Achievement'}</Text>
      <Text style={[styles.achievementValue, { color }]}>{value}%</Text>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { backgroundColor: color, width: `${Math.min(value, 100)}%` }]} />
      </View>
    </View>
  );
}

function normalizeChannel(value = '') {
  const normalized = String(value).trim().toLowerCase();
  if (normalized.includes('direct')) return 'direct';
  if (normalized.includes('institution')) return 'institution';
  if (normalized.includes('upp')) return 'upp';
  return normalized;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 12,
    padding: 14,
    shadowColor: '#0f172a',
    shadowOpacity: 0.08,
    shadowRadius: 10,
  },
  header: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  productIcon: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: 10, height: 56, justifyContent: 'center', width: 56 },
  titleBlock: { flex: 1, gap: 4 },
  productName: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  productSub: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  overallBadge: { backgroundColor: '#eafaf1', borderColor: '#8bd7ad', borderRadius: 9, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 7 },
  overallBadgeText: { color: '#20a66a', fontSize: scaleFont(15), fontWeight: '900' },
  overallLabel: { alignSelf: 'flex-end', color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '900', marginTop: -8 },
  channels: { gap: 9 },
  channelRow: { alignItems: 'center', borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: 10, padding: 12 },
  channelIcon: { alignItems: 'center', width: 30 },
  channelMetrics: { flex: 1, gap: 6 },
  channelName: { fontSize: scaleFont(14), fontWeight: '900' },
  metricPair: { flexDirection: 'row', gap: 12 },
  metric: { flex: 1, gap: 2 },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  achievement: { flex: 1, gap: 5, maxWidth: 160 },
  achievementCompact: { flex: 1, gap: 5, maxWidth: 260 },
  achievementLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '900' },
  achievementValue: { fontSize: scaleFont(15), fontWeight: '900' },
  progressTrack: { backgroundColor: '#d9dce3', borderRadius: 8, height: 8, overflow: 'hidden' },
  progressFill: { borderRadius: 8, height: 8 },
  totalRow: { alignItems: 'center', backgroundColor: '#f8fbff', borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: 12, padding: 12 },
  totalCopy: { flex: 1, gap: 4 },
  totalLabel: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  totalValue: { color: colors.primary, fontSize: scaleFont(17), fontWeight: '900' },
});
