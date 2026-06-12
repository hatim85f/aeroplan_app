import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { getAccounts } from '../../store/accounts/accountActions';
import { listProducts } from '../../store/products/productActions';
import { listAreas, listSalesChannelItems } from '../../store/sales/salesApi';
import { listSalesChannels } from '../../store/salesChannels/salesChannelActions';
import { getLines } from '../../store/teams/teamActions';
import { getAccountId, getAccountName as getAccountOptionName } from '../accounts/accountUtils';
import { asProductList, getProductId, getProductName as getProductOptionName } from '../products/productUtils';
import { asSalesChannelList, getSalesChannelId, getSalesChannelName } from '../salesChannels/salesChannelUtils';
import SalesFilterPicker from './SalesFilterPicker';
import {
  currentSalesPeriod,
  formatNumber,
  getList,
  getPagination,
  isEmptySalesError,
  isEmptySalesResult,
  money,
  monthLabel,
  monthOptions,
  toFilterOptions,
  yearOptions,
} from './salesUtils';

const pageSize = 25;

const emptyFilters = (period) => ({
  accountId: '',
  areaId: '',
  channelId: '',
  lineId: '',
  month: String(period.month),
  productId: '',
  year: String(period.year),
});

const getItemId = (item = {}, index = 0) =>
  item._id || item.id || `${item.channelId || 'channel'}-${item.productId || item.itemName || index}`;

const usd = (value) => money(value, 'USD');
const aed = (value) => money(value, 'AED');

export default function SalesRecordsScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const period = useMemo(currentSalesPeriod, []);
  const [rows, setRows] = useState([]);
  const [filters, setFilters] = useState(() => emptyFilters(period));
  const [appliedFilters, setAppliedFilters] = useState(() => emptyFilters(period));
  const [filterOptions, setFilterOptions] = useState({ accounts: [], areas: [], channels: [], lines: [], products: [] });
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const years = useMemo(() => yearOptions(period.year), [period.year]);

  useEffect(() => {
    if (!token) return;

    const loadFilterOptions = async () => {
      const [productResult, accountResult, channelResult, lineResult, areaResult] = await Promise.all([
        listProducts(token, { limit: 300, status: 'active' }).catch(() => null),
        getAccounts(token, { limit: 300 }).catch(() => null),
        listSalesChannels(token, { limit: 200, status: 'active' }).catch(() => null),
        getLines(token).catch(() => null),
        listAreas(token, { status: 'active' }).catch(() => null),
      ]);
      const lineList =
        lineResult?.lines ||
        lineResult?.data?.lines ||
        (Array.isArray(lineResult?.data) ? lineResult.data : null) ||
        (Array.isArray(lineResult) ? lineResult : []);
      const areaList =
        areaResult?.areas ||
        areaResult?.data?.areas ||
        (Array.isArray(areaResult?.data) ? areaResult.data : null) ||
        (Array.isArray(areaResult) ? areaResult : []);

      setFilterOptions({
        accounts: toFilterOptions(getList(accountResult, ['accounts']), { getLabel: getAccountOptionName, getValue: getAccountId }),
        areas: areaList
          .map((a) => ({ label: a.areaName || a.area || a.name || 'Area', value: a._id || a.id || a.areaId || '' }))
          .filter((a) => a.label && a.value)
          .sort((x, y) => x.label.localeCompare(y.label, undefined, { sensitivity: 'base' })),
        channels: toFilterOptions(asSalesChannelList(channelResult), { getLabel: getSalesChannelName, getValue: getSalesChannelId }),
        lines: lineList
          .map((l) => ({ label: l.lineName || l.name || 'Line', value: l._id || l.id || l.lineId || '' }))
          .filter((l) => l.label && l.value)
          .sort((x, y) => x.label.localeCompare(y.label, undefined, { sensitivity: 'base' })),
        products: toFilterOptions(asProductList(productResult), { getLabel: getProductOptionName, getValue: getProductId }),
      });
    };

    loadFilterOptions();
  }, [token]);

  const loadRows = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const result = await listSalesChannelItems(token, { ...appliedFilters, page, limit: pageSize });
      const nextRows = getList(result, ['channelItems', 'salesChannelItems', 'items', 'records']);
      setRows(nextRows);
      setPagination(getPagination(result, { page, total: nextRows.length }));
      setNotice(isEmptySalesResult(result, ['channelItems', 'salesChannelItems', 'items', 'records']) ? 'No sales table rows found for these filters.' : '');
    } catch (error) {
      if (isEmptySalesError(error)) {
        setRows([]);
        setPagination({ page: 1, pages: 1, total: 0 });
        setNotice('No sales table rows found for these filters.');
        return;
      }
      Alert.alert('Sales table failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, page, token]);

  useEffect(() => {
    loadRows();
  }, [loadRows]);

  const updateFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value }));

  const applyFilters = () => {
    if (!filters.year) {
      Alert.alert('Year required', 'Select a year before applying filters.');
      return;
    }
    setPage(1);
    setAppliedFilters(filters);
  };

  const clearFilters = () => {
    const next = { ...emptyFilters(period), month: '' };
    setFilters(next);
    setAppliedFilters(next);
    setPage(1);
  };

  const canGoBack = page > 1;
  const canGoForward = page < Number(pagination.pages || 1);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <FlatList
        contentContainerStyle={styles.container}
        data={rows}
        keyExtractor={(item, index) => getItemId(item, index)}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Pressable onPress={() => navigation.openDrawer()} style={styles.iconButton}>
                <Ionicons color={colors.textPrimary} name="menu" size={27} />
              </Pressable>
              <Text numberOfLines={1} style={styles.title}>Sales Table</Text>
              <Pressable onPress={() => navigation.navigate('SalesOverview')} style={styles.iconButton}>
                <Ionicons color={colors.textPrimary} name="pie-chart-outline" size={24} />
              </Pressable>
            </View>

            <View style={styles.periodCard}>
              <Ionicons color={colors.primary} name="calendar-outline" size={18} />
              <Text style={styles.periodText}>{monthLabel(appliedFilters.month, appliedFilters.year)}</Text>
            </View>

            <View style={styles.filterGrid}>
              <SalesFilterPicker label="Year" onSelect={(v) => updateFilter('year', v)} options={years} value={filters.year} />
              <SalesFilterPicker label="Month" onSelect={(v) => updateFilter('month', v)} options={[{ label: 'All Months', value: '' }, ...monthOptions]} value={filters.month} />
              <SalesFilterPicker label="Channel" onSelect={(v) => updateFilter('channelId', v)} options={[{ label: 'All Channels', value: '' }, ...filterOptions.channels]} searchable value={filters.channelId} />
              <SalesFilterPicker label="Account" onSelect={(v) => updateFilter('accountId', v)} options={[{ label: 'All Accounts', value: '' }, ...filterOptions.accounts]} searchable value={filters.accountId} />
              <SalesFilterPicker label="Product" onSelect={(v) => updateFilter('productId', v)} options={[{ label: 'All Products', value: '' }, ...filterOptions.products]} searchable value={filters.productId} />
              <SalesFilterPicker label="Line" onSelect={(v) => updateFilter('lineId', v)} options={[{ label: 'All Lines', value: '' }, ...filterOptions.lines]} searchable value={filters.lineId} />
              <SalesFilterPicker label="Area" onSelect={(v) => updateFilter('areaId', v)} options={[{ label: 'All Areas', value: '' }, ...filterOptions.areas]} searchable value={filters.areaId} />
            </View>

            <View style={styles.filterActions}>
              <Pressable onPress={clearFilters} style={styles.clearButton}>
                <Text style={styles.clearButtonText}>Clear</Text>
              </Pressable>
              <Pressable onPress={applyFilters} style={styles.applyButton}>
                <Text style={styles.applyButtonText}>Apply</Text>
              </Pressable>
            </View>

            <View style={styles.listMeta}>
              <Text style={styles.totalText}>{formatNumber(pagination.total || rows.length)} Rows</Text>
              <Text style={styles.totalText}>Page {pagination.page || page} of {Math.max(1, pagination.pages || 1)}</Text>
            </View>
            {loading ? <ActivityIndicator color={colors.primary} /> : null}
          </>
        }
        ListEmptyComponent={!loading ? <Empty message={notice} /> : null}
        ListFooterComponent={
          <View style={styles.paginationRow}>
            <PageButton disabled={!canGoBack} icon="chevron-back" label="Prev" onPress={() => setPage((current) => Math.max(1, current - 1))} />
            <PageButton disabled={!canGoForward} icon="chevron-forward" label="Next" onPress={() => setPage((current) => current + 1)} reverse />
          </View>
        }
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadRows} />}
        renderItem={({ item }) => (
          <SalesTableCard
            item={item}
            onPress={() => navigation.navigate('ProductSalesRecords', {
              accountId: appliedFilters.accountId || '',
              channelId: item.channelId,
              channelName: item.channelName,
              itemName: item.itemName,
              month: appliedFilters.month || '',
              productId: item.productId,
              year: appliedFilters.year || '',
            })}
          />
        )}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

function SalesTableCard({ item, onPress }) {
  return (
    <Pressable onPress={onPress} style={styles.rowCard}>
      <View style={styles.rowTop}>
        <Text numberOfLines={1} style={styles.channelName}>{item.channelName || 'Sales Channel'}</Text>
        {item.targetValueBasis ? <Text style={styles.basisBadge}>{item.targetValueBasis}</Text> : null}
      </View>
      <Text numberOfLines={2} style={styles.itemName}>{item.itemName || 'Item'}</Text>
      <View style={styles.metricGrid}>
        <Metric label="CIF" value={usd(item.cif)} />
        <Metric label="Target CIF" value={usd(item.target_CIF)} />
        <Metric label="QTY" value={formatNumber(item.qty)} />
        <Metric label="Value" value={aed(item.value)} />
      </View>
      <View style={styles.detailRow}>
        {item.totalRecords !== undefined ? <Text style={styles.detailText}>Records {formatNumber(item.totalRecords)}</Text> : null}
        {item.focQty !== undefined ? <Text style={styles.detailText}>FOC {formatNumber(item.focQty)}</Text> : null}
        {onPress ? (
          <View style={styles.viewRecordsHint}>
            <Text style={styles.viewRecordsText}>View records</Text>
            <Ionicons color={colors.primary} name="chevron-forward" size={14} />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

function Metric({ label, value }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text numberOfLines={1} style={styles.metricValue}>{value}</Text>
    </View>
  );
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

function Empty({ message }) {
  return (
    <View style={styles.emptyCard}>
      <Ionicons color={colors.textMuted} name="grid-outline" size={38} />
      <Text style={styles.emptyTitle}>No sales table rows</Text>
      <Text style={styles.emptyText}>{message || 'Adjust filters and try again.'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  iconButton: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(18), fontWeight: '900', textAlign: 'center' },
  periodCard: { alignItems: 'center', alignSelf: 'flex-start', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingVertical: 9 },
  periodText: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  filterGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterActions: { flexDirection: 'row', gap: 10 },
  clearButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flex: 1, justifyContent: 'center', minHeight: 44 },
  clearButtonText: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  applyButton: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: 8, flex: 1, justifyContent: 'center', minHeight: 44 },
  applyButtonText: { color: colors.white, fontSize: scaleFont(13), fontWeight: '900' },
  listMeta: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  totalText: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  rowCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 9, padding: globalWidth('3.5%') },
  rowTop: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  channelName: { color: colors.primary, flex: 1, fontSize: scaleFont(12), fontWeight: '900', textTransform: 'uppercase' },
  basisBadge: { backgroundColor: colors.surfaceSoft, borderRadius: 6, color: colors.textSecondary, fontSize: scaleFont(10), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 4 },
  itemName: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { backgroundColor: colors.surfaceSoft, borderRadius: 8, flexBasis: '46%', flexGrow: 1, padding: 9 },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(10), fontWeight: '900' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '900', marginTop: 3 },
  detailRow: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  detailText: { color: colors.textMuted, fontSize: scaleFont(11), fontWeight: '800' },
  viewRecordsHint: { alignItems: 'center', flexDirection: 'row', gap: 2, marginLeft: 'auto' },
  viewRecordsText: { color: colors.primary, fontSize: scaleFont(11), fontWeight: '900' },
  emptyCard: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 10, padding: globalWidth('6%') },
  emptyTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center' },
  paginationRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  pageButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('1%'), minHeight: globalWidth('10.3%'), paddingHorizontal: globalWidth('3%') },
  pageButtonDisabled: { opacity: 0.45 },
  pageButtonText: { color: colors.primary, fontSize: scaleFont(12), fontWeight: '900' },
});
