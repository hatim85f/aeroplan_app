import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import {
  MONTH_NAMES,
  achievementTheme,
  formatMoney,
  formatNumber,
  formatPct,
} from './achievementUtils';

function PeriodBlock({ label, targetUnits, salesUnits, unitsPct, targetValue, salesValue, valuePct, gapValue }) {
  const theme = achievementTheme(valuePct);
  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <Text style={styles.sectionTitle}>{label}</Text>
        <View style={[styles.pill, { backgroundColor: theme.bg }]}>
          <Text style={[styles.pillText, { color: theme.fg }]}>{theme.label}</Text>
        </View>
      </View>
      <View style={styles.metricGrid}>
        <Metric label="Target Value" value={formatMoney(targetValue)} />
        <Metric label="Sales Value" value={formatMoney(salesValue)} />
        <Metric label="Achievement" value={formatPct(valuePct)} />
        <Metric label="Gap" value={formatMoney(gapValue)} />
        <Metric label="Target Units" value={formatNumber(targetUnits)} />
        <Metric label="Sales Units" value={`${formatNumber(salesUnits)} (${formatPct(unitsPct)})`} />
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { backgroundColor: theme.bar, width: `${Math.min(valuePct || 0, 100)}%` }]} />
      </View>
    </View>
  );
}

function Metric({ label, value }) {
  return <View style={styles.metric}><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}</Text></View>;
}

export default function AchievementProductDetailsScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { month, product, year } = route.params || {};
  const monthName = MONTH_NAMES[Number(month) - 1];
  const channels = product?.channels || [];

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.headerIcon}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
          </Pressable>
          <View style={styles.headerCopy}>
            <Text numberOfLines={1} style={styles.title}>{product?.productNickname || product?.productName || 'Product'}</Text>
            <Text style={styles.subtitle}>Achievement · {monthName} {year}</Text>
          </View>
          <View style={styles.headerIcon} />
        </View>

        {product ? (
          <>
            <PeriodBlock
              label={`${monthName} ${year}`}
              targetUnits={product.monthlyTargetUnits}
              salesUnits={product.monthlySalesUnits}
              unitsPct={product.monthlyUnitsAchievementPercentage}
              targetValue={product.monthlyTargetValue}
              salesValue={product.monthlySalesValue}
              valuePct={product.monthlyAchievementPercentage}
              gapValue={product.monthlyGapValue}
            />
            <PeriodBlock
              label={`YTD (Jan–${monthName})`}
              targetUnits={product.ytdTargetUnits}
              salesUnits={product.ytdSalesUnits}
              unitsPct={product.ytdUnitsAchievementPercentage}
              targetValue={product.ytdTargetValue}
              salesValue={product.ytdSalesValue}
              valuePct={product.ytdAchievementPercentage}
              gapValue={product.ytdGapValue}
            />

            <Text style={styles.sectionTitle}>Channels</Text>
            {channels.map((channel) => {
              const monthlyTheme = achievementTheme(channel.monthlyAchievementPercentage);
              const ytdTheme = achievementTheme(channel.ytdAchievementPercentage);
              return (
                <View key={String(channel.channelId)} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.channelName}>{channel.channelName}</Text>
                    <Text style={styles.channelBasis}>{channel.targetValueBasis} · {channel.targetCurrency}</Text>
                  </View>

                  <View style={styles.channelPeriod}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.channelPeriodLabel}>Monthly</Text>
                      <Text style={[styles.channelPct, { color: monthlyTheme.fg }]}>{formatPct(channel.monthlyAchievementPercentage)}</Text>
                    </View>
                    <View style={styles.progressTrack}>
                      <View style={[styles.progressFill, { backgroundColor: monthlyTheme.bar, width: `${Math.min(channel.monthlyAchievementPercentage || 0, 100)}%` }]} />
                    </View>
                    <Text style={styles.metaText}>
                      {formatMoney(channel.monthlySalesValue)} of {formatMoney(channel.monthlyTargetValue)} · Gap {formatMoney(channel.monthlyGapValue)}
                    </Text>
                  </View>

                  <View style={styles.channelPeriod}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.channelPeriodLabel}>YTD</Text>
                      <Text style={[styles.channelPct, { color: ytdTheme.fg }]}>{formatPct(channel.ytdAchievementPercentage)}</Text>
                    </View>
                    <View style={styles.progressTrack}>
                      <View style={[styles.progressFill, { backgroundColor: ytdTheme.bar, width: `${Math.min(channel.ytdAchievementPercentage || 0, 100)}%` }]} />
                    </View>
                    <Text style={styles.metaText}>
                      {formatMoney(channel.ytdSalesValue)} of {formatMoney(channel.ytdTargetValue)} · Gap {formatMoney(channel.ytdGapValue)}
                    </Text>
                  </View>
                </View>
              );
            })}
            {!channels.length ? <Text style={styles.emptyText}>No channels found for this product.</Text> : null}
          </>
        ) : (
          <Text style={styles.emptyText}>No target found for this month.</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  headerCopy: { alignItems: 'center', flex: 1, gap: 2 },
  title: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  subtitle: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 11, padding: 14 },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  rowBetween: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'space-between' },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { backgroundColor: colors.surfaceSoft, borderRadius: 8, flexBasis: '48%', flexGrow: 1, gap: 4, padding: 10 },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  progressTrack: { backgroundColor: '#d9dce3', borderRadius: 8, height: 8, overflow: 'hidden' },
  progressFill: { borderRadius: 8, height: 8 },
  metaText: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  pill: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: scaleFont(10), fontWeight: '900' },
  channelName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(14), fontWeight: '900' },
  channelBasis: { color: colors.textMuted, fontSize: scaleFont(10), fontWeight: '800' },
  channelPeriod: { gap: 5 },
  channelPeriodLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '900', textTransform: 'uppercase' },
  channelPct: { fontSize: scaleFont(13), fontWeight: '900' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center' },
});
