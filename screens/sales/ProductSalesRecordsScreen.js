import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { listSalesRecords } from '../../store/sales/salesApi';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const formatNumber = (value) =>
  Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

const formatUsd = (value) =>
  `$${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

const formatDate = (value) => (value ? String(value).slice(0, 10) : '—');

export default function ProductSalesRecordsScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const {
    accountId,
    channelId,
    channelName,
    itemName,
    month,
    productId,
    year,
  } = route.params || {};

  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(false);

  const loadRecords = useCallback(async (page = 1) => {
    if (!token || !productId) return;
    try {
      setLoading(true);
      const params = { page, limit: 20, productId, status: 'active' };
      if (channelId) params.channelId = channelId;
      if (accountId) params.accountId = accountId;
      if (year) params.year = year;
      if (month) params.month = month;
      const result = await listSalesRecords(token, params);
      setRecords(Array.isArray(result?.data) ? result.data : []);
      setPagination(result?.pagination || { page: 1, pages: 1, total: 0 });
    } catch (error) {
      setRecords([]);
      Alert.alert('Sales records failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [accountId, channelId, month, productId, token, year]);

  useEffect(() => { loadRecords(1); }, [loadRecords]);

  const totals = records.reduce(
    (acc, record) => {
      acc.qty += Number(record.quantity) || 0;
      acc.foc += Number(record.freeQuantity) || 0;
      return acc;
    },
    { qty: 0, foc: 0 },
  );

  const periodLabel = [month ? MONTH_NAMES[Number(month) - 1] : null, year].filter(Boolean).join(' ');

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={() => loadRecords(pagination.page)} />} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.headerIcon}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
          </Pressable>
          <View style={styles.headerCopy}>
            <Text numberOfLines={1} style={styles.title}>{itemName || 'Sales Records'}</Text>
            <Text style={styles.subtitle}>{[channelName, periodLabel].filter(Boolean).join(' · ') || 'All records'}</Text>
          </View>
          <View style={styles.headerIcon} />
        </View>

        <View style={styles.card}>
          <View style={styles.metricGrid}>
            <Metric label="Quantity (page)" value={formatNumber(totals.qty)} />
            <Metric label="FOC Qty (page)" value={formatNumber(totals.foc)} />
            <Metric label="Total Records" value={formatNumber(pagination.total)} />
            <Metric label="Page" value={`${pagination.page} / ${pagination.pages || 1}`} />
          </View>
        </View>

        {records.map((record) => (
          <View key={String(record._id || record.id)} style={styles.recordCard}>
            <View style={styles.recordTop}>
              <Text numberOfLines={1} style={styles.accountName}>
                {record.accountName || record.shipToAccountName || 'Account'}
              </Text>
              <Text style={styles.qtyText}>{formatNumber(record.quantity)} boxes</Text>
            </View>
            <View style={styles.recordMetaRow}>
              <Text style={styles.recordMeta}>FOC qty: {record.freeQuantity ? formatNumber(record.freeQuantity) : '—'}</Text>
              <Text style={styles.recordMeta}>Date: {formatDate(record.salesDate || record.invoiceDate)}</Text>
            </View>
            <View style={styles.recordMetaRow}>
              <Text style={styles.recordMeta}>Invoice: {record.invoiceNumber || '—'}</Text>
              <Text style={styles.recordMeta}>CIF: {formatUsd(record.calculatedCifUsd)}</Text>
            </View>
          </View>
        ))}
        {!loading && !records.length ? (
          <Text style={styles.emptyText}>No sales records found for this item.</Text>
        ) : null}

        {pagination.pages > 1 ? (
          <View style={styles.pager}>
            <Pressable
              disabled={pagination.page <= 1}
              onPress={() => loadRecords(pagination.page - 1)}
              style={[styles.pageBtn, pagination.page <= 1 && styles.pageBtnDisabled]}
            >
              <Ionicons color={colors.textPrimary} name="chevron-back" size={18} />
              <Text style={styles.pageBtnText}>Prev</Text>
            </Pressable>
            <Text style={styles.pageInfo}>{pagination.page} / {pagination.pages}</Text>
            <Pressable
              disabled={pagination.page >= pagination.pages}
              onPress={() => loadRecords(pagination.page + 1)}
              style={[styles.pageBtn, pagination.page >= pagination.pages && styles.pageBtnDisabled]}
            >
              <Text style={styles.pageBtnText}>Next</Text>
              <Ionicons color={colors.textPrimary} name="chevron-forward" size={18} />
            </Pressable>
          </View>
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
  header: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  headerCopy: { alignItems: 'center', flex: 1, gap: 2 },
  title: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  subtitle: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 12, padding: 14 },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { backgroundColor: colors.surfaceSoft, borderRadius: 8, flexBasis: '48%', flexGrow: 1, gap: 4, padding: 10 },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  recordCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 6, padding: 12 },
  recordTop: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'space-between' },
  accountName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(14), fontWeight: '900' },
  qtyText: { color: colors.primary, fontSize: scaleFont(14), fontWeight: '900' },
  recordMetaRow: { flexDirection: 'row', gap: 12, justifyContent: 'space-between' },
  recordMeta: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center' },
  pager: { alignItems: 'center', flexDirection: 'row', gap: 12, justifyContent: 'center' },
  pageBtn: { alignItems: 'center', borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: 4, paddingHorizontal: 12, paddingVertical: 8 },
  pageBtnDisabled: { opacity: 0.45 },
  pageBtnText: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '800' },
  pageInfo: { color: colors.textSecondary, fontSize: scaleFont(13), fontWeight: '900' },
});
