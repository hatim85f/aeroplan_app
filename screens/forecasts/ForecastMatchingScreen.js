import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { getForecastMatching } from '../../store/forecasts/forecastApi';
import {
  coverageColor,
  formatMoney,
  formatNumber,
  getMonthName,
  matchStatusTheme,
  months,
  yearChoices,
} from './forecastUtils';

const statusFilters = ['all', 'matched', 'over', 'under', 'missed'];

export default function ForecastMatchingScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const role = String(userDetails?.user?.role || '').toLowerCase();
  const manager = ['admin', 'manager', 'senior_manager'].includes(role);
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [repFilter, setRepFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadMatching = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const result = await getForecastMatching(token, { year, month });
      setData(result?.data || null);
    } catch (error) {
      setData(null);
      Alert.alert('Forecast matching failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [month, token, year]);

  useEffect(() => { loadMatching(); }, [loadMatching]);

  const reps = useMemo(() => data?.reps || [], [data]);
  const selectedRep = useMemo(
    () => (repFilter ? reps.find((rep) => String(rep.userId) === repFilter) || null : null),
    [repFilter, reps],
  );

  const summary = selectedRep ? selectedRep.summary : data?.summary || null;
  const products = selectedRep ? selectedRep.products : data?.products || [];
  const accounts = useMemo(() => {
    const source = selectedRep
      ? selectedRep.accounts.map((row) => ({ ...row, userName: selectedRep.userName }))
      : reps.flatMap((rep) => rep.accounts.map((row) => ({ ...row, userName: rep.userName })));
    if (statusFilter === 'all') return source;
    return source.filter((row) => row.matchStatus === statusFilter);
  }, [reps, selectedRep, statusFilter]);

  const counts = summary?.accountStatusCounts || { matched: 0, over: 0, under: 0, missed: 0 };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={loadMatching} />} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.openDrawer()} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="menu" size={26} /></Pressable>
          <Text style={styles.title}>Forecast vs Sales</Text>
          <View style={styles.headerIcon} />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Period</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choiceRow}>
            {yearChoices(now.getFullYear()).map((option) => {
              const selected = year === option;
              return (
                <Pressable key={option} onPress={() => setYear(option)} style={[styles.choice, selected && styles.choiceActive]}>
                  <Text style={[styles.choiceText, selected && styles.choiceTextActive]}>{option}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choiceRow}>
            {months.map((option) => {
              const selected = month === option.month;
              return (
                <Pressable key={option.month} onPress={() => setMonth(option.month)} style={[styles.choice, selected && styles.choiceActive]}>
                  <Text style={[styles.choiceText, selected && styles.choiceTextActive]}>{option.monthName}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          {manager && reps.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choiceRow}>
              <Pressable onPress={() => setRepFilter('')} style={[styles.choice, !repFilter && styles.choiceActive]}>
                <Text style={[styles.choiceText, !repFilter && styles.choiceTextActive]}>All Reps</Text>
              </Pressable>
              {reps.map((rep) => {
                const selected = repFilter === String(rep.userId);
                return (
                  <Pressable key={String(rep.userId)} onPress={() => setRepFilter(String(rep.userId))} style={[styles.choice, selected && styles.choiceActive]}>
                    <Text style={[styles.choiceText, selected && styles.choiceTextActive]}>{rep.userName || 'Rep'}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{getMonthName(month)} {year} Match Summary</Text>
          <View style={styles.metricGrid}>
            <Metric label="Forecasted Value" value={formatMoney(summary?.forecastValue)} />
            <Metric label="Actual Sales Value" value={formatMoney(summary?.salesValue)} />
            <Metric label="Value Match" value={`${formatNumber(summary?.valueAchievementPercentage)}%`} />
            <Metric label="Units Match" value={`${formatNumber(summary?.unitsAchievementPercentage)}%`} />
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { backgroundColor: coverageColor(summary?.valueAchievementPercentage || 0), width: `${Math.min(summary?.valueAchievementPercentage || 0, 100)}%` }]} />
          </View>
        </View>

        <Text style={styles.sectionTitle}>Products</Text>
        {products.map((product) => {
          const theme = matchStatusTheme(product.matchStatus);
          return (
            <View key={String(product.productId)} style={styles.card}>
              <View style={styles.rowHeader}>
                <Text numberOfLines={1} style={styles.rowName}>{product.productNickname || product.productName}</Text>
                <View style={[styles.pill, { backgroundColor: theme.bg }]}>
                  <Text style={[styles.pillText, { color: theme.fg }]}>{theme.label}</Text>
                </View>
              </View>
              <View style={styles.metricGrid}>
                <Metric label="Forecast Units" value={formatNumber(product.forecastUnits)} />
                <Metric label="Sales Units" value={`${formatNumber(product.salesUnits)} (${formatNumber(product.unitsAchievementPercentage)}%)`} />
                <Metric label="Forecast Value" value={formatMoney(product.forecastValue)} />
                <Metric label="Sales Value" value={`${formatMoney(product.salesValue)} (${formatNumber(product.valueAchievementPercentage)}%)`} />
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { backgroundColor: coverageColor(product.valueAchievementPercentage), width: `${Math.min(product.valueAchievementPercentage, 100)}%` }]} />
              </View>
            </View>
          );
        })}
        {!loading && !products.length ? <Text style={styles.emptyText}>No forecast found for this month.</Text> : null}

        <Text style={styles.sectionTitle}>Account Forecasts</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choiceRow}>
          {statusFilters.map((status) => {
            const selected = statusFilter === status;
            const label = status === 'all'
              ? `All (${counts.matched + counts.over + counts.under + counts.missed})`
              : `${matchStatusTheme(status).label} (${counts[status] || 0})`;
            return (
              <Pressable key={status} onPress={() => setStatusFilter(status)} style={[styles.choice, selected && styles.choiceActive]}>
                <Text style={[styles.choiceText, selected && styles.choiceTextActive]}>{label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {accounts.map((row) => {
          const theme = matchStatusTheme(row.matchStatus);
          return (
            <View key={String(row.accountForecastId || `${row.accountId}-${row.productId}-${row.channelId}`)} style={[styles.accountRow, { borderLeftColor: theme.fg }]}>
              <View style={styles.rowHeader}>
                <Text numberOfLines={1} style={styles.rowName}>{row.accountName}</Text>
                <View style={[styles.pill, { backgroundColor: theme.bg }]}>
                  <Text style={[styles.pillText, { color: theme.fg }]}>{theme.label}</Text>
                </View>
              </View>
              <Text style={styles.accountMeta}>
                {row.productNickname || row.productName} · {row.channelName}{manager && !selectedRep ? ` · ${row.userName}` : ''}
              </Text>
              <Text style={styles.accountNumbers}>
                {row.inputType === 'value'
                  ? `Forecast ${formatMoney(row.forecastValue)} → Sold ${formatMoney(row.salesValue)}`
                  : `Forecast ${formatNumber(row.forecastQuantity)} u → Sold ${formatNumber(row.salesQuantity)} u`}
                {'  ·  '}{formatNumber(row.achievementPercentage)}%
              </Text>
            </View>
          );
        })}
        {!loading && !accounts.length ? <Text style={styles.emptyText}>No forecast added yet.</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Metric({ label, value }) {
  return <View style={styles.metric}><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 12, padding: 14 },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  choiceRow: { gap: 8 },
  choice: { borderColor: colors.border, borderRadius: 18, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7 },
  choiceActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  choiceText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800' },
  choiceTextActive: { color: colors.white },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { backgroundColor: colors.surfaceSoft, borderRadius: 8, flexBasis: '48%', flexGrow: 1, gap: 4, padding: 10 },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  progressTrack: { backgroundColor: '#d9dce3', borderRadius: 8, height: 8, overflow: 'hidden' },
  progressFill: { borderRadius: 8, height: 8 },
  rowHeader: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'space-between' },
  rowName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(14), fontWeight: '900' },
  pill: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: scaleFont(10), fontWeight: '900' },
  accountRow: { backgroundColor: colors.white, borderColor: colors.border, borderLeftWidth: 4, borderRadius: 8, borderWidth: 1, gap: 5, padding: 12 },
  accountMeta: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  accountNumbers: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center' },
});
