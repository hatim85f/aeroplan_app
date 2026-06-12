import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { navigateBack } from '../../navigation/navigationUtils';
import { getSalesBatchById, getSalesBatchRecords, matchSalesOrders, matchSalesTargets } from '../../store/sales/salesApi';
import { formatDateTime, formatNumber, getAccountName, getBatch, getCifUsd, getId, getInvoiceNumber, getList, getPagination, getProductName, money, monthLabel } from './salesUtils';

const pageSize = 20;

export default function SalesBatchDetailsScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const canManage = canManageStructure(userDetails?.user);
  const initialBatch = route?.params?.batch || {};
  const batchId = route?.params?.batchId || getId(initialBatch);
  const [batch, setBatch] = useState(initialBatch);
  const [records, setRecords] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(false);
  const [matching, setMatching] = useState(false);
  const [matchSummary, setMatchSummary] = useState(null);

  const loadBatch = useCallback(async () => {
    if (!token || !batchId) return;
    try {
      setLoading(true);
      const [batchResult, recordsResult] = await Promise.all([
        getSalesBatchById(token, batchId),
        getSalesBatchRecords(token, batchId, { page, limit: pageSize }),
      ]);
      setBatch(getBatch(batchResult));
      const nextRecords = getList(recordsResult, ['salesRecords']);
      setRecords(nextRecords);
      setPagination(getPagination(recordsResult, { page, total: nextRecords.length }));
    } catch (error) {
      Alert.alert('Batch details failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [batchId, page, token]);

  useEffect(() => {
    loadBatch();
  }, [loadBatch]);

  const runMatching = async (type) => {
    try {
      setMatching(true);
      const request = type === 'targets' ? matchSalesTargets : matchSalesOrders;
      const result = await request(token, { batchId });
      const summary = result?.data || result || {};
      setMatchSummary({ type, summary });
      Alert.alert('Matching complete', summary.message || `${type === 'targets' ? 'Target' : 'Order'} matching finished.`);
      loadBatch();
    } catch (error) {
      Alert.alert('Matching failed', error.message);
    } finally {
      setMatching(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <FlatList
        contentContainerStyle={styles.container}
        data={records}
        keyExtractor={(item, index) => getId(item) || `${getInvoiceNumber(item)}-${index}`}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Pressable onPress={() => navigateBack(navigation, 'SalesBatches')} style={styles.iconButton}>
                <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
              </Pressable>
              <Text numberOfLines={1} style={styles.title}>Batch Details</Text>
              <View style={styles.iconButton} />
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>{batch.fileName || batch.originalFileName || 'Sales batch'}</Text>
              <Info label="Month / Year" value={monthLabel(batch.month, batch.year)} />
              <Info label="Mapping" value={batch.mappingName || batch.mapping?.name || '-'} />
              <Info label="Uploaded" value={formatDateTime(batch.uploadedAt || batch.createdAt)} />
              <Info label="Status" value={batch.status || '-'} />
              <View style={styles.metricGrid}>
                <Metric label="Rows" value={formatNumber(batch.totalRows || batch.rows)} />
                <Metric label="Success" value={formatNumber(batch.successfulRows || batch.successRows)} />
                <Metric label="Failed" value={formatNumber(batch.failedRows || batch.errorRows)} />
                <Metric label="Errors" value={formatNumber(batch.errorsCount || batch.errorCount)} />
                <Metric label="Warnings" value={formatNumber(batch.warningsCount || batch.warningCount)} />
                <Metric label="Matched" value={formatNumber(batch.matchedRows)} />
              </View>
            </View>

            {canManage ? (
              <View style={styles.actions}>
                <AppButton disabled={matching} onPress={() => runMatching('orders')} title="Match Orders" style={styles.actionButton} />
                <AppButton disabled={matching} onPress={() => runMatching('targets')} title="Match Targets" variant="outline" style={styles.actionButton} />
              </View>
            ) : null}

            {matchSummary ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{matchSummary.type === 'targets' ? 'Target' : 'Order'} Match Summary</Text>
                <Info label="Matched" value={formatNumber(matchSummary.summary.matched || matchSummary.summary.matchedCount)} />
                <Info label="Unmatched" value={formatNumber(matchSummary.summary.unmatched || matchSummary.summary.unmatchedCount)} />
                <Info label="Needs Review" value={formatNumber(matchSummary.summary.needsReview || matchSummary.summary.needsReviewCount)} />
              </View>
            ) : null}

            <Text style={styles.sectionTitle}>Records in this batch</Text>
          </>
        }
        ListEmptyComponent={!loading ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No records found in this batch</Text>
          </View>
        ) : null}
        ListFooterComponent={
          <View style={styles.paginationRow}>
            <PageButton disabled={page <= 1} icon="chevron-back" label="Prev" onPress={() => setPage((current) => Math.max(1, current - 1))} />
            <PageButton disabled={page >= Number(pagination.pages || 1)} icon="chevron-forward" label="Next" onPress={() => setPage((current) => current + 1)} reverse />
          </View>
        }
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadBatch} />}
        renderItem={({ item }) => (
          <Pressable onPress={() => navigation.navigate('SalesRecordDetails', { record: item, recordId: getId(item) })} style={styles.recordCard}>
            <Text style={styles.invoice}>{getInvoiceNumber(item)}</Text>
            <Text style={styles.account}>{getAccountName(item)}</Text>
            <Text numberOfLines={1} style={styles.product}>{getProductName(item)}</Text>
            <Text style={styles.value}>{money(getCifUsd(item))}</Text>
          </Pressable>
        )}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

function Info({ label, value }) {
  return <View style={styles.infoRow}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>;
}

function Metric({ label, value }) {
  return <View style={styles.metric}><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}</Text></View>;
}

function PageButton({ disabled, icon, label, onPress, reverse }) {
  return (
    <Pressable disabled={disabled} onPress={onPress} style={[styles.pageButton, disabled && styles.pageButtonDisabled]}>
      {!reverse ? <Ionicons color={colors.primary} name={icon} size={18} /> : null}
      <Text style={styles.pageButtonText}>{label}</Text>
      {reverse ? <Ionicons color={colors.primary} name={icon} size={18} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  iconButton: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(18), fontWeight: '900', textAlign: 'center' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 9, padding: globalWidth('4%') },
  cardTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  infoRow: { alignItems: 'flex-start', flexDirection: 'row', gap: globalWidth('3%'), justifyContent: 'space-between' },
  infoLabel: { color: colors.textSecondary, flex: 1, fontSize: scaleFont(12), fontWeight: '800' },
  infoValue: { color: colors.textPrimary, flex: 1.35, fontSize: scaleFont(12), fontWeight: '900', textAlign: 'right', textTransform: 'capitalize' },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { backgroundColor: colors.surfaceSoft, borderRadius: 8, flexBasis: '30%', flexGrow: 1, padding: 8 },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(10), fontWeight: '900' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '900', marginTop: 3 },
  actions: { flexDirection: 'row', gap: 8 },
  actionButton: { borderRadius: 8, flex: 1 },
  recordCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 5, padding: globalWidth('3.5%') },
  invoice: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  account: { color: colors.textPrimary, fontSize: scaleFont(15), fontWeight: '900' },
  product: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  value: { color: colors.primary, fontSize: scaleFont(12), fontWeight: '900' },
  emptyCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 8, padding: globalWidth('4.6%') },
  emptyTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  paginationRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  pageButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('1%'), minHeight: globalWidth('10.3%'), paddingHorizontal: globalWidth('3%') },
  pageButtonDisabled: { opacity: 0.45 },
  pageButtonText: { color: colors.primary, fontSize: scaleFont(12), fontWeight: '900' },
});
