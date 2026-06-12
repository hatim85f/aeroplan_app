import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { getAccountsReport } from '../../store/planning/planningApi';
import { fmtDisplayDate, fmtMoney, fmtNum, isoDate } from './planningUtils';

const startOfYear = () => isoDate(new Date(new Date().getFullYear(), 0, 1));

export default function PlanningReportScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const result = await getAccountsReport(token, { dateFrom: startOfYear(), dateTo: isoDate(new Date()) });
      setData(result?.data || null);
    } catch (error) { Alert.alert('Report failed', error.message); } finally { setLoading(false); }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const cards = data?.summaryCards || {};
  const accounts = data?.accounts || [];

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.openDrawer()} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="menu" size={26} /></Pressable>
          <Text style={styles.title}>Planning Report</Text>
          <View style={styles.headerIcon} />
        </View>
        <Text style={styles.subtitle}>{data?.dateFrom || ''} → {data?.dateTo || ''} (year to date)</Text>

        <View style={styles.card}>
          <View style={styles.metricGrid}>
            <Metric label="Accounts Planned" value={fmtNum(cards.totalAccountsPlanned)} />
            <Metric label="Planned Visits" value={fmtNum(cards.totalPlannedVisits)} />
            <Metric label="Submitted Visits" value={fmtNum(cards.totalSubmittedVisits)} />
            <Metric label="Business Value" value={fmtMoney(cards.totalBusinessValue)} />
          </View>
        </View>

        {accounts.map((account) => {
          const key = String(account.planningAccountId);
          const open = expanded === key;
          return (
            <Pressable key={key} onPress={() => setExpanded(open ? '' : key)} style={styles.accountCard}>
              <View style={styles.accountTop}>
                <Text numberOfLines={1} style={styles.accountName}>{account.accountName}</Text>
                <Ionicons color={colors.textMuted} name={open ? 'chevron-up' : 'chevron-down'} size={18} />
              </View>
              <View style={styles.metricGrid}>
                <Metric label="Planned" value={fmtNum(account.plannedVisitsCount)} />
                <Metric label="Submitted" value={fmtNum(account.submittedVisitsCount)} />
                <Metric label="Units" value={fmtNum(account.assignedProductsSalesUnits)} />
                <Metric label="Value" value={fmtMoney(account.assignedProductsSalesValue)} />
              </View>
              <Text style={styles.metaSub}>Last planned: {fmtDisplayDate(account.lastPlannedVisit)}{account.needsReview ? ' · custom (value not matched)' : ''}</Text>
              {open ? (
                <View style={styles.productList}>
                  {account.products.length ? account.products.map((product) => (
                    <View key={String(product.productId)} style={styles.productRow}>
                      <Text numberOfLines={1} style={styles.productName}>{product.productNickname || product.productName}</Text>
                      <Text style={styles.productVal}>{fmtNum(product.salesUnits)} u · {fmtMoney(product.salesValue)}</Text>
                    </View>
                  )) : <Text style={styles.metaSub}>No business from assigned items.</Text>}
                </View>
              ) : null}
            </Pressable>
          );
        })}
        {!loading && !accounts.length ? <Text style={styles.emptyText}>No report data for this period.</Text> : null}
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
  subtitle: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, padding: 14 },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { backgroundColor: colors.surfaceSoft, borderRadius: 8, flexBasis: '48%', flexGrow: 1, gap: 4, padding: 10 },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  accountCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 9, padding: 14 },
  accountTop: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'space-between' },
  accountName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(14), fontWeight: '900' },
  metaSub: { color: colors.textMuted, fontSize: scaleFont(11), fontWeight: '700' },
  productList: { gap: 7 },
  productRow: { alignItems: 'center', backgroundColor: colors.surfaceSoft, borderRadius: 7, flexDirection: 'row', gap: 10, justifyContent: 'space-between', padding: 9 },
  productName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(12), fontWeight: '800' },
  productVal: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center' },
});
