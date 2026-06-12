import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { getAccounts } from '../../store/accounts/accountActions';
import { listProducts } from '../../store/products/productActions';
import { getMyForecast, getTeamForecasts } from '../../store/forecasts/forecastApi';
import { applySharedSales, cleanupSalesDuplicates, deleteSalesMonth, getSalesOverview, listAreas } from '../../store/sales/salesApi';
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
  getOverview,
  getResultTotal,
  isEmptySalesError,
  money,
  monthLabel,
  monthOptions,
  normalizeBreakdown,
  toFilterOptions,
  yearOptions,
} from './salesUtils';

const hasQuantityValue = (item = {}) =>
  item.totalQuantity !== undefined ||
  item.quantity !== undefined ||
  item.qty !== undefined ||
  item.units !== undefined;

const formatBreakdownValue = (item) => {
  if (item.raw?.currency) return `${formatNumber(item.value)} ${item.raw.currency}`;
  return hasQuantityValue(item.raw) ? formatNumber(item.value) : money(item.value);
};

const palette = [colors.primary, colors.secondary, colors.warning, colors.success, '#35bfd4'];

const emptyFilters = (period) => ({
  accountId: '',
  areaId: '',
  channelId: '',
  lineId: '',
  month: String(period.month),
  productId: '',
  year: String(period.year),
});

export default function SalesOverviewScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token || userDetails?.data?.token || '';
  const canManage = canManageStructure(userDetails?.user || userDetails?.data?.user);
  const initialPeriod = useMemo(currentSalesPeriod, []);
  const [filters, setFilters] = useState(() => emptyFilters(initialPeriod));
  const [appliedFilters, setAppliedFilters] = useState(() => emptyFilters(initialPeriod));
  const [filterOptions, setFilterOptions] = useState({ accounts: [], areas: [], channels: [], lines: [], products: [] });
  const [overview, setOverview] = useState({});
  const [monthlyTarget, setMonthlyTarget] = useState(null);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [showRefineModal, setShowRefineModal] = useState(false);
  const [showDivisionsModal, setShowDivisionsModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [cleanupStep, setCleanupStep] = useState('input');
  const [cleanupRunning, setCleanupRunning] = useState(false);
  const [cleanupResult, setCleanupResult] = useState(null);
  const [cleanupError, setCleanupError] = useState('');
  const [cleanupYear, setCleanupYear] = useState('');
  const [cleanupMonth, setCleanupMonth] = useState('');
  const [divisionsStep, setDivisionsStep] = useState('input');
  const [divisionsRunning, setDivisionsRunning] = useState(false);
  const [divisionsResult, setDivisionsResult] = useState(null);
  const [divisionsError, setDivisionsError] = useState('');
  const [divisionsYear, setDivisionsYear] = useState('');
  const [divisionsMonth, setDivisionsMonth] = useState('');
  const [deleteStep, setDeleteStep] = useState('confirm');
  const [deleteRunning, setDeleteRunning] = useState(false);
  const [deleteResult, setDeleteResult] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleteYear, setDeleteYear] = useState('');
  const [deleteMonth, setDeleteMonth] = useState('');
  const years = useMemo(() => yearOptions(initialPeriod.year), [initialPeriod.year]);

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

  const loadOverview = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const result = await getSalesOverview(token, appliedFilters);
      const nextOverview = getOverview(result);
      const total = getResultTotal(result) || Number(nextOverview.recordsCount || nextOverview.totalRecords || nextOverview.count || 0);
      setOverview(nextOverview);
      setNotice(total === 0 ? `No sales data found for ${monthLabel(appliedFilters.month, appliedFilters.year)}.` : '');
    } catch (error) {
      if (isEmptySalesError(error)) {
        setOverview({});
        setNotice(`No sales data found for ${monthLabel(appliedFilters.month, appliedFilters.year)}.`);
        return;
      }
      Alert.alert('Sales overview failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, token]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  // Monthly target comes from the forecast/target structure (phased per month),
  // not from sales records — sales-record target fields only value actual
  // sales at target prices.
  useEffect(() => {
    if (!token || !appliedFilters.year || !appliedFilters.month) {
      setMonthlyTarget(null);
      return;
    }

    const params = { year: Number(appliedFilters.year), month: Number(appliedFilters.month) };
    const request = canManage ? getTeamForecasts(token, params) : getMyForecast(token, params);

    request
      .then((result) => {
        const data = result?.data || result || {};
        const value = canManage
          ? Number(data.totalMonthlyTargetValue)
          : Number(data.totalMonthlyTargetValue ?? data.summaryCards?.targetValue);
        setMonthlyTarget(Number.isFinite(value) ? value : null);
      })
      .catch(() => setMonthlyTarget(null));
  }, [appliedFilters.month, appliedFilters.year, canManage, token]);

  const setFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value }));

  const applyFilters = () => {
    if (!filters.year) {
      Alert.alert('Year required', 'Select a year before applying filters.');
      return;
    }
    setAppliedFilters(filters);
  };

  const clearFilters = () => {
    const next = { ...emptyFilters(initialPeriod), month: '' };
    setFilters(next);
    setAppliedFilters(next);
  };

  const selectedYear = String(appliedFilters.year || filters.year || initialPeriod.year);
  const selectedMonth = String(appliedFilters.month || filters.month || initialPeriod.month);

  const handleOpenRefine = () => {
    setCleanupStep('input');
    setCleanupResult(null);
    setCleanupError('');
    setCleanupYear(selectedYear);
    setCleanupMonth(selectedMonth);
    setShowRefineModal(true);
  };

  const handleOpenDivisions = () => {
    setDivisionsStep('input');
    setDivisionsResult(null);
    setDivisionsError('');
    setDivisionsYear(selectedYear);
    setDivisionsMonth(selectedMonth);
    setShowDivisionsModal(true);
  };

  const handleOpenDelete = () => {
    setDeleteStep('confirm');
    setDeleteResult(null);
    setDeleteError('');
    setDeleteYear(selectedYear);
    setDeleteMonth(selectedMonth);
    setShowDeleteModal(true);
  };

  const requireMaintenancePeriod = (year, month) => {
    if (!year || !month) {
      Alert.alert('Period required', 'Select both year and month before running this action.');
      return false;
    }
    return true;
  };

  const runCleanupDryRun = async () => {
    if (!requireMaintenancePeriod(cleanupYear, cleanupMonth)) return;
    try {
      setCleanupRunning(true);
      setCleanupError('');
      const result = await cleanupSalesDuplicates(token, { year: Number(cleanupYear), month: Number(cleanupMonth), apply: false });
      setCleanupResult(result?.data || result);
      setCleanupStep('review');
    } catch (error) {
      setCleanupError(error.message || 'Could not inspect duplicate sales records.');
    } finally {
      setCleanupRunning(false);
    }
  };

  const runCleanupApply = async () => {
    if (!requireMaintenancePeriod(cleanupYear, cleanupMonth)) return;
    try {
      setCleanupRunning(true);
      setCleanupError('');
      const result = await cleanupSalesDuplicates(token, { year: Number(cleanupYear), month: Number(cleanupMonth) });
      setCleanupResult(result?.data || result);
      setCleanupStep('done');
      loadOverview();
    } catch (error) {
      setCleanupError(error.message || 'Could not refine sales data.');
    } finally {
      setCleanupRunning(false);
    }
  };

  const runDivisionsApply = async () => {
    if (!requireMaintenancePeriod(divisionsYear, divisionsMonth)) return;
    try {
      setDivisionsRunning(true);
      setDivisionsError('');
      const result = await applySharedSales(token, { year: Number(divisionsYear), month: Number(divisionsMonth) });
      setDivisionsResult(result?.data || result);
      setDivisionsStep('done');
      loadOverview();
    } catch (error) {
      setDivisionsError(error.message || 'Could not refine sales divisions.');
    } finally {
      setDivisionsRunning(false);
    }
  };

  const runDeleteMonth = async () => {
    if (!requireMaintenancePeriod(deleteYear, deleteMonth)) return;
    Alert.alert('Delete Month Sales', `Permanently delete all sales records for ${monthLabel(deleteMonth, deleteYear)}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            setDeleteRunning(true);
            setDeleteError('');
            const result = await deleteSalesMonth(token, { year: Number(deleteYear), month: Number(deleteMonth) });
            setDeleteResult(result?.data || result);
            setDeleteStep('done');
            loadOverview();
          } catch (error) {
            setDeleteError(error.message || 'Could not delete month sales.');
          } finally {
            setDeleteRunning(false);
          }
        },
      },
    ]);
  };

  const metrics = [
    { icon: 'package-variant-closed', label: 'Total Quantity', tint: colors.primary, value: formatNumber(overview.totalQuantity || overview.quantity) },
    { icon: 'gift-outline', label: 'FOC Quantity', tint: colors.warning, value: formatNumber(overview.totalFocQuantity || overview.focQuantity || overview.freeQuantity) },
    { icon: 'cash', label: 'CIF USD', tint: colors.success, value: money(overview.totalCalculatedCifUsd || overview.calculatedCifUsd || overview.totalCifUsd) },
    { icon: 'target', label: appliedFilters.month ? `Target (${monthLabel(appliedFilters.month, appliedFilters.year)})` : 'Month Target', tint: colors.primary, value: monthlyTarget == null ? '—' : money(monthlyTarget) },
    { icon: 'shopping-outline', label: 'Value AED', tint: colors.secondary, value: money(overview.totalValueAed || overview.totalWholesaleAed || overview.calculatedWholesaleAed, 'AED') },
    { icon: 'file-document-outline', label: 'Records', tint: colors.primary, value: formatNumber(overview.recordsCount || overview.totalRecords || overview.count) },
  ];

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadOverview} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable onPress={() => navigation.openDrawer()} style={styles.iconButton}>
            <Ionicons color={colors.textPrimary} name="menu" size={27} />
          </Pressable>
          <Text numberOfLines={1} style={styles.title}>Sales Overview</Text>
          <Pressable onPress={() => navigation.navigate('SalesRecords')} style={styles.iconButton}>
            <Ionicons color={colors.textPrimary} name="list-outline" size={24} />
          </Pressable>
        </View>

        <View style={styles.periodCard}>
          <Ionicons color={colors.primary} name="calendar-outline" size={18} />
          <Text style={styles.periodText}>{monthLabel(appliedFilters.month, appliedFilters.year)}</Text>
        </View>

        {canManage ? (
          <View style={styles.topActions}>
            <Pressable onPress={() => navigation.navigate('SalesUpload')} style={styles.uploadAction}>
              <Ionicons color={colors.white} name="cloud-upload-outline" size={17} />
              <Text style={styles.uploadActionText}>Upload Sales</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.filters}>
          <SalesFilterPicker label="Year" onSelect={(year) => setFilter('year', year)} options={years} value={filters.year} />
          <SalesFilterPicker label="Month" onSelect={(month) => setFilter('month', month)} options={[{ label: 'All Months', value: '' }, ...monthOptions]} value={filters.month} />
          <SalesFilterPicker label="Product" onSelect={(productId) => setFilter('productId', productId)} options={[{ label: 'All Products', value: '' }, ...filterOptions.products]} searchable value={filters.productId} />
          <SalesFilterPicker label="Line" onSelect={(lineId) => setFilter('lineId', lineId)} options={[{ label: 'All Lines', value: '' }, ...filterOptions.lines]} searchable value={filters.lineId} />
          <SalesFilterPicker label="Account" onSelect={(accountId) => setFilter('accountId', accountId)} options={[{ label: 'All Accounts', value: '' }, ...filterOptions.accounts]} searchable value={filters.accountId} />
          <SalesFilterPicker label="Channel" onSelect={(channelId) => setFilter('channelId', channelId)} options={[{ label: 'All Channels', value: '' }, ...filterOptions.channels]} searchable value={filters.channelId} />
          <SalesFilterPicker label="Area" onSelect={(areaId) => setFilter('areaId', areaId)} options={[{ label: 'All Areas', value: '' }, ...filterOptions.areas]} searchable value={filters.areaId} />
        </View>

        <View style={styles.filterActions}>
          <Pressable onPress={clearFilters} style={styles.clearButton}>
            <Text style={styles.clearButtonText}>Clear</Text>
          </Pressable>
          <Pressable onPress={applyFilters} style={styles.applyButton}>
            <Text style={styles.applyButtonText}>Apply</Text>
          </Pressable>
        </View>

        {canManage ? (
          <View style={styles.actionRow}>
            <Pressable style={styles.actionBtn} onPress={handleOpenRefine}>
              <View style={[styles.actionBtnIcon, { backgroundColor: '#FFFBEB' }]}>
                <Ionicons name="cut-outline" size={18} color="#D97706" />
              </View>
              <View style={styles.actionBtnCopy}>
                <Text style={styles.actionBtnTitle}>Refine Sales Data</Text>
                <Text style={styles.actionBtnDesc}>Remove duplicate records for a month</Text>
              </View>
              <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
            </Pressable>

            <Pressable style={styles.actionBtn} onPress={handleOpenDivisions}>
              <View style={[styles.actionBtnIcon, { backgroundColor: '#EFF6FF' }]}>
                <Ionicons name="git-branch-outline" size={18} color={colors.primary} />
              </View>
              <View style={styles.actionBtnCopy}>
                <Text style={styles.actionBtnTitle}>Refine Sales Divisions</Text>
                <Text style={styles.actionBtnDesc}>Apply shared sales rules across areas</Text>
              </View>
              <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
            </Pressable>

            <Pressable style={[styles.actionBtn, { borderColor: `${colors.danger}30` }]} onPress={handleOpenDelete}>
              <View style={[styles.actionBtnIcon, { backgroundColor: '#FEF2F2' }]}>
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
              </View>
              <View style={styles.actionBtnCopy}>
                <Text style={[styles.actionBtnTitle, { color: colors.danger }]}>Delete Month Sales</Text>
                <Text style={styles.actionBtnDesc}>Permanently delete all records for a month</Text>
              </View>
              <Ionicons name="chevron-forward" size={14} color={colors.danger} />
            </Pressable>
          </View>
        ) : null}

        {loading ? <ActivityIndicator color={colors.primary} /> : null}
        {notice ? <EmptyNotice message={notice} /> : null}

        <View style={styles.metricGrid}>
          {metrics.map((metric) => <MetricCard key={metric.label} {...metric} />)}
        </View>

        <Breakdown data={normalizeBreakdown(overview.salesByProduct || overview.byProduct, 8)} title="Sales by Product" />
        <Breakdown data={normalizeBreakdown(overview.salesByAccount || overview.byAccount, 10)} title="Sales by Account" />
        <Breakdown data={normalizeBreakdown(overview.salesByChannel || overview.byChannel, 6)} title="Sales by Channel" />
        <Breakdown data={normalizeBreakdown(overview.salesByArea || overview.byArea, 6)} title="Sales by Area" />

        <View style={styles.navRow}>
          <NavButton icon="file-search-outline" label="Sales Table" onPress={() => navigation.navigate('SalesRecords')} />
          <NavButton icon="cloud-upload-outline" label="Uploaded Batches" onPress={() => navigation.navigate('SalesBatches')} />
        </View>
      </ScrollView>
      <MaintenanceModal
        error={cleanupError}
        month={cleanupMonth}
        onClose={() => setShowRefineModal(false)}
        onMonthChange={setCleanupMonth}
        onPrimary={cleanupStep === 'review' ? runCleanupApply : runCleanupDryRun}
        onYearChange={setCleanupYear}
        primaryLabel={cleanupStep === 'review' ? 'Apply Cleanup' : 'Check Duplicates'}
        result={cleanupResult}
        running={cleanupRunning}
        subtitle="Remove duplicate sales records for a selected month."
        title="Refine Sales Data"
        visible={showRefineModal}
        year={cleanupYear}
      />
      <MaintenanceModal
        error={divisionsError}
        month={divisionsMonth}
        onClose={() => setShowDivisionsModal(false)}
        onMonthChange={setDivisionsMonth}
        onPrimary={runDivisionsApply}
        onYearChange={setDivisionsYear}
        primaryLabel="Apply Divisions"
        result={divisionsResult}
        running={divisionsRunning}
        subtitle="Apply shared sales rules across areas for a selected month."
        title="Refine Sales Divisions"
        visible={showDivisionsModal}
        year={divisionsYear}
      />
      <MaintenanceModal
        danger
        error={deleteError}
        month={deleteMonth}
        onClose={() => setShowDeleteModal(false)}
        onMonthChange={setDeleteMonth}
        onPrimary={runDeleteMonth}
        onYearChange={setDeleteYear}
        primaryLabel="Delete Month Sales"
        result={deleteResult}
        running={deleteRunning}
        subtitle="Permanently delete all sales records for a selected month."
        title="Delete Month Sales"
        visible={showDeleteModal}
        year={deleteYear}
      />
    </SafeAreaView>
  );
}

function EmptyNotice({ message }) {
  return (
    <View style={styles.emptyNotice}>
      <Ionicons color={colors.primary} name="information-circle-outline" size={18} />
      <Text style={styles.emptyNoticeText}>{message}</Text>
    </View>
  );
}

function MaintenanceModal({ danger, error, month, onClose, onMonthChange, onPrimary, onYearChange, primaryLabel, result, running, subtitle, title, visible, year }) {
  const summary = result?.summary || result;
  const resultText = summary
    ? Object.entries(summary)
      .filter(([, value]) => ['string', 'number', 'boolean'].includes(typeof value))
      .slice(0, 5)
      .map(([key, value]) => `${key}: ${value}`)
      .join('\n')
    : '';

  return (
    <Modal animationType="fade" onRequestClose={onClose} transparent visible={visible}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>{title}</Text>
              <Text style={styles.modalSubtitle}>{subtitle}</Text>
            </View>
            <Pressable onPress={onClose} style={styles.modalClose}>
              <Ionicons color={colors.textMuted} name="close" size={22} />
            </Pressable>
          </View>
          <View style={styles.modalFields}>
            <View style={styles.modalField}>
              <Text style={styles.modalLabel}>Year</Text>
              <TextInput keyboardType="numeric" onChangeText={onYearChange} placeholder="2026" placeholderTextColor={colors.textMuted} style={styles.modalInput} value={year} />
            </View>
            <View style={styles.modalField}>
              <Text style={styles.modalLabel}>Month</Text>
              <TextInput keyboardType="numeric" onChangeText={onMonthChange} placeholder="6" placeholderTextColor={colors.textMuted} style={styles.modalInput} value={month} />
            </View>
          </View>
          {error ? <Text style={styles.modalError}>{error}</Text> : null}
          {resultText ? <Text style={styles.modalResult}>{resultText}</Text> : null}
          <View style={styles.modalActions}>
            <Pressable onPress={onClose} style={styles.modalSecondary}>
              <Text style={styles.modalSecondaryText}>Close</Text>
            </Pressable>
            <Pressable disabled={running} onPress={onPrimary} style={[styles.modalPrimary, danger && styles.modalDanger, running && styles.disabledButton]}>
              {running ? <ActivityIndicator color={colors.white} size="small" /> : <Text style={styles.modalPrimaryText}>{primaryLabel}</Text>}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function MetricCard({ icon, label, tint, value }) {
  return (
    <View style={styles.metricCard}>
      <View style={[styles.metricIcon, { backgroundColor: `${tint}16` }]}>
        <MaterialCommunityIcons color={tint} name={icon} size={22} />
      </View>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text numberOfLines={1} style={styles.metricValue}>{value}</Text>
    </View>
  );
}

function Breakdown({ data, title }) {
  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {data.map((item, index) => {
        const accountNames = Array.isArray(item.raw?.shipToAccountNames)
          ? item.raw.shipToAccountNames.join(', ')
          : item.raw?.shipToAccountName;
        return (
          <View key={item.id} style={styles.breakdownRow}>
            <View style={styles.breakdownCopy}>
              <Text numberOfLines={1} style={styles.breakdownLabel}>{item.label}</Text>
              {title === 'Sales by Account' && accountNames ? (
                <Text numberOfLines={1} style={styles.breakdownMeta}>{accountNames}</Text>
              ) : null}
              <View style={styles.track}>
                <View style={[styles.bar, { backgroundColor: palette[index % palette.length], width: `${Math.max(8, item.percent || 10)}%` }]} />
              </View>
            </View>
            <Text style={styles.breakdownValue}>{formatBreakdownValue(item)}</Text>
          </View>
        );
      })}
      {!data.length ? <Text style={styles.emptyText}>No sales breakdown found.</Text> : null}
    </View>
  );
}

function NavButton({ icon, label, onPress }) {
  return (
    <Pressable onPress={onPress} style={styles.navButton}>
      <MaterialCommunityIcons color={colors.primary} name={icon} size={20} />
      <Text style={styles.navText}>{label}</Text>
    </Pressable>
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
  topActions: { flexDirection: 'row', gap: 10 },
  uploadAction: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: 12, elevation: 4, flex: 1, flexDirection: 'row', gap: 8, justifyContent: 'center', minHeight: 48, shadowColor: colors.primary, shadowOffset: { height: 4, width: 0 }, shadowOpacity: 0.18, shadowRadius: 10 },
  uploadActionText: { color: colors.white, fontSize: scaleFont(14), fontWeight: '900' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterActions: { flexDirection: 'row', gap: 10 },
  clearButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flex: 1, minHeight: 44, justifyContent: 'center' },
  clearButtonText: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  applyButton: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: 8, flex: 1, minHeight: 44, justifyContent: 'center' },
  applyButtonText: { color: colors.white, fontSize: scaleFont(13), fontWeight: '900' },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  actionBtn: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 12, borderWidth: 1, elevation: 2, flex: 1, flexDirection: 'row', gap: 12, minWidth: 200, padding: 14, shadowColor: colors.shadow, shadowOffset: { height: 2, width: 0 }, shadowOpacity: 0.08, shadowRadius: 6 },
  actionBtnIcon: { alignItems: 'center', borderRadius: 10, height: 40, justifyContent: 'center', width: 40 },
  actionBtnCopy: { flex: 1 },
  actionBtnTitle: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '700', marginBottom: 2 },
  actionBtnDesc: { color: colors.textSecondary, fontSize: scaleFont(11) },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: globalWidth('2%') },
  metricCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, elevation: 2, flexBasis: '48%', flexGrow: 1, gap: 6, padding: globalWidth('3%'), shadowColor: colors.shadow, shadowOffset: { height: 2, width: 0 }, shadowOpacity: 0.08, shadowRadius: 6 },
  metricIcon: { alignItems: 'center', borderRadius: 8, height: 36, justifyContent: 'center', width: 36 },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '900' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(17), fontWeight: '900' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 10, padding: globalWidth('3.5%') },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(15), fontWeight: '900' },
  breakdownRow: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  breakdownCopy: { flex: 1, gap: 5 },
  breakdownLabel: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '900' },
  breakdownMeta: { color: colors.textMuted, fontSize: scaleFont(10), fontWeight: '700' },
  track: { backgroundColor: colors.surfaceSoft, borderRadius: 10, height: 8, overflow: 'hidden' },
  bar: { borderRadius: 10, height: '100%' },
  breakdownValue: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '900' },
  navRow: { flexDirection: 'row', gap: 10 },
  navButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flex: 1, flexDirection: 'row', gap: 8, justifyContent: 'center', minHeight: 46 },
  navText: { color: colors.primary, fontSize: scaleFont(12), fontWeight: '900' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(12), textAlign: 'center' },
  emptyNotice: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: 8, padding: globalWidth('3%') },
  emptyNoticeText: { color: colors.textSecondary, flex: 1, fontSize: scaleFont(12), fontWeight: '800' },
  modalBackdrop: { alignItems: 'center', backgroundColor: 'rgba(7, 18, 47, 0.42)', flex: 1, justifyContent: 'center', padding: 18 },
  modalCard: { backgroundColor: colors.white, borderRadius: 16, gap: 14, maxWidth: 520, padding: 18, width: '100%' },
  modalHeader: { alignItems: 'flex-start', flexDirection: 'row', gap: 12, justifyContent: 'space-between' },
  modalTitle: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  modalSubtitle: { color: colors.textSecondary, fontSize: scaleFont(12), lineHeight: 18, marginTop: 4 },
  modalClose: { alignItems: 'center', height: 34, justifyContent: 'center', width: 34 },
  modalFields: { flexDirection: 'row', gap: 10 },
  modalField: { flex: 1, gap: 6 },
  modalLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '900', textTransform: 'uppercase' },
  modalInput: { backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 10, borderWidth: 1, color: colors.textPrimary, fontSize: scaleFont(15), fontWeight: '800', minHeight: 46, paddingHorizontal: 12 },
  modalError: { backgroundColor: '#FEF2F2', borderRadius: 10, color: colors.danger, fontSize: scaleFont(12), fontWeight: '800', padding: 12 },
  modalResult: { backgroundColor: colors.surfaceSoft, borderRadius: 10, color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800', lineHeight: 19, padding: 12 },
  modalActions: { flexDirection: 'row', gap: 10 },
  modalSecondary: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 10, borderWidth: 1, flex: 1, justifyContent: 'center', minHeight: 46 },
  modalSecondaryText: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  modalPrimary: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: 10, flex: 1, justifyContent: 'center', minHeight: 46 },
  modalDanger: { backgroundColor: colors.danger },
  modalPrimaryText: { color: colors.white, fontSize: scaleFont(13), fontWeight: '900' },
  disabledButton: { opacity: 0.7 },
});
