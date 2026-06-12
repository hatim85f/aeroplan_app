import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { navigateBack } from '../../navigation/navigationUtils';
import { listOrders } from '../../store/orders/orderActions';
import {
  asOrderList,
  formatDate,
  formatNumber,
  getOrderAccountName,
  getOrderChannelName,
  getOrderId,
  getOrderRepName,
  getTotal,
  money,
} from './orderUtils';

const pageSize = 20;

const toDatePayload = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const parseDateValue = (value) => {
  if (!value) return new Date();
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
};

const formatDateLabel = (value) => {
  if (!value) return '';
  const parsed = parseDateValue(value);
  return parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

const getPreviousMonthRange = () => {
  const now = new Date();
  return {
    dateFrom: toDatePayload(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
    dateTo: toDatePayload(new Date(now.getFullYear(), now.getMonth(), 0)),
  };
};

export default function OrdersHistoryScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const initialRange = useMemo(getPreviousMonthRange, []);
  const [orders, setOrders] = useState([]);
  const [summaryOrders, setSummaryOrders] = useState([]);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [status, setStatus] = useState('');
  const [dateFrom, setDateFrom] = useState(initialRange.dateFrom);
  const [dateTo, setDateTo] = useState(initialRange.dateTo);
  const [activeDateField, setActiveDateField] = useState(null);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(false);

  const loadOrders = useCallback(async () => {
    if (!token) return;

    if (parseDateValue(dateTo) < parseDateValue(dateFrom)) {
      Alert.alert('Invalid dates', 'End date must be on or after start date.');
      return;
    }

    try {
      setLoading(true);
      const baseParams = {
        search: appliedSearch,
        status,
        dateFrom,
        dateTo,
      };
      const [result, summaryResult] = await Promise.all([
        listOrders(token, {
          ...baseParams,
          page,
          limit: pageSize,
        }),
        listOrders(token, {
          ...baseParams,
          page: 1,
          limit: 1000,
        }).catch(() => null),
      ]);
      const nextOrders = asOrderList(result);
      const nextSummaryOrders = summaryResult ? asOrderList(summaryResult) : nextOrders;
      setOrders(nextOrders);
      setSummaryOrders(nextSummaryOrders);
      setPagination(result.pagination || result.data?.pagination || { page, pages: 1, total: nextOrders.length });
    } catch (error) {
      Alert.alert('Order history failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, dateFrom, dateTo, page, status, token]);

  useFocusEffect(useCallback(() => {
    loadOrders();
  }, [loadOrders]));

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setAppliedSearch(search.trim());
    }, 400);

    return () => clearTimeout(timer);
  }, [search]);

  const handleDateChange = (event, selectedDate) => {
    const field = activeDateField;
    setActiveDateField(null);
    if (!field || event.type === 'dismissed' || !selectedDate) return;

    const nextValue = toDatePayload(selectedDate);
    setPage(1);
    if (field === 'dateFrom') {
      setDateFrom(nextValue);
    } else {
      setDateTo(nextValue);
    }
  };

  const visibleOrders = useMemo(() => orders, [orders]);
  const summaryStats = useMemo(() => (
    summaryOrders.reduce((summary, order) => ({
      totalCifUsd: summary.totalCifUsd + Number(getTotal(order, 'totalCifUsd') || 0),
      totalUaeValue: summary.totalUaeValue + Number(getTotal(order, 'totalWholesaleAed') || 0),
    }), {
      totalCifUsd: 0,
      totalUaeValue: 0,
    })
  ), [summaryOrders]);
  const canGoBack = page > 1;
  const canGoForward = page < Number(pagination.pages || 1);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <FlatList
        contentContainerStyle={styles.container}
        data={visibleOrders}
        keyExtractor={(item, index) => getOrderId(item) || `${item.orderNumber || 'order'}-${index}`}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Pressable onPress={() => navigateBack(navigation, 'Orders')} style={styles.iconButton}>
                <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
              </Pressable>
              <View style={styles.headerCopy}>
                <Text style={styles.title}>Orders History</Text>
                <Text style={styles.subtitle}>Browse older orders by date range</Text>
              </View>
              <View style={styles.iconButton} />
            </View>

            <View style={styles.rangeCard}>
              <Text style={styles.sectionTitle}>Date Range</Text>
              <View style={styles.dateRow}>
                <DateField label="Start Date" onPress={() => setActiveDateField('dateFrom')} value={dateFrom} />
                <DateField label="End Date" onPress={() => setActiveDateField('dateTo')} value={dateTo} />
              </View>
              <AppButton disabled={loading} onPress={loadOrders} title="Apply Range" style={styles.applyButton} />
            </View>

            <View style={styles.summaryGrid}>
              <SummaryBox
                accentColor={colors.warning}
                icon="receipt-outline"
                label="Orders"
                value={formatNumber(pagination.total || visibleOrders.length)}
              />
              <SummaryBox
                accentColor={colors.success}
                icon="cash-outline"
                label="CIF"
                value={money(summaryStats.totalCifUsd)}
              />
              <SummaryBox
                accentColor={colors.primary}
                icon="business-outline"
                label="UAE Value"
                value={money(summaryStats.totalUaeValue)}
              />
            </View>

            <View style={styles.searchBox}>
              <Ionicons color={colors.textMuted} name="search" size={19} />
              <TextInput
                onChangeText={setSearch}
                placeholder="Search history..."
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
                value={search}
              />
            </View>

            <View style={styles.filterWrap}>
              {[
                { label: 'All', value: '' },
                { label: 'Created', value: 'created' },
                { label: 'Matched', value: 'matched_in_sales' },
              ].map((option) => (
                <FilterChip
                  active={status === option.value}
                  key={option.label}
                  label={option.label}
                  onPress={() => {
                    setPage(1);
                    setStatus(option.value);
                  }}
                />
              ))}
            </View>

            <View style={styles.listMeta}>
              <Text style={styles.totalText}>{formatDateLabel(dateFrom)} - {formatDateLabel(dateTo)}</Text>
              <Text style={styles.totalText}>Page {pagination.page || page} of {Math.max(1, pagination.pages || 1)}</Text>
            </View>

            {activeDateField ? (
              <DateTimePicker
                mode="date"
                onChange={handleDateChange}
                value={parseDateValue(activeDateField === 'dateFrom' ? dateFrom : dateTo)}
              />
            ) : null}
          </>
        }
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadOrders} />}
        renderItem={({ item }) => (
          <OrderCard
            onPress={() => navigation.navigate('OrderDetails', { orderId: getOrderId(item), order: item })}
            order={item}
          />
        )}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No history found</Text>
              <Text style={styles.emptyText}>Adjust the date range or filters.</Text>
            </View>
          ) : null
        }
        ListFooterComponent={
          <View style={styles.paginationRow}>
            <Pressable
              disabled={!canGoBack}
              onPress={() => setPage((current) => Math.max(1, current - 1))}
              style={[styles.pageButton, !canGoBack && styles.pageButtonDisabled]}
            >
              <Ionicons color={colors.primary} name="chevron-back" size={18} />
              <Text style={styles.pageButtonText}>Prev</Text>
            </Pressable>
            <Pressable
              disabled={!canGoForward}
              onPress={() => setPage((current) => current + 1)}
              style={[styles.pageButton, !canGoForward && styles.pageButtonDisabled]}
            >
              <Text style={styles.pageButtonText}>Next</Text>
              <Ionicons color={colors.primary} name="chevron-forward" size={18} />
            </Pressable>
          </View>
        }
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

function DateField({ label, onPress, value }) {
  return (
    <View style={styles.dateField}>
      <Text style={styles.dateLabel}>{label}</Text>
      <Pressable onPress={onPress} style={styles.dateInput}>
        <Text numberOfLines={1} style={styles.dateText}>{formatDateLabel(value) || 'Select date'}</Text>
        <Ionicons color={colors.textSecondary} name="calendar-outline" size={18} />
      </Pressable>
    </View>
  );
}

function FilterChip({ active, label, onPress }) {
  return (
    <Pressable onPress={onPress} style={[styles.filterChip, active && styles.filterChipActive]}>
      <Text style={[styles.filterText, active && styles.filterTextActive]}>{label}</Text>
    </Pressable>
  );
}

function OrderCard({ onPress, order }) {
  const status = order.status || 'created';

  return (
    <Pressable onPress={onPress} style={styles.orderCard}>
      <View style={styles.cardTop}>
        <Text style={styles.orderNumber}>{order.orderNumber || 'New Order'}</Text>
        <Text style={status === 'matched_in_sales' ? styles.matchedPill : styles.createdPill}>
          {status === 'matched_in_sales' ? 'Matched' : 'Created'}
        </Text>
      </View>
      <Text numberOfLines={1} style={styles.accountName}>{getOrderAccountName(order)}</Text>
      <View style={styles.infoRow}>
        <MaterialCommunityIcons color={colors.primary} name="tag-outline" size={14} />
        <Text style={styles.infoText}>{getOrderChannelName(order)}</Text>
        <MaterialCommunityIcons color={colors.textMuted} name="calendar-month-outline" size={14} />
        <Text style={styles.infoText}>{formatDate(order.orderDate || order.createdAt)}</Text>
      </View>
      <Text style={styles.repText}>{getOrderRepName(order)}</Text>
      <View style={styles.metricGrid}>
        <Metric label="Qty" value={formatNumber(getTotal(order, 'totalQuantity'))} />
        <Metric label="USD" value={money(getTotal(order, 'totalCifUsd'))} />
        <Metric label="AED Wh." value={money(getTotal(order, 'totalWholesaleAed'))} />
        <Metric label="AED Retail" value={money(getTotal(order, 'totalRetailAed'))} />
      </View>
    </Pressable>
  );
}

function Metric({ label, value }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

function SummaryBox({ accentColor, icon, label, value }) {
  return (
    <View style={styles.summaryBox}>
      <View style={styles.summaryIcon}>
        <Ionicons color={accentColor} name={icon} size={18} />
      </View>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text numberOfLines={1} style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', gap: globalWidth('3%') },
  iconButton: { alignItems: 'center', height: globalWidth('11.3%'), justifyContent: 'center', width: globalWidth('11.3%') },
  headerCopy: { alignItems: 'center', flex: 1 },
  title: { color: colors.textPrimary, fontSize: scaleFont(20), fontWeight: '900' },
  subtitle: { color: colors.textSecondary, fontSize: scaleFont(12), marginTop: 3 },
  rangeCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: globalWidth('2.4%'), marginTop: 8, padding: globalWidth('3.4%') },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(15), fontWeight: '900' },
  dateRow: { flexDirection: 'row', gap: globalWidth('2%') },
  dateField: { flex: 1, gap: 6 },
  dateLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '900' },
  dateInput: { alignItems: 'center', backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('1.5%'), minHeight: globalWidth('11%'), paddingHorizontal: globalWidth('2.4%') },
  dateText: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(11), fontWeight: '800' },
  applyButton: { borderRadius: 8, minHeight: globalWidth('10.5%') },
  summaryGrid: { flexDirection: 'row', gap: globalWidth('2%'), marginTop: 8 },
  summaryBox: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, elevation: 3, flex: 1, gap: 5, minHeight: globalWidth('22%'), padding: globalWidth('2.4%'), shadowColor: colors.shadow, shadowOffset: { height: 3, width: 0 }, shadowOpacity: 0.12, shadowRadius: 8 },
  summaryIcon: { alignItems: 'center', backgroundColor: colors.primaryLight, borderRadius: 7, height: 28, justifyContent: 'center', width: 28 },
  summaryLabel: { color: colors.textSecondary, fontSize: scaleFont(10), fontWeight: '900' },
  summaryValue: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '900' },
  searchBox: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('2%'), marginTop: 8, minHeight: globalWidth('12.3%'), paddingHorizontal: globalWidth('3%') },
  searchInput: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13) },
  filterWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: globalWidth('2%'), marginTop: 6 },
  filterChip: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, paddingHorizontal: globalWidth('3%'), paddingVertical: globalWidth('2%') },
  filterChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '900' },
  filterTextActive: { color: colors.white },
  listMeta: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  totalText: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  orderCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 8, padding: globalWidth('3.5%') },
  cardTop: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  orderNumber: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(14), fontWeight: '900' },
  accountName: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  infoRow: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  infoText: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  repText: { color: colors.textSecondary, fontSize: scaleFont(12) },
  metricGrid: { flexDirection: 'row', gap: globalWidth('2%') },
  metric: { backgroundColor: colors.surfaceSoft, borderRadius: 8, flex: 1, padding: globalWidth('2%') },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(10), fontWeight: '900' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '900', marginTop: 3 },
  createdPill: { backgroundColor: colors.primaryLight, borderRadius: 7, color: colors.primary, fontSize: scaleFont(11), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 4 },
  matchedPill: { backgroundColor: '#dff8ec', borderRadius: 7, color: '#087a45', fontSize: scaleFont(11), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 4 },
  emptyCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 8, padding: globalWidth('4.6%') },
  emptyTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13) },
  paginationRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  pageButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('1%'), minHeight: globalWidth('10.3%'), paddingHorizontal: globalWidth('3%') },
  pageButtonDisabled: { opacity: 0.45 },
  pageButtonText: { color: colors.primary, fontSize: scaleFont(12), fontWeight: '900' },
});
