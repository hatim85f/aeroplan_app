import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { getForecastById, getTeamForecasts, updateForecastStatus } from '../../store/forecasts/forecastApi';
import {
  coverageColor,
  filterItemsByChannels,
  forecastStatusTheme,
  formatMoney,
  formatNumber,
  getChannelNamesFromItems,
  getCoverage,
  getCurrency,
  getForecastItems,
  getForecastStatus,
  getForecastUserName,
  getForecastValue,
  getItemProductId,
  getItemProductName,
  getMonthName,
  getPortfolioSummary,
  getTargetValue,
  getTeamForecastId,
  getTeamForecastList,
  months,
  summarizeByChannel,
  summarizeByProduct,
  yearChoices,
} from './forecastUtils';

export default function ForecastTeamScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [forecasts, setForecasts] = useState([]);
  const [teamData, setTeamData] = useState(null);
  const [detailsById, setDetailsById] = useState({});
  const [selectedChannels, setSelectedChannels] = useState([]);
  const [expandedId, setExpandedId] = useState('');
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState('');

  const loadForecasts = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const result = await getTeamForecasts(token, { year, month });
      setTeamData(result?.data || null);
      setForecasts(getTeamForecastList(result));
      setDetailsById({});
    } catch (error) {
      setTeamData(null);
      setForecasts([]);
      Alert.alert('Team forecasts failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [month, token, year]);

  useEffect(() => { loadForecasts(); }, [loadForecasts]);

  useEffect(() => {
    if (!token || !forecasts.length) return;
    const missing = forecasts
      .map((forecast) => getTeamForecastId(forecast))
      .filter((forecastId) => forecastId && !detailsById[forecastId]);
    if (!missing.length) return;

    Promise.all(
      missing.map((forecastId) =>
        getForecastById(token, forecastId)
          .then((result) => [forecastId, result?.data || result])
          .catch(() => null),
      ),
    ).then((entries) => {
      const loaded = entries.filter(Boolean);
      if (!loaded.length) return;
      setDetailsById((current) => ({ ...current, ...Object.fromEntries(loaded) }));
    });
  }, [detailsById, forecasts, token]);

  const channelNames = useMemo(
    () => getChannelNamesFromItems(Object.values(detailsById).flatMap((detail) => getForecastItems(detail))),
    [detailsById],
  );

  const repRows = useMemo(
    () => forecasts.map((forecast) => {
      const forecastId = getTeamForecastId(forecast);
      const detail = detailsById[forecastId];
      const baseItems = getForecastItems(detail || forecast);
      const filtering = selectedChannels.length > 0 && Boolean(detail);
      const items = filtering ? filterItemsByChannels(baseItems, selectedChannels) : baseItems;
      const summary = filtering
        ? getPortfolioSummary(null, items)
        : getPortfolioSummary(forecast, baseItems);
      return { forecast, forecastId, items, summary };
    }),
    [detailsById, forecasts, selectedChannels],
  );

  const toggleChannel = (channelName) => {
    setSelectedChannels((current) => (
      current.includes(channelName)
        ? current.filter((name) => name !== channelName)
        : [...current, channelName]
    ));
  };

  const teamTotals = useMemo(() => {
    if (selectedChannels.length) {
      const totals = repRows.reduce(
        (acc, row) => {
          acc.targetValue += row.summary.targetValue;
          acc.forecastValue += row.summary.forecastValue;
          return acc;
        },
        { targetValue: 0, forecastValue: 0 },
      );
      return {
        ...totals,
        deficitValue: Math.max(totals.targetValue - totals.forecastValue, 0),
        coverage: totals.targetValue > 0 ? (totals.forecastValue / totals.targetValue) * 100 : 0,
      };
    }
    if (teamData?.totalMonthlyTargetValue !== undefined) {
      return {
        targetValue: Number(teamData.totalMonthlyTargetValue) || 0,
        forecastValue: Number(teamData.totalForecastValue) || 0,
        deficitValue: Number(teamData.totalDeficitValue) || 0,
        coverage: Number(teamData.totalCoveragePercentage) || 0,
      };
    }
    const totals = forecasts.reduce(
      (acc, forecast) => {
        const summary = getPortfolioSummary(forecast, getForecastItems(forecast));
        acc.targetValue += summary.targetValue;
        acc.forecastValue += summary.forecastValue;
        return acc;
      },
      { targetValue: 0, forecastValue: 0 },
    );
    return {
      ...totals,
      deficitValue: Math.max(totals.targetValue - totals.forecastValue, 0),
      coverage: totals.targetValue > 0 ? (totals.forecastValue / totals.targetValue) * 100 : 0,
    };
  }, [forecasts, repRows, selectedChannels, teamData]);

  const currency = getCurrency(forecasts[0] || {});

  const channelAnalysis = useMemo(
    () => summarizeByChannel(Object.values(detailsById).flatMap((detail) => getForecastItems(detail))),
    [detailsById],
  );

  const productAnalysis = useMemo(
    () => summarizeByProduct(repRows.flatMap((row) => row.items)),
    [repRows],
  );

  const toggleExpand = async (forecastId) => {
    if (expandedId === forecastId) {
      setExpandedId('');
      return;
    }
    setExpandedId(forecastId);
    if (!detailsById[forecastId]) {
      try {
        const result = await getForecastById(token, forecastId);
        const detail = result?.data || result;
        setDetailsById((current) => ({ ...current, [forecastId]: detail }));
      } catch (error) {
        // Fall back to the team summary items if the detail fetch fails.
      }
    }
  };

  const changeStatus = (forecast, status) => {
    const repName = getForecastUserName(forecast);
    const accepting = status === 'reviewed';
    const verb = accepting ? 'Accept' : 'Reject';
    const detail = accepting
      ? `Mark ${repName}'s forecast as reviewed?`
      : `Send ${repName}'s forecast back to draft for rework?`;
    Alert.alert(`${verb} forecast`, detail, [
      { style: 'cancel', text: 'Cancel' },
      {
        onPress: async () => {
          try {
            setSavingId(getTeamForecastId(forecast));
            await updateForecastStatus(token, getTeamForecastId(forecast), { status });
            await loadForecasts();
          } catch (error) {
            Alert.alert(`${verb} failed`, error.message);
          } finally {
            setSavingId('');
          }
        },
        style: accepting ? 'default' : 'destructive',
        text: verb,
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={loadForecasts} />} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.openDrawer()} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="menu" size={26} /></Pressable>
          <Text style={styles.title}>Team Forecasts</Text>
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
          <Text style={styles.sectionTitle}>{getMonthName(month)} {year} Team Summary{selectedChannels.length ? ` · ${selectedChannels.join(', ')}` : ''}</Text>
          <View style={styles.metricGrid}>
            <Metric label="Team Target Value" value={formatMoney(teamTotals.targetValue, currency)} />
            <Metric label="Forecasted Value" value={formatMoney(teamTotals.forecastValue, currency)} />
            <Metric label="Deficit Value" value={formatMoney(teamTotals.deficitValue, currency)} />
            <Metric label="Coverage" value={`${formatNumber(teamTotals.coverage)}%`} />
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { backgroundColor: coverageColor(teamTotals.coverage), width: `${Math.min(teamTotals.coverage, 100)}%` }]} />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Forecast by Sales Channel</Text>
          {channelAnalysis.map((row) => (
            <AnalysisRow currency={currency} key={row.name} row={row} />
          ))}
          {!channelAnalysis.length ? (
            <Text style={styles.emptyText}>{forecasts.length ? 'Loading channel data…' : 'No data for this month.'}</Text>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Forecast by Product</Text>
          {productAnalysis.map((row) => (
            <AnalysisRow currency={currency} key={row.name} row={row} />
          ))}
          {!productAnalysis.length ? <Text style={styles.emptyText}>No data for this month.</Text> : null}
        </View>

        <Text style={styles.sectionTitle}>Representatives</Text>
        {repRows.map(({ forecast, forecastId, items, summary }) => {
          const status = getForecastStatus(forecast);
          const statusTheme = forecastStatusTheme(status);
          const expanded = expandedId === forecastId;
          const saving = savingId === forecastId;
          const repCurrency = getCurrency(forecast);

          return (
            <View key={forecastId} style={styles.card}>
              <Pressable onPress={() => toggleExpand(forecastId)} style={styles.repHeader}>
                <View style={styles.repCopy}>
                  <Text style={styles.repName}>{getForecastUserName(forecast)}</Text>
                  <View style={[styles.statusPill, { backgroundColor: statusTheme.bg }]}>
                    <Text style={[styles.statusPillText, { color: statusTheme.fg }]}>{status}</Text>
                  </View>
                </View>
                <Ionicons color={colors.textMuted} name={expanded ? 'chevron-up' : 'chevron-down'} size={20} />
              </Pressable>

              <View style={styles.metricGrid}>
                <Metric label="Target Value" value={formatMoney(summary.targetValue, repCurrency)} />
                <Metric label="Forecasted Value" value={formatMoney(summary.forecastValue, repCurrency)} />
                <Metric label="Deficit Value" value={formatMoney(summary.deficitValue, repCurrency)} />
                <Metric label="Coverage" value={`${formatNumber(summary.coverage)}%`} />
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { backgroundColor: coverageColor(summary.coverage), width: `${Math.min(summary.coverage, 100)}%` }]} />
              </View>

              {expanded ? (
                <View style={styles.productList}>
                  {items.map((item) => {
                    const itemCoverage = getCoverage(item);
                    const channels = Array.isArray(item.channels) ? item.channels : [];
                    return (
                      <View key={getItemProductId(item) || getItemProductName(item)} style={styles.productBlock}>
                        <View style={styles.productRow}>
                          <View style={styles.productCopy}>
                            <Text numberOfLines={1} style={styles.productName}>{getItemProductName(item)}</Text>
                            <Text style={styles.productMeta}>
                              Target {formatMoney(getTargetValue(item), repCurrency)} · Forecast {formatMoney(getForecastValue(item), repCurrency)}
                            </Text>
                          </View>
                          <Text style={[styles.productCoverage, { color: coverageColor(itemCoverage) }]}>{formatNumber(itemCoverage)}%</Text>
                        </View>
                        {channels.map((channel) => {
                          const channelCoverage = getCoverage(channel);
                          return (
                            <View key={String(channel.channelId) + (channel.channelName || '')} style={styles.channelRow}>
                              <Text numberOfLines={1} style={styles.channelName}>{channel.channelName || 'Channel'}</Text>
                              <Text style={styles.channelMeta}>
                                T {formatNumber(getTargetValue(channel))} · F {formatNumber(getForecastValue(channel))}
                              </Text>
                              <Text style={[styles.channelCoverage, { color: coverageColor(channelCoverage) }]}>{formatNumber(channelCoverage)}%</Text>
                            </View>
                          );
                        })}
                      </View>
                    );
                  })}
                  {!items.length ? <Text style={styles.emptyText}>No products in this forecast.</Text> : null}
                </View>
              ) : null}

              <View style={styles.actionRow}>
                <Pressable disabled={saving} onPress={() => changeStatus(forecast, 'reviewed')} style={[styles.actionButton, styles.acceptButton, saving && styles.actionDisabled]}>
                  <Ionicons color="#087a45" name="checkmark-circle-outline" size={18} />
                  <Text style={styles.acceptText}>Accept</Text>
                </Pressable>
                <Pressable disabled={saving} onPress={() => changeStatus(forecast, 'draft')} style={[styles.actionButton, styles.rejectButton, saving && styles.actionDisabled]}>
                  <Ionicons color={colors.danger} name="close-circle-outline" size={18} />
                  <Text style={styles.rejectText}>Reject</Text>
                </Pressable>
              </View>
            </View>
          );
        })}
        {!loading && !forecasts.length ? <Text style={styles.emptyText}>No team forecasts found for this month.</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Metric({ label, value }) {
  return <View style={styles.metric}><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}</Text></View>;
}

function AnalysisRow({ currency, row }) {
  const color = coverageColor(row.coverage);
  return (
    <View style={styles.analysisRow}>
      <View style={styles.analysisTop}>
        <Text numberOfLines={1} style={styles.analysisName}>{row.name}</Text>
        <Text style={[styles.analysisCoverage, { color }]}>{formatNumber(row.coverage)}%</Text>
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { backgroundColor: color, width: `${Math.min(row.coverage, 100)}%` }]} />
      </View>
      <Text style={styles.analysisMeta}>
        Forecast {formatMoney(row.forecastValue, currency)} of {formatMoney(row.targetValue, currency)}
      </Text>
    </View>
  );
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
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  progressTrack: { backgroundColor: '#d9dce3', borderRadius: 8, height: 8, overflow: 'hidden' },
  progressFill: { borderRadius: 8, height: 8 },
  analysisRow: { borderBottomColor: colors.border, borderBottomWidth: 1, gap: 5, paddingBottom: 9 },
  analysisTop: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'space-between' },
  analysisName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13), fontWeight: '900' },
  analysisCoverage: { fontSize: scaleFont(13), fontWeight: '900' },
  analysisMeta: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  repHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  repCopy: { alignItems: 'center', flexDirection: 'row', flex: 1, gap: 10 },
  repName: { color: colors.textPrimary, fontSize: scaleFont(15), fontWeight: '900' },
  statusPill: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  statusPillText: { fontSize: scaleFont(10), fontWeight: '900', textTransform: 'capitalize' },
  productList: { gap: 8 },
  productBlock: { backgroundColor: colors.surfaceSoft, borderRadius: 8, gap: 6, padding: 10 },
  productRow: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  channelRow: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 6, borderWidth: 1, flexDirection: 'row', gap: 8, paddingHorizontal: 10, paddingVertical: 7 },
  channelName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(12), fontWeight: '900' },
  channelMeta: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  channelCoverage: { fontSize: scaleFont(12), fontWeight: '900' },
  productCopy: { flex: 1, gap: 3 },
  productName: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  productMeta: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  productCoverage: { fontSize: scaleFont(13), fontWeight: '900' },
  actionRow: { flexDirection: 'row', gap: 10 },
  actionButton: { alignItems: 'center', borderRadius: 10, borderWidth: 1, flex: 1, flexDirection: 'row', gap: 6, justifyContent: 'center', minHeight: 44 },
  acceptButton: { backgroundColor: '#f0fbf6', borderColor: '#8bd7ad' },
  rejectButton: { backgroundColor: '#fff5f5', borderColor: '#fca5a5' },
  acceptText: { color: '#087a45', fontSize: scaleFont(13), fontWeight: '900' },
  rejectText: { color: colors.danger, fontSize: scaleFont(13), fontWeight: '900' },
  actionDisabled: { opacity: 0.55 },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center' },
});
