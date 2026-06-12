import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, SafeAreaView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { deleteSalesBatch, listSalesBatches } from '../../store/sales/salesApi';
import SalesFilterPicker from './SalesFilterPicker';
import { currentSalesPeriod, formatDateTime, formatNumber, getId, getList, getPagination, isEmptySalesError, isEmptySalesResult, monthLabel, monthOptions, yearOptions } from './salesUtils';

const pageSize = 20;

const statusOptions = [
  { label: 'All Statuses', value: '' },
  { label: 'Completed', value: 'completed' },
  { label: 'Completed With Errors', value: 'completed_with_errors' },
  { label: 'Processing', value: 'processing' },
  { label: 'Failed', value: 'failed' },
  { label: 'Inactive', value: 'inactive' },
];

const emptyFilters = (period) => ({
  month: '',
  search: '',
  status: '',
  year: String(period.year),
});

export default function SalesUploadBatchesScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const canManage = canManageStructure(userDetails?.user);
  const period = useMemo(currentSalesPeriod, []);
  const [batches, setBatches] = useState([]);
  const [filters, setFilters] = useState(() => emptyFilters(period));
  const [appliedFilters, setAppliedFilters] = useState(() => emptyFilters(period));
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const years = useMemo(() => yearOptions(period.year), [period.year]);

  const loadBatches = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const result = await listSalesBatches(token, { ...appliedFilters, page, limit: pageSize });
      const nextBatches = getList(result, ['uploadBatches', 'batches']);
      setBatches(nextBatches);
      setPagination(getPagination(result, { page, total: nextBatches.length }));
      setNotice(isEmptySalesResult(result, ['uploadBatches', 'batches']) ? `No upload batches found for ${monthLabel(appliedFilters.month, appliedFilters.year)}.` : '');
    } catch (error) {
      if (isEmptySalesError(error)) {
        setBatches([]);
        setPagination({ page: 1, pages: 1, total: 0 });
        setNotice(`No upload batches found for ${monthLabel(appliedFilters.month, appliedFilters.year)}.`);
        return;
      }

      Alert.alert('Sales batches failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, page, token]);

  useEffect(() => {
    loadBatches();
  }, [loadBatches]);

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
    const next = emptyFilters(period);
    setFilters(next);
    setAppliedFilters(next);
    setPage(1);
  };

  const handleDelete = (batch) => {
    const batchId = getId(batch);
    if (!batchId) return;
    Alert.alert('Delete Batch', `Delete or deactivate "${batch.fileName || batch.originalFileName || 'this batch'}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteSalesBatch(token, batchId);
            loadBatches();
          } catch (error) {
            Alert.alert('Delete failed', error.message);
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <FlatList
        contentContainerStyle={styles.container}
        data={batches}
        keyExtractor={(item, index) => getId(item) || `${item.fileName || 'batch'}-${index}`}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Pressable onPress={() => navigation.openDrawer()} style={styles.iconButton}>
                <Ionicons color={colors.textPrimary} name="menu" size={27} />
              </Pressable>
              <Text numberOfLines={1} style={styles.title}>Uploaded Batches</Text>
              <Pressable onPress={() => navigation.navigate('SalesRecords')} style={styles.iconButton}>
                <Ionicons color={colors.textPrimary} name="list-outline" size={23} />
              </Pressable>
            </View>

            <View style={styles.searchBox}>
              <Ionicons color={colors.textMuted} name="search" size={18} />
              <TextInput
                onChangeText={(value) => updateFilter('search', value)}
                placeholder="Search file, uploader, status..."
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
                value={filters.search}
              />
              {filters.search ? (
                <Pressable onPress={() => updateFilter('search', '')}>
                  <Ionicons color={colors.textMuted} name="close-circle" size={18} />
                </Pressable>
              ) : null}
            </View>

            <View style={styles.filterGrid}>
              <SalesFilterPicker label="Year" onSelect={(v) => updateFilter('year', v)} options={years} value={filters.year} />
              <SalesFilterPicker label="Month" onSelect={(v) => updateFilter('month', v)} options={[{ label: 'All Months', value: '' }, ...monthOptions]} value={filters.month} />
              <SalesFilterPicker label="Status" onSelect={(v) => updateFilter('status', v)} options={statusOptions} value={filters.status} />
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
              <Text style={styles.totalText}>{formatNumber(pagination.total || batches.length)} Batches</Text>
              <Text style={styles.totalText}>Page {pagination.page || page} of {Math.max(1, pagination.pages || 1)}</Text>
            </View>
          </>
        }
        ListEmptyComponent={!loading ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No uploaded batches found</Text>
            <Text style={styles.emptyText}>{notice || 'Adjust filters and try again.'}</Text>
          </View>
        ) : null}
        ListFooterComponent={
          <View style={styles.paginationRow}>
            <PageButton disabled={page <= 1} icon="chevron-back" label="Prev" onPress={() => setPage((current) => Math.max(1, current - 1))} />
            <PageButton disabled={page >= Number(pagination.pages || 1)} icon="chevron-forward" label="Next" onPress={() => setPage((current) => current + 1)} reverse />
          </View>
        }
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadBatches} />}
        renderItem={({ item }) => (
          <BatchCard
            batch={item}
            canManage={canManage}
            onDelete={() => handleDelete(item)}
            onPress={() => navigation.navigate('SalesBatchDetails', { batch: item, batchId: getId(item) })}
          />
        )}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

function BatchCard({ batch, canManage, onDelete, onPress }) {
  const status = String(batch.status || (Number(batch.failedRows || batch.errorRows || 0) > 0 ? 'completed_with_errors' : 'completed'));
  const failed = batch.failedRows ?? batch.errorRows ?? batch.failedCount;
  const matched = batch.matchedRows ?? batch.matchedCount ?? batch.successfulRows;
  return (
    <Pressable onPress={onPress} style={styles.batchCard}>
      <View style={styles.cardTop}>
        <View style={styles.fileIcon}>
          <MaterialCommunityIcons color={colors.success} name="file-excel" size={25} />
        </View>
        <View style={styles.fileCopy}>
          <Text numberOfLines={1} style={styles.fileName}>{batch.fileName || batch.originalFileName || 'Sales batch'}</Text>
          <Text style={styles.metaText}>{monthLabel(batch.month, batch.year)} - {formatDateTime(batch.uploadedAt || batch.createdAt)}</Text>
        </View>
        {canManage ? (
          <Pressable hitSlop={8} onPress={onDelete} style={styles.deleteButton}>
            <Ionicons color={colors.danger} name="trash-outline" size={18} />
          </Pressable>
        ) : null}
        <Ionicons color={colors.textMuted} name="chevron-forward" size={20} />
      </View>
      <Text style={status.includes('error') || status.includes('fail') ? styles.errorPill : styles.completedPill}>{status.replace(/_/g, ' ')}</Text>
      <View style={styles.metricGrid}>
        <Metric label="Rows" value={formatNumber(batch.totalRows || batch.rows)} />
        <Metric label="Matched" value={formatNumber(matched)} />
        <Metric label="Failed" value={formatNumber(failed)} />
      </View>
      <Text style={styles.metaText}>Uploaded by {batch.uploadedByName || batch.uploadedBy?.fullName || batch.uploadedBy?.name || batch.uploadedBy?.email || '-'}</Text>
    </Pressable>
  );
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
  searchBox: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('2%'), minHeight: globalWidth('12.3%'), paddingHorizontal: globalWidth('3%') },
  searchInput: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13) },
  filterGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterActions: { flexDirection: 'row', gap: 10 },
  clearButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flex: 1, justifyContent: 'center', minHeight: 44 },
  clearButtonText: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  applyButton: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: 8, flex: 1, justifyContent: 'center', minHeight: 44 },
  applyButtonText: { color: colors.white, fontSize: scaleFont(13), fontWeight: '900' },
  listMeta: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  totalText: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  batchCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 10, padding: globalWidth('3.5%') },
  cardTop: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  fileIcon: { alignItems: 'center', backgroundColor: '#e9fbf3', borderRadius: 8, height: 42, justifyContent: 'center', width: 42 },
  fileCopy: { flex: 1, gap: 3 },
  fileName: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  metaText: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  deleteButton: { padding: 4 },
  completedPill: { alignSelf: 'flex-start', backgroundColor: '#dff8ec', borderRadius: 7, color: '#087a45', fontSize: scaleFont(11), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 4, textTransform: 'capitalize' },
  errorPill: { alignSelf: 'flex-start', backgroundColor: '#fff1df', borderRadius: 7, color: '#c45d00', fontSize: scaleFont(11), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 4, textTransform: 'capitalize' },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { backgroundColor: colors.surfaceSoft, borderRadius: 8, flexBasis: '30%', flexGrow: 1, padding: 8 },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(10), fontWeight: '900' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '900', marginTop: 3 },
  emptyCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 8, padding: globalWidth('4.6%') },
  emptyTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13) },
  paginationRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  pageButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('1%'), minHeight: globalWidth('10.3%'), paddingHorizontal: globalWidth('3%') },
  pageButtonDisabled: { opacity: 0.45 },
  pageButtonText: { color: colors.primary, fontSize: scaleFont(12), fontWeight: '900' },
});
