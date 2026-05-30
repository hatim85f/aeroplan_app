import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { listTargetAssignments, getTargetMonthlyBreakdown } from '../../store/targets/targetApi';
import { listTargetPhasing } from '../../store/targets/targetPhasingApi';
import { TargetCard } from './TargetAssignmentsListScreen';
import { asList, formatMoney, formatNumber, getAssignmentList, getId, getPhasingList, getStatus } from './targetUtils';

export default function MyTargetDashboardScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const user = userDetails?.user || {};
  const [targets, setTargets] = useState([]);
  const [phasings, setPhasings] = useState([]);
  const [breakdown, setBreakdown] = useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const [selectedTargetId, setSelectedTargetId] = useState('');
  const [selectedPhasingId, setSelectedPhasingId] = useState('');
  const [loading, setLoading] = useState(false);

  const loadTargets = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const params = { userId: user._id || user.id || user.userId };
      const [targetsResult, phasingResult] = await Promise.all([
        listTargetAssignments(token, params),
        listTargetPhasing(token, { status: 'active' }).catch(() => null),
      ]);
      const nextTargets = getAssignmentList(targetsResult);
      const nextPhasings = getPhasingList(phasingResult);
      setTargets(nextTargets);
      setPhasings(nextPhasings);
      setSelectedTargetId((current) => current || getId(nextTargets[0]));
      setSelectedPhasingId((current) => current || getId(nextPhasings.find((item) => item.isDefault) || nextPhasings[0]));
    } catch (error) {
      Alert.alert('My targets failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [token, user._id, user.id, user.userId]);

  useEffect(() => { loadTargets(); }, [loadTargets]);

  const activeTargets = useMemo(() => targets.filter((item) => getStatus(item) === 'active'), [targets]);
  const upcomingTargets = useMemo(() => targets.filter((item) => getStatus(item) === 'upcoming'), [targets]);
  const historyTargets = useMemo(() => targets.filter((item) => ['expired', 'inactive'].includes(getStatus(item))), [targets]);

  const loadBreakdown = useCallback(async () => {
    if (!token || !selectedTargetId) return;
    try {
      const result = await getTargetMonthlyBreakdown(token, selectedTargetId, selectedPhasingId);
      setBreakdown(result?.data || result || null);
    } catch (error) {
      Alert.alert('Monthly breakdown failed', error.message);
    }
  }, [selectedPhasingId, selectedTargetId, token]);

  useEffect(() => { loadBreakdown(); }, [loadBreakdown]);

  const currentMonth = new Date().getMonth() + 1;
  const thisMonth = asList(breakdown?.months || breakdown, ['months']).find((item) => Number(item.month) === currentMonth);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={loadTargets} />} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.openDrawer()} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="menu" size={26} /></Pressable>
          <Text style={styles.title}>My Target Dashboard</Text>
          <View style={styles.headerIcon} />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>This Month Target</Text>
          <Text style={styles.metaText}>{thisMonth?.monthName || 'Current month'}</Text>
          <View style={styles.metricRow}>
            <Metric label="Target Units" value={formatNumber(thisMonth?.targetUnits)} />
            <Metric label="Target Value" value={formatMoney(thisMonth?.targetValue, breakdown?.currency || 'USD')} />
            <Metric label="Phasing" value={`${formatNumber(thisMonth?.percentage)}%`} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choiceRow}>
            {phasings.map((item) => (
              <Pressable key={getId(item)} onPress={() => setSelectedPhasingId(getId(item))} style={[styles.choice, selectedPhasingId === getId(item) && styles.choiceActive]}>
                <Text style={[styles.choiceText, selectedPhasingId === getId(item) && styles.choiceTextActive]}>{item.name || item.year}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <Text style={styles.sectionTitle}>Active Targets</Text>
        {activeTargets.map((target) => <TargetCard readonly key={getId(target)} onView={() => { setSelectedTargetId(getId(target)); navigation.navigate('TargetAssignmentDetails', { assignment: target, assignmentId: getId(target) }); }} target={target} />)}
        {!activeTargets.length ? <Text style={styles.emptyText}>No active targets.</Text> : null}

        <Text style={styles.sectionTitle}>Upcoming Targets</Text>
        {upcomingTargets.map((target) => <TargetCard readonly key={getId(target)} onView={() => navigation.navigate('TargetAssignmentDetails', { assignment: target, assignmentId: getId(target) })} target={target} />)}
        {!upcomingTargets.length ? <Text style={styles.emptyText}>No upcoming targets.</Text> : null}

        <Pressable onPress={() => setShowHistory((current) => !current)} style={styles.historyToggle}>
          <Text style={styles.sectionTitle}>History / Expired</Text>
          <Ionicons color={colors.textPrimary} name={showHistory ? 'chevron-up' : 'chevron-down'} size={20} />
        </Pressable>
        {showHistory ? historyTargets.map((target) => <TargetCard readonly key={getId(target)} onView={() => navigation.navigate('TargetAssignmentDetails', { assignment: target, assignmentId: getId(target) })} target={target} />) : null}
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
  metaText: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  metricRow: { flexDirection: 'row', gap: 8 },
  metric: { flex: 1, gap: 4 },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  choiceRow: { gap: 8 },
  choice: { borderColor: colors.border, borderRadius: 18, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7 },
  choiceActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  choiceText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800' },
  choiceTextActive: { color: colors.white },
  historyToggle: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center' },
});
