import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { getMyForecast } from '../../store/forecasts/forecastApi';
import {
  coverageColor,
  filterItemsByChannels,
  formatMoney,
  formatNumber,
  getChannelNamesFromItems,
  getCoverage,
  getCurrency,
  getDeficitValue,
  getForecastFromResult,
  getForecastItems,
  getForecastValue,
  getId,
  getItemProductId,
  getItemProductName,
  getItemProductNickname,
  getMonthName,
  getPortfolioSummary,
  getTargetUnits,
  getTargetValue,
  months,
  yearChoices,
} from './forecastUtils';

export default function ForecastHomeScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [forecast, setForecast] = useState(null);
  const [selectedChannels, setSelectedChannels] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadForecast = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const result = await getMyForecast(token, { year, month });
      setForecast(getForecastFromResult(result));
    } catch (error) {
      setForecast(null);
      Alert.alert('Forecast failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [month, token, year]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', loadForecast);
    return unsubscribe;
  }, [loadForecast, navigation]);

  const items = useMemo(() => getForecastItems(forecast), [forecast]);
  const channelNames = useMemo(() => getChannelNamesFromItems(items), [items]);
  const filteredItems = useMemo(
    () => filterItemsByChannels(items, selectedChannels),
    [items, selectedChannels],
  );
  const summary = useMemo(
    () => (selectedChannels.length
      ? getPortfolioSummary(null, filteredItems)
      : getPortfolioSummary(forecast, items)),
    [filteredItems, forecast, items, selectedChannels],
  );
  const currency = getCurrency(forecast || items[0] || {});
  const coverage = summary.coverage;
  const overTarget = coverage > 100;

  const toggleChannel = (channelName) => {
    setSelectedChannels((current) => (
      current.includes(channelName)
        ? current.filter((name) => name !== channelName)
        : [...current, channelName]
    ));
  };

  const openProduct = (item) => {
    navigation.navigate('ForecastProductDetails', {
      forecastId: getId(forecast),
      month,
      productId: getItemProductId(item) || getId(item),
      year,
    });
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={loadForecast} />} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.openDrawer()} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="menu" size={26} /></Pressable>
          <Text style={styles.title}>My Forecast</Text>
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
        </View>

        {channelNames.length ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Channels</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choiceRow}>
              <Pressable onPress={() => setSelectedChannels([])} style={[styles.choice, !selectedChannels.length && styles.choiceActive]}>
                <Text style={[styles.choiceText, !selectedChannels.length && styles.choiceTextActive]}>All Channels</Text>
              </Pressable>
              {channelNames.map((channelName) => {
                const selected = selectedChannels.includes(channelName);
                return (
                  <Pressable key={channelName} onPress={() => toggleChannel(channelName)} style={[styles.choice, selected && styles.choiceActive]}>
                    <Text style={[styles.choiceText, selected && styles.choiceTextActive]}>{channelName}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.card}>
          <View style={styles.summaryHeader}>
            <Text style={styles.sectionTitle}>{getMonthName(month)} {year} Summary{selectedChannels.length ? ` · ${selectedChannels.join(', ')}` : ''}</Text>
            {overTarget ? (
              <View style={styles.overBadge}><Text style={styles.overBadgeText}>Over target</Text></View>
            ) : null}
          </View>
          <View style={styles.metricGrid}>
            <Metric label="Monthly Target Value" value={formatMoney(summary.targetValue, currency)} />
            <Metric label="Forecasted Value" value={formatMoney(summary.forecastValue, currency)} />
            <Metric label="Deficit Value" value={formatMoney(summary.deficitValue, currency)} />
            <Metric label="Forecast Coverage" value={`${formatNumber(coverage)}%`} />
          </View>
          <View style={styles.progressBlock}>
            <Text style={styles.progressLabel}>Portfolio Progress</Text>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { backgroundColor: coverageColor(coverage), width: `${Math.min(coverage, 100)}%` }]} />
            </View>
          </View>
          {!overTarget && coverage < 100 && items.length ? (
            <Text style={styles.noteText}>Forecast is below the monthly target. Add account forecasts to close the gap.</Text>
          ) : null}
        </View>

        <Text style={styles.sectionTitle}>Products</Text>
        {filteredItems.map((item) => (
          <ProductCard item={item} key={getItemProductId(item) || getId(item)} onPress={() => openProduct(item)} />
        ))}
        {!loading && !items.length ? (
          <Text style={styles.emptyText}>No target found for this month.</Text>
        ) : null}
        {!loading && items.length && !filteredItems.length ? (
          <Text style={styles.emptyText}>No products for the selected channels.</Text>
        ) : null}
        {!loading && items.length && summary.forecastValue === 0 ? (
          <Text style={styles.emptyText}>No forecast added yet. Tap a product to start forecasting.</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function ProductCard({ item, onPress }) {
  const coverage = getCoverage(item);
  const currency = getCurrency(item);
  const color = coverageColor(coverage);
  const nickname = getItemProductNickname(item);

  return (
    <Pressable onPress={onPress} style={styles.card}>
      <View style={styles.productHeader}>
        <View style={styles.productIcon}>
          <MaterialCommunityIcons color={colors.white} name="pill" size={24} />
        </View>
        <View style={styles.productTitleBlock}>
          <Text numberOfLines={2} style={styles.productName}>{getItemProductName(item)}</Text>
          {nickname && nickname !== '-' ? <Text numberOfLines={1} style={styles.productSub}>{nickname}</Text> : null}
        </View>
        <View style={[styles.coverageBadge, { borderColor: color }]}>
          <Text style={[styles.coverageBadgeText, { color }]}>{formatNumber(coverage)}%</Text>
        </View>
        <Ionicons color={colors.textMuted} name="chevron-forward" size={20} />
      </View>
      <View style={styles.metricGrid}>
        <Metric label="Target Units" value={formatNumber(getTargetUnits(item))} />
        <Metric label="Target Value" value={formatMoney(getTargetValue(item), currency)} />
        <Metric label="Forecasted Value" value={formatMoney(getForecastValue(item), currency)} />
        <Metric label="Deficit Value" value={formatMoney(getDeficitValue(item), currency)} />
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { backgroundColor: color, width: `${Math.min(coverage, 100)}%` }]} />
      </View>
      {coverage > 100 ? (
        <View style={[styles.overBadge, styles.overBadgeSmall]}><Text style={styles.overBadgeText}>Over target</Text></View>
      ) : null}
    </Pressable>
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
  summaryHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  choiceRow: { gap: 8 },
  choice: { borderColor: colors.border, borderRadius: 18, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7 },
  choiceActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  choiceText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800' },
  choiceTextActive: { color: colors.white },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { backgroundColor: colors.surfaceSoft, borderRadius: 8, flexBasis: '48%', flexGrow: 1, gap: 4, padding: 10 },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  progressBlock: { gap: 5 },
  progressLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '900' },
  progressTrack: { backgroundColor: '#d9dce3', borderRadius: 8, height: 8, overflow: 'hidden' },
  progressFill: { borderRadius: 8, height: 8 },
  noteText: { color: colors.warning, fontSize: scaleFont(12), fontWeight: '800' },
  overBadge: { backgroundColor: '#eafaf1', borderColor: '#8bd7ad', borderRadius: 9, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 5 },
  overBadgeSmall: { alignSelf: 'flex-start' },
  overBadgeText: { color: '#20a66a', fontSize: scaleFont(11), fontWeight: '900' },
  productHeader: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  productIcon: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: 10, height: 48, justifyContent: 'center', width: 48 },
  productTitleBlock: { flex: 1, gap: 3 },
  productName: { color: colors.textPrimary, fontSize: scaleFont(15), fontWeight: '900' },
  productSub: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  coverageBadge: { borderRadius: 9, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 5 },
  coverageBadgeText: { fontSize: scaleFont(13), fontWeight: '900' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center' },
});
