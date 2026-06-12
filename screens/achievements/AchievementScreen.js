import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { getMyAchievement, getTeamAchievement } from '../../store/achievements/achievementApi';
import {
  MONTH_NAMES,
  achievementTheme,
  formatMoney,
  formatNumber,
  formatPct,
} from './achievementUtils';

const yearChoices = (currentYear) => [currentYear - 1, currentYear, currentYear + 1];

export default function AchievementScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const manager = canManageStructure(userDetails?.user);
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [view, setView] = useState('monthly'); // 'monthly' | 'ytd'
  const [repFilter, setRepFilter] = useState('');
  const [repOptions, setRepOptions] = useState([]);
  const [channelFilters, setChannelFilters] = useState([]);
  const [channelOptions, setChannelOptions] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadAchievement = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const params = { year, month };
      if (manager && repFilter) params.userId = repFilter;
      if (channelFilters.length) params.channelIds = channelFilters.join(',');
      const result = manager
        ? await getTeamAchievement(token, params)
        : await getMyAchievement(token, params);
      const next = result?.data || null;
      setData(next);
      if (manager && !repFilter && Array.isArray(next?.reps)) {
        setRepOptions(next.reps.map((rep) => ({ label: rep.userName, value: String(rep.userId) })));
      }
      if (!channelFilters.length && Array.isArray(next?.products)) {
        const byId = new Map();
        next.products.forEach((product) => (product.channels || []).forEach((channel) => {
          byId.set(String(channel.channelId), channel.channelName || 'Channel');
        }));
        setChannelOptions([...byId.entries()].map(([value, label]) => ({ value, label }))
          .sort((left, right) => left.label.localeCompare(right.label)));
      }
    } catch (error) {
      setData(null);
      Alert.alert('Achievement failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [channelFilters, manager, month, repFilter, token, year]);

  useEffect(() => { loadAchievement(); }, [loadAchievement]);

  const toggleChannel = (value) => {
    setChannelFilters((current) => (
      current.includes(value) ? current.filter((entry) => entry !== value) : [...current, value]
    ));
  };

  const cards = data?.summaryCards || {};
  const products = useMemo(() => data?.products || [], [data]);
  const reps = useMemo(() => data?.reps || [], [data]);
  const isYtd = view === 'ytd';
  const prefix = isYtd ? 'ytd' : 'monthly';
  const monthName = MONTH_NAMES[month - 1];
  const periodLabel = isYtd ? `YTD (Jan–${monthName})` : `${monthName} ${year}`;
  const totalPct = cards[`${prefix}AchievementPercentage`] || 0;
  const totalTheme = achievementTheme(totalPct);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAchievement} />} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.openDrawer()} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="menu" size={26} /></Pressable>
          <Text style={styles.title}>{manager ? 'Team Achievement' : 'My Achievement'}</Text>
          <View style={styles.headerIcon} />
        </View>

        {/* Period */}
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
            {MONTH_NAMES.map((label, index) => {
              const selected = month === index + 1;
              return (
                <Pressable key={label} onPress={() => setMonth(index + 1)} style={[styles.choice, selected && styles.choiceActive]}>
                  <Text style={[styles.choiceText, selected && styles.choiceTextActive]}>{label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          {channelOptions.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choiceRow}>
              <Pressable onPress={() => setChannelFilters([])} style={[styles.choice, !channelFilters.length && styles.choiceActive]}>
                <Text style={[styles.choiceText, !channelFilters.length && styles.choiceTextActive]}>All Channels</Text>
              </Pressable>
              {channelOptions.map((option) => {
                const selected = channelFilters.includes(option.value);
                return (
                  <Pressable key={option.value} onPress={() => toggleChannel(option.value)} style={[styles.choice, selected && styles.choiceActive]}>
                    <Text style={[styles.choiceText, selected && styles.choiceTextActive]}>{option.label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
          {manager && repOptions.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choiceRow}>
              <Pressable onPress={() => setRepFilter('')} style={[styles.choice, !repFilter && styles.choiceActive]}>
                <Text style={[styles.choiceText, !repFilter && styles.choiceTextActive]}>All Reps</Text>
              </Pressable>
              {repOptions.map((option) => {
                const selected = repFilter === option.value;
                return (
                  <Pressable key={option.value} onPress={() => setRepFilter(option.value)} style={[styles.choice, selected && styles.choiceActive]}>
                    <Text style={[styles.choiceText, selected && styles.choiceTextActive]}>{option.label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
        </View>

        {/* Monthly / YTD toggle */}
        <View style={styles.segment}>
          {[{ key: 'monthly', label: 'Monthly' }, { key: 'ytd', label: 'YTD' }].map((option) => {
            const active = view === option.key;
            return (
              <Pressable key={option.key} onPress={() => setView(option.key)} style={[styles.segmentBtn, active && styles.segmentBtnActive]}>
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Summary */}
        <View style={styles.card}>
          <View style={styles.summaryHeader}>
            <Text style={styles.sectionTitle}>{periodLabel}</Text>
            <View style={[styles.pill, { backgroundColor: totalTheme.bg }]}>
              <Text style={[styles.pillText, { color: totalTheme.fg }]}>{totalTheme.label}</Text>
            </View>
          </View>
          <View style={styles.metricGrid}>
            <Metric label="Target" value={formatMoney(cards[`${prefix}TargetValue`])} />
            <Metric label="Sales" value={formatMoney(cards[`${prefix}SalesValue`])} />
            <Metric label="Achievement" value={formatPct(totalPct)} />
            <Metric label="Gap" value={formatMoney(cards[`${prefix}GapValue`])} />
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { backgroundColor: totalTheme.bar, width: `${Math.min(totalPct, 100)}%` }]} />
          </View>
          <Text style={styles.metaText}>
            Units: {formatNumber(cards[`${prefix}SalesUnits`])} of {formatNumber(cards[`${prefix}TargetUnits`])} ({formatPct(cards[`${prefix}UnitsAchievementPercentage`])})
          </Text>
        </View>

        {/* Products */}
        <Text style={styles.sectionTitle}>Products</Text>
        {products.map((product) => {
          const pct = product[`${prefix}AchievementPercentage`] || 0;
          const theme = achievementTheme(pct);
          return (
            <Pressable
              key={String(product.productId)}
              onPress={() => navigation.navigate('AchievementProductDetails', { month, product, year })}
              style={styles.card}
            >
              <View style={styles.summaryHeader}>
                <Text numberOfLines={1} style={styles.productName}>{product.productNickname || product.productName}</Text>
                <View style={styles.rowEnd}>
                  <View style={[styles.pill, { backgroundColor: theme.bg }]}>
                    <Text style={[styles.pillText, { color: theme.fg }]}>{formatPct(pct)}</Text>
                  </View>
                  <Ionicons color={colors.textMuted} name="chevron-forward" size={18} />
                </View>
              </View>
              <View style={styles.metricGrid}>
                <Metric label="Target Units" value={formatNumber(product[`${prefix}TargetUnits`])} />
                <Metric label="Sales Units" value={formatNumber(product[`${prefix}SalesUnits`])} />
                <Metric label="Target Value" value={formatMoney(product[`${prefix}TargetValue`])} />
                <Metric label="Gap" value={formatMoney(product[`${prefix}GapValue`])} />
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { backgroundColor: theme.bar, width: `${Math.min(pct, 100)}%` }]} />
              </View>
            </Pressable>
          );
        })}
        {!loading && !products.length ? (
          <Text style={styles.emptyText}>No target found for this month.</Text>
        ) : null}

        {/* Rep comparison (manager, all reps) */}
        {manager && !repFilter && reps.length ? (
          <>
            <Text style={styles.sectionTitle}>Representatives</Text>
            {reps.map((rep) => {
              const pct = rep[`${prefix}AchievementPercentage`] || 0;
              const theme = achievementTheme(pct);
              return (
                <View key={String(rep.userId)} style={styles.repRow}>
                  <View style={styles.summaryHeader}>
                    <Text numberOfLines={1} style={styles.productName}>{rep.userName}</Text>
                    <View style={[styles.pill, { backgroundColor: theme.bg }]}>
                      <Text style={[styles.pillText, { color: theme.fg }]}>{formatPct(pct)}</Text>
                    </View>
                  </View>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { backgroundColor: theme.bar, width: `${Math.min(pct, 100)}%` }]} />
                  </View>
                  <Text style={styles.metaText}>
                    {formatMoney(rep[`${prefix}SalesValue`])} of {formatMoney(rep[`${prefix}TargetValue`])} · Gap {formatMoney(rep[`${prefix}GapValue`])}
                  </Text>
                </View>
              );
            })}
          </>
        ) : null}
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
  segment: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 10, borderWidth: 1, flexDirection: 'row', padding: 3 },
  segmentBtn: { alignItems: 'center', borderRadius: 8, flex: 1, paddingVertical: 10 },
  segmentBtnActive: { backgroundColor: colors.primary },
  segmentText: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  segmentTextActive: { color: colors.white },
  summaryHeader: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'space-between' },
  rowEnd: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { backgroundColor: colors.surfaceSoft, borderRadius: 8, flexBasis: '48%', flexGrow: 1, gap: 4, padding: 10 },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  progressTrack: { backgroundColor: '#d9dce3', borderRadius: 8, height: 8, overflow: 'hidden' },
  progressFill: { borderRadius: 8, height: 8 },
  metaText: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  productName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(14), fontWeight: '900' },
  pill: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: scaleFont(11), fontWeight: '900' },
  repRow: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 8, padding: 12 },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center' },
});
