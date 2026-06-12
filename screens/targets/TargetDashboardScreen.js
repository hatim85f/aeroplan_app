import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { listTargetAssignments } from '../../store/targets/targetApi';
import { listTargetPhasing } from '../../store/targets/targetPhasingApi';
import { formatNumber, getAssignmentList, getId, getPhasingList, getStatus } from './targetUtils';
import TargetItemCard from './TargetItemCard';
import {
  applyMonthToGroups,
  buildItemGroups,
  formatGroupedMoney,
  getDefaultPhasing,
  getPhasingMonth,
  summarizeGroups,
} from './targetDashboardUtils';

const statusFilters = ['all', 'active', 'inactive'];

export default function TargetDashboardScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;
  const [targets, setTargets] = useState([]);
  const [phasings, setPhasings] = useState([]);
  const [selectedChannels, setSelectedChannels] = useState([]);
  const [selectedPhasingId, setSelectedPhasingId] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(false);

  const loadTargets = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const [targetsResult, phasingResult] = await Promise.all([
        listTargetAssignments(token, { page: 1, limit: 500, year: currentYear }),
        listTargetPhasing(token, { year: currentYear }).catch(() => null),
      ]);
      const nextTargets = getAssignmentList(targetsResult);
      const nextPhasings = getPhasingList(phasingResult);
      const defaultPhasing = getDefaultPhasing(nextPhasings);

      setTargets(nextTargets);
      setPhasings(nextPhasings);
      setSelectedPhasingId((current) => current || getId(defaultPhasing));
    } catch (error) {
      Alert.alert('Target dashboard failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [currentYear, token]);

  useEffect(() => {
    loadTargets();
  }, [loadTargets]);

  const salesChannels = useMemo(
    () => Array.from(new Set(targets.map(getTargetChannelName).filter(Boolean))).sort((left, right) => left.localeCompare(right, undefined, { sensitivity: 'base' })),
    [targets],
  );
  const statusTargets = useMemo(
    () => statusFilter === 'all' ? targets : targets.filter((item) => getStatus(item) === statusFilter),
    [statusFilter, targets],
  );
  const groups = useMemo(() => buildItemGroups(statusTargets, selectedChannels), [selectedChannels, statusTargets]);
  const summary = useMemo(() => summarizeGroups(groups), [groups]);
  const monthConfig = useMemo(() => getPhasingMonth(phasings, selectedPhasingId, currentMonth), [currentMonth, phasings, selectedPhasingId]);
  const monthGroups = useMemo(() => applyMonthToGroups(groups, monthConfig), [groups, monthConfig]);
  const monthSummary = useMemo(() => summarizeMonthGroups(monthGroups), [monthGroups]);

  const toggleChannel = (channelName) => {
    setSelectedChannels((current) => (
      current.includes(channelName)
        ? current.filter((item) => item !== channelName)
        : [...current, channelName]
    ));
  };

  const openMonthTarget = () => {
    navigation.navigate('MonthTarget', {
      monthNumber: currentMonth,
      phasings,
      selectedChannels,
      selectedPhasingId,
      selectedStatus: statusFilter,
      targets,
    });
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={loadTargets} />} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.openDrawer()} style={styles.headerIcon}>
            <Ionicons color={colors.textPrimary} name="menu" size={26} />
          </Pressable>
          <Text style={styles.title}>Target Dashboard</Text>
          <Pressable onPress={() => navigation.navigate('TargetAssignments')} style={styles.headerIcon}>
            <Ionicons color={colors.textPrimary} name="list-outline" size={24} />
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Target Overview</Text>
          <Text style={styles.metaText}>{currentYear} · {statusFilter === 'all' ? 'All statuses' : statusFilter} · {selectedChannels.length ? selectedChannels.join(', ') : 'All sales channels'}</Text>
          <View style={styles.metricGrid}>
            <Metric label="Items" value={formatNumber(summary.items)} />
            <Metric label="Sales Channels" value={formatNumber(summary.channels)} />
            <Metric label="Total Units" value={formatNumber(summary.units)} />
            <Metric label="Total Value" value={formatGroupedMoney(summary.valuesByCurrency)} />
          </View>
        </View>

        <Pressable onPress={openMonthTarget} style={styles.monthCard}>
          <View style={styles.monthCopy}>
            <Text style={styles.sectionTitle}>{monthConfig.monthName} Target</Text>
            <Text style={styles.metaText}>{formatNumber(monthConfig.percentage)}% from {monthConfig.phasingName}</Text>
          </View>
          <View style={styles.monthStats}>
            <Text style={styles.monthStat}>Units: {formatNumber(monthSummary.units)}</Text>
            <Text style={styles.monthStat}>Value: {formatGroupedMoney(monthSummary.valuesByCurrency)}</Text>
          </View>
          <Ionicons color={colors.textMuted} name="chevron-forward" size={20} />
        </Pressable>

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

        <Text style={styles.sectionTitle}>Target Cards</Text>
        {groups.map((group) => (
          <TargetItemCard
            group={group}
            key={group.id}
            onPress={() => navigation.navigate('TargetAssignmentDetails', {
              assignment: group.channelRows[0]?.targets?.[0],
              assignmentId: getId(group.channelRows[0]?.targets?.[0]),
            })}
          />
        ))}
        {!groups.length ? <Text style={styles.emptyText}>No target data found for this filter.</Text> : null}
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
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 12, padding: 14 },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900', textTransform: 'capitalize' },
  metaText: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { backgroundColor: colors.surfaceSoft, borderRadius: 8, flexBasis: '48%', flexGrow: 1, gap: 4, padding: 10 },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  monthCard: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: 10, padding: 14 },
  monthCopy: { flex: 1, gap: 3 },
  monthStats: { alignItems: 'flex-end', gap: 3 },
  monthStat: { color: colors.textPrimary, fontSize: scaleFont(11), fontWeight: '900', textAlign: 'right' },
  choiceRow: { gap: 8 },
  choice: { borderColor: colors.border, borderRadius: 18, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7 },
  choiceActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  choiceText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800', textTransform: 'capitalize' },
  choiceTextActive: { color: colors.white },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center' },
});
