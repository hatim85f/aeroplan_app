import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { getTargetOverview } from '../../store/targets/targetApi';
import { formatMoney, formatNumber } from './targetUtils';

export default function TargetDashboardScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const [overview, setOverview] = useState({});
  const [filters, setFilters] = useState({ year: String(new Date().getFullYear()) });
  const [loading, setLoading] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const result = await getTargetOverview(token, filters);
      setOverview(result?.data || result || {});
    } catch (error) {
      Alert.alert('Target dashboard failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [filters, token]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={loadOverview} />} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.openDrawer()} style={styles.headerIcon}>
            <Ionicons color={colors.textPrimary} name="menu" size={26} />
          </Pressable>
          <Text style={styles.title}>Target Dashboard</Text>
          <Pressable onPress={() => navigation.navigate('TargetAssignments')} style={styles.headerIcon}>
            <Ionicons color={colors.textPrimary} name="list-outline" size={24} />
          </Pressable>
        </View>

        <View style={styles.filterCard}>
          <Text style={styles.sectionTitle}>Filters</Text>
          <Input label="Year" onChangeText={(year) => setFilters((current) => ({ ...current, year }))} value={filters.year} />
          <View style={styles.twoColumn}>
            <Input label="Rep ID" onChangeText={(userId) => setFilters((current) => ({ ...current, userId }))} value={filters.userId || ''} />
            <Input label="Product ID" onChangeText={(productId) => setFilters((current) => ({ ...current, productId }))} value={filters.productId || ''} />
          </View>
          <View style={styles.twoColumn}>
            <Input label="Channel ID" onChangeText={(channelId) => setFilters((current) => ({ ...current, channelId }))} value={filters.channelId || ''} />
            <Input label="Line ID" onChangeText={(lineId) => setFilters((current) => ({ ...current, lineId }))} value={filters.lineId || ''} />
          </View>
        </View>

        <View style={styles.statGrid}>
          <Stat color={colors.primary} icon="cube-outline" label="Total Target Units" value={formatNumber(overview.totalTargetUnits)} />
          <Stat color={colors.secondary} icon="cash" label="Total Target Value" value={formatMoney(overview.totalTargetValue)} />
          <Stat color={colors.success} icon="check-circle-outline" label="Active Assignments" value={formatNumber(overview.activeAssignmentsCount)} />
          <Stat color="#F59E0B" icon="calendar-outline" label="Upcoming" value={formatNumber(overview.upcomingAssignmentsCount)} />
          <Stat color={colors.danger} icon="calendar-clear-outline" label="Expired" value={formatNumber(overview.expiredAssignmentsCount)} />
        </View>

        <BarSection title="Target by Rep" data={overview.targetByRep} />
        <BarSection title="Target by Product" data={overview.targetByProduct} />
        <BarSection title="Target by Sales Channel" data={overview.targetByChannel} />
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

function Stat({ color, icon, label, value }) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: `${color}18` }]}>
        <MaterialCommunityIcons color={color} name={icon} size={20} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function BarSection({ data = [], title }) {
  const rows = Array.isArray(data) ? data : [];
  const max = Math.max(...rows.map((item) => Number(item.totalTargetValue || item.value || 0)), 1);
  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {rows.map((item, index) => {
        const label = item.name || item.label || item.userName || item.productName || item.channelName || `Item ${index + 1}`;
        const value = Number(item.totalTargetValue || item.value || 0);
        return (
          <View key={`${label}-${index}`} style={styles.barRow}>
            <Text style={styles.barLabel}>{label}</Text>
            <View style={styles.barTrack}><View style={[styles.barFill, { width: `${Math.max(4, (value / max) * 100)}%` }]} /></View>
            <Text style={styles.barValue}>{formatMoney(value)}</Text>
          </View>
        );
      })}
      {!rows.length ? <Text style={styles.emptyText}>No target data yet.</Text> : null}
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
  filterCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 10, padding: 14 },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexBasis: '48%', gap: 6, padding: 12 },
  statIcon: { alignItems: 'center', borderRadius: 18, height: 36, justifyContent: 'center', width: 36 },
  statValue: { color: colors.textPrimary, fontSize: scaleFont(17), fontWeight: '900' },
  statLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  inputGroup: { flex: 1, gap: 6 },
  label: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800' },
  input: { backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, color: colors.textPrimary, minHeight: 42, paddingHorizontal: 12 },
  twoColumn: { flexDirection: 'row', gap: 8 },
  barRow: { gap: 5 },
  barLabel: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800' },
  barTrack: { backgroundColor: colors.surfaceSoft, borderRadius: 8, height: 8, overflow: 'hidden' },
  barFill: { backgroundColor: colors.primary, borderRadius: 8, height: 8 },
  barValue: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13) },
});
