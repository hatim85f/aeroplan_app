import { useMemo, useState } from 'react';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { formatNumber, getId, getStatus } from './targetUtils';
import TargetItemCard from './TargetItemCard';
import {
  applyMonthToGroups,
  buildItemGroups,
  formatGroupedMoney,
  getPhasingMonth,
  summarizeGroups,
} from './targetDashboardUtils';

const statusFilters = ['all', 'active', 'inactive'];

export default function MonthTargetScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const targets = route?.params?.targets || [];
  const phasings = route?.params?.phasings || [];
  const monthNumber = route?.params?.monthNumber || new Date().getMonth() + 1;
  const [selectedChannels, setSelectedChannels] = useState(route?.params?.selectedChannels || []);
  const [selectedPhasingId, setSelectedPhasingId] = useState(route?.params?.selectedPhasingId || '');
  const [statusFilter, setStatusFilter] = useState(route?.params?.selectedStatus || 'all');

  const salesChannels = useMemo(
    () => Array.from(new Set(targets.map(getTargetChannelName).filter(Boolean))).sort((left, right) => left.localeCompare(right, undefined, { sensitivity: 'base' })),
    [targets],
  );
  const statusTargets = useMemo(
    () => statusFilter === 'all' ? targets : targets.filter((item) => getStatus(item) === statusFilter),
    [statusFilter, targets],
  );
  const groups = useMemo(() => buildItemGroups(statusTargets, selectedChannels), [selectedChannels, statusTargets]);
  const monthConfig = useMemo(() => getPhasingMonth(phasings, selectedPhasingId, monthNumber), [monthNumber, phasings, selectedPhasingId]);
  const monthGroups = useMemo(() => applyMonthToGroups(groups, monthConfig), [groups, monthConfig]);
  const annualSummary = useMemo(() => summarizeGroups(groups), [groups]);
  const monthSummary = useMemo(() => summarizeMonthGroups(monthGroups), [monthGroups]);

  const toggleChannel = (channelName) => {
    setSelectedChannels((current) => (
      current.includes(channelName)
        ? current.filter((item) => item !== channelName)
        : [...current, channelName]
    ));
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="chevron-back" size={27} /></Pressable>
          <Text style={styles.title}>{monthConfig.monthName} Target</Text>
          <View style={styles.headerIcon} />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{monthConfig.monthName} Target Summary</Text>
          <Text style={styles.metaText}>{formatNumber(monthConfig.percentage)}% from {monthConfig.phasingName}</Text>
          <View style={styles.metricGrid}>
            <Metric label="Items" value={formatNumber(monthSummary.items)} />
            <Metric label="Channels" value={formatNumber(monthSummary.channels)} />
            <Metric label="Month Units" value={formatNumber(monthSummary.units)} />
            <Metric label="Month Value" value={formatGroupedMoney(monthSummary.valuesByCurrency)} />
          </View>
          <View style={styles.annualStrip}>
            <Text style={styles.annualText}>Annual Units: {formatNumber(annualSummary.units)}</Text>
            <Text style={styles.annualText}>Annual Value: {formatGroupedMoney(annualSummary.valuesByCurrency)}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Filters</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choiceRow}>
            {statusFilters.map((status) => {
              const selected = statusFilter === status;
              return (
                <Pressable key={status} onPress={() => setStatusFilter(status)} style={[styles.choice, selected && styles.choiceActive]}>
                  <Text style={[styles.choiceText, selected && styles.choiceTextActive]}>{status === 'all' ? 'All Statuses' : status}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choiceRow}>
            <Pressable onPress={() => setSelectedChannels([])} style={[styles.choice, !selectedChannels.length && styles.choiceActive]}>
              <Text style={[styles.choiceText, !selectedChannels.length && styles.choiceTextActive]}>All Channels</Text>
            </Pressable>
            {salesChannels.map((channelName) => {
              const selected = selectedChannels.includes(channelName);
              return (
                <Pressable key={channelName} onPress={() => toggleChannel(channelName)} style={[styles.choice, selected && styles.choiceActive]}>
                  <Text style={[styles.choiceText, selected && styles.choiceTextActive]}>{channelName}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Target Phasing</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choiceRow}>
            {phasings.map((item) => {
              const selected = selectedPhasingId === getId(item);
              return (
                <Pressable key={getId(item)} onPress={() => setSelectedPhasingId(getId(item))} style={[styles.choice, selected && styles.choiceActive]}>
                  <Text style={[styles.choiceText, selected && styles.choiceTextActive]}>{item.name || item.year}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <Text style={styles.sectionTitle}>Items</Text>
        {monthGroups.map((group) => <TargetItemCard group={group} key={group.id} useMonthValues />)}
        {!monthGroups.length ? <Text style={styles.emptyText}>No targets found for this filter.</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Metric({ label, value }) {
  return <View style={styles.metric}><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}</Text></View>;
}

function summarizeMonthGroups(groups = []) {
  return groups.reduce(
    (summary, group) => {
      summary.items += 1;
      summary.channels += group.channelRows.length;
      summary.units += group.monthUnits || 0;
      Object.entries(group.monthValuesByCurrency || {}).forEach(([currency, value]) => {
        summary.valuesByCurrency[currency] = (summary.valuesByCurrency[currency] || 0) + value;
      });
      return summary;
    },
    { channels: 0, items: 0, units: 0, valuesByCurrency: {} },
  );
}

function getTargetChannelName(target = {}) {
  return target.channelName || target.salesChannelName || target.channel?.channelName || target.salesChannel?.channelName;
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(18), fontWeight: '900', textAlign: 'center' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 12, padding: 14 },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  metaText: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { backgroundColor: colors.surfaceSoft, borderRadius: 8, flexBasis: '48%', flexGrow: 1, gap: 4, padding: 10 },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  annualStrip: { backgroundColor: colors.surfaceSoft, borderRadius: 8, gap: 4, padding: 10 },
  annualText: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  choiceRow: { gap: 8 },
  choice: { borderColor: colors.border, borderRadius: 18, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7 },
  choiceActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  choiceText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800', textTransform: 'capitalize' },
  choiceTextActive: { color: colors.white },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center' },
});
