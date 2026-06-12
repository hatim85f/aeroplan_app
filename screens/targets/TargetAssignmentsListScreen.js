import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { listTargetAssignments, updateTargetAssignmentStatus } from '../../store/targets/targetApi';
import { formatDate, formatMoney, formatNumber, getAssignmentList, getChannelName, getCurrency, getId, getProductName, getProductNickname, getStatus, getTotalUnits, getTotalValue, statusColor } from './targetUtils';
import TargetItemCard from './TargetItemCard';
import { buildItemGroups } from './targetDashboardUtils';

export default function TargetAssignmentsListScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const [targets, setTargets] = useState([]);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ year: String(new Date().getFullYear()), status: '' });
  const [loading, setLoading] = useState(false);

  const loadTargets = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const result = await listTargetAssignments(token, { ...filters, search });
      setTargets(getAssignmentList(result));
    } catch (error) {
      Alert.alert('Targets failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [filters, search, token]);

  useEffect(() => {
    loadTargets();
  }, [loadTargets]);

  const visibleTargets = useMemo(() => targets.filter(Boolean), [targets]);
  const visibleGroups = useMemo(() => buildItemGroups(visibleTargets), [visibleTargets]);

  const toggleStatus = async (target) => {
    const id = getId(target);
    const active = getStatus(target) === 'active';
    try {
      await updateTargetAssignmentStatus(token, id, { status: active ? 'inactive' : 'active' });
      await loadTargets();
    } catch (error) {
      Alert.alert('Status update failed', error.message);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={loadTargets} />} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.openDrawer()} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="menu" size={26} /></Pressable>
          <Text style={styles.title}>Target Assignments</Text>
          <Pressable onPress={() => navigation.navigate('TargetAssignmentForm')} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="add" size={25} /></Pressable>
        </View>

        <View style={styles.card}>
          <AppButton onPress={() => navigation.navigate('TargetAssignmentForm')} title="+ Add Target Assignment" />
          <AppButton onPress={() => navigation.navigate('ProductAccountabilityForm')} title="Set Product Accountability" variant="outline" />
          <View style={styles.searchBox}>
            <Ionicons color={colors.textMuted} name="search" size={18} />
            <TextInput onChangeText={setSearch} placeholder="Search by product or channel..." placeholderTextColor={colors.textMuted} style={styles.searchInput} value={search} />
          </View>
          <View style={styles.filterRow}>
            <Input label="Year" onChangeText={(year) => setFilters((current) => ({ ...current, year }))} value={filters.year} />
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Status</Text>
              <View style={styles.statusFilterRow}>
                {['', 'active', 'inactive'].map((status) => {
                  const selected = filters.status === status;
                  return (
                    <Pressable key={status || 'all'} onPress={() => setFilters((current) => ({ ...current, status }))} style={[styles.statusFilter, selected && styles.statusFilterActive]}>
                      <Text style={[styles.statusFilterText, selected && styles.statusFilterTextActive]}>{status || 'All'}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
          <View style={styles.filterRow}>
            <Input label="Product ID" onChangeText={(productId) => setFilters((current) => ({ ...current, productId }))} value={filters.productId || ''} />
          </View>
          <View style={styles.filterRow}>
            <Input label="Channel ID" onChangeText={(channelId) => setFilters((current) => ({ ...current, channelId }))} value={filters.channelId || ''} />
            <Input label="Line ID" onChangeText={(lineId) => setFilters((current) => ({ ...current, lineId }))} value={filters.lineId || ''} />
          </View>
        </View>

        {visibleGroups.map((group) => (
          <TargetItemCard
            group={group}
            key={group.id}
            onPress={() => navigation.navigate('TargetAssignmentDetails', {
              assignment: group.channelRows[0]?.targets?.[0],
              assignmentId: getId(group.channelRows[0]?.targets?.[0]),
            })}
          />
        ))}
        {!visibleGroups.length ? <Text style={styles.emptyText}>No target assignments found.</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Input({ label, onChangeText, value }) {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>
      <TextInput onChangeText={onChangeText} placeholder={label} placeholderTextColor={colors.textMuted} style={styles.input} value={value} />
    </View>
  );
}

export function TargetCard({ onDuplicate, onEdit, onStatus, onView, readonly, target }) {
  const status = getStatus(target);
  const badge = statusColor(status);
  return (
    <Pressable onPress={onView} style={styles.targetCard}>
      <View style={styles.targetTop}>
        <View style={styles.avatar}><MaterialCommunityIcons color={colors.primary} name="package-variant-closed" size={19} /></View>
        <View style={styles.targetCopy}>
          <Text style={styles.targetTitle}>{getProductName(target)}</Text>
          <Text style={styles.targetSub}>{getProductName(target)} · {getProductNickname(target)}</Text>
          <Text style={styles.targetSub}>{getChannelName(target)} · {formatDate(target.startDate)} - {formatDate(target.endDate)}</Text>
        </View>
        <Text style={[styles.statusBadge, { backgroundColor: badge.bg, color: badge.fg }]}>{status}</Text>
      </View>
      <View style={styles.metricsRow}>
        <Metric label="Units" value={formatNumber(getTotalUnits(target))} />
        <Metric label="Value" value={formatMoney(getTotalValue(target), getCurrency(target))} />
      </View>
      {!readonly ? (
        <View style={styles.actionRow}>
          <SmallButton label="Edit" onPress={onEdit} />
          <SmallButton label="Duplicate" onPress={onDuplicate} />
          <SmallButton danger={status === 'active'} label={status === 'active' ? 'Deactivate' : 'Activate'} onPress={onStatus} />
        </View>
      ) : null}
    </Pressable>
  );
}

function Metric({ label, value }) {
  return <View style={styles.metric}><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}</Text></View>;
}

function SmallButton({ danger, label, onPress }) {
  return <Pressable onPress={onPress} style={[styles.smallButton, danger && styles.smallButtonDanger]}><Text style={[styles.smallButtonText, danger && styles.smallButtonDangerText]}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 10, padding: 14 },
  searchBox: { alignItems: 'center', backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: 8, minHeight: 42, paddingHorizontal: 12 },
  searchInput: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13) },
  filterRow: { flexDirection: 'row', gap: 8 },
  inputGroup: { flex: 1, gap: 5 },
  label: { color: colors.textPrimary, fontSize: scaleFont(11), fontWeight: '800' },
  input: { backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, color: colors.textPrimary, minHeight: 40, paddingHorizontal: 10 },
  statusFilterRow: { flexDirection: 'row', gap: 6 },
  statusFilter: { alignItems: 'center', borderColor: colors.border, borderRadius: 8, borderWidth: 1, flex: 1, minHeight: 40, justifyContent: 'center' },
  statusFilterActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  statusFilterText: { color: colors.textPrimary, fontSize: scaleFont(11), fontWeight: '900', textTransform: 'capitalize' },
  statusFilterTextActive: { color: colors.white },
  targetCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 12, padding: 14 },
  targetTop: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  avatar: { alignItems: 'center', backgroundColor: colors.primaryLight, borderRadius: 18, height: 36, justifyContent: 'center', width: 36 },
  targetCopy: { flex: 1, gap: 2 },
  targetTitle: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  targetSub: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '700' },
  statusBadge: { borderRadius: 6, fontSize: scaleFont(11), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 5, textTransform: 'capitalize' },
  metricsRow: { flexDirection: 'row', gap: 10 },
  metric: { flex: 1, gap: 3 },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(15), fontWeight: '900' },
  actionRow: { flexDirection: 'row', gap: 8 },
  smallButton: { alignItems: 'center', borderColor: colors.primary, borderRadius: 7, borderWidth: 1, flex: 1, minHeight: 36, justifyContent: 'center' },
  smallButtonDanger: { borderColor: colors.danger },
  smallButtonText: { color: colors.primary, fontSize: scaleFont(11), fontWeight: '900' },
  smallButtonDangerText: { color: colors.danger },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center' },
});
