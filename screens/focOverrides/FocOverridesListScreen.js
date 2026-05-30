import { useCallback, useMemo, useState } from 'react';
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
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { listFocOverrides } from '../../store/focOverrides/focOverrideActions';
import {
  asRawFocOverrideList,
  formatFocDate,
  getFocAccountName,
  getFocEndDate,
  getFocOverrideId,
  getFocPercentage,
  getFocProductId,
  getFocProductName,
  getFocRows,
  getFocStartDate,
  getFocNotes,
  isFocOverrideActive,
} from './focOverrideUtils';

export default function FocOverridesListScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const canManage = canManageStructure(userDetails?.user);
  const [documents, setDocuments] = useState([]);
  const [search, setSearch] = useState('');
  const [activeOnly, setActiveOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 1 });

  const loadOverrides = useCallback(async () => {
    if (!token) return;

    try {
      setLoading(true);
      const result = await listFocOverrides(token, { page: 1, limit: 50 });
      setDocuments(asRawFocOverrideList(result));
      setPagination(result.pagination || result.data?.pagination || { page: 1, limit: 50, total: asRawFocOverrideList(result).length, pages: 1 });
    } catch (error) {
      Alert.alert('FOC overrides failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useFocusEffect(useCallback(() => {
    loadOverrides();
  }, [loadOverrides]));

  const visibleDocuments = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    return documents.filter((document) => {
      const productNames = getFocRows(document).map(getFocProductName).join(' ');
      if (normalized && ![getFocAccountName(document), productNames].join(' ').toLowerCase().includes(normalized)) {
        return false;
      }
      if (activeOnly && !isFocOverrideActive(document)) return false;
      return true;
    });
  }, [activeOnly, documents, search]);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <FlatList
        contentContainerStyle={styles.container}
        data={visibleDocuments}
        keyExtractor={(item, index) => getFocOverrideId(item) || `${getFocAccountName(item)}-${index}`}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Pressable onPress={() => navigation.openDrawer()} style={styles.iconButton}>
                <Ionicons color={colors.textPrimary} name="menu" size={27} />
              </Pressable>
              <View style={styles.headerCopy}>
                <Text style={styles.title}>FOC Overrides</Text>
                <Text style={styles.subtitle}>Account-specific FOC agreements</Text>
              </View>
              {canManage ? (
                <AppButton onPress={() => navigation.navigate('FocOverrideForm')} title="+ Add" style={styles.addButton} />
              ) : null}
            </View>

            <View style={styles.searchBox}>
              <Ionicons color={colors.textMuted} name="search" size={19} />
              <TextInput
                onChangeText={setSearch}
                placeholder="Search account or product..."
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
                value={search}
              />
              {search ? (
                <Pressable onPress={() => setSearch('')}>
                  <Ionicons color={colors.textMuted} name="close-circle" size={19} />
                </Pressable>
              ) : null}
            </View>

            <View style={styles.filterWrap}>
              <FilterChip active={!activeOnly} label="All Validity" onPress={() => setActiveOnly(false)} />
              <FilterChip active={activeOnly} label="Active Validity" onPress={() => setActiveOnly(true)} />
            </View>
            <Text style={styles.totalText}>{pagination.total || visibleDocuments.length} FOC Override Document{(pagination.total || visibleDocuments.length) === 1 ? '' : 's'}</Text>
          </>
        }
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadOverrides} />}
        renderItem={({ item }) => (
          <FocDocumentCard
            onPress={() => navigation.navigate('FocOverrideDetails', { override: item, returnRoute: 'FocOverrides' })}
            document={item}
          />
        )}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No FOC overrides found</Text>
              <Text style={styles.emptyText}>Create an account-level special FOC agreement.</Text>
            </View>
          ) : null
        }
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

function FilterChip({ active, label, onPress }) {
  return (
    <Pressable onPress={onPress} style={[styles.filterChip, active && styles.filterChipActive]}>
      <Text style={[styles.filterText, active && styles.filterTextActive]}>{label}</Text>
    </Pressable>
  );
}

function FocDocumentCard({ document, onPress }) {
  const active = isFocOverrideActive(document);
  const rows = getFocRows(document);

  return (
    <Pressable onPress={onPress} style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.cardIcon}>
          <MaterialCommunityIcons color={colors.primary} name="hospital-building" size={24} />
        </View>
        <View style={styles.cardHeading}>
          <Text numberOfLines={1} style={styles.accountName}>{getFocAccountName(document)}</Text>
          <Text style={styles.metaText}>Validity: {formatFocDate(getFocStartDate(document))} - {formatFocDate(getFocEndDate(document))}</Text>
        </View>
        <Text style={active ? styles.activePill : styles.expiredPill}>{active ? 'Active' : 'Expired'}</Text>
      </View>
      <View style={styles.productList}>
        {rows.slice(0, 3).map((row, index) => (
          <View key={row._id || getFocProductId(row) || index} style={styles.productRow}>
            <Text numberOfLines={1} style={styles.productName}>{getFocProductName(row)}</Text>
            <Text style={styles.percentageText}>{getFocPercentage(row)}%</Text>
            {getFocNotes(row) ? <Text numberOfLines={1} style={styles.notesText}>{getFocNotes(row)}</Text> : null}
          </View>
        ))}
        {rows.length > 3 ? <Text style={styles.moreText}>+{rows.length - 3} more products</Text> : null}
      </View>
    </Pressable>
  );
}

const pillBase = {
  borderRadius: 7,
  fontSize: scaleFont(11),
  fontWeight: '900',
  overflow: 'hidden',
  paddingHorizontal: globalWidth('2%'),
  paddingVertical: globalWidth('1.2%'),
};

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', gap: globalWidth('3%') },
  iconButton: { alignItems: 'center', height: globalWidth('11.3%'), justifyContent: 'center', width: globalWidth('11.3%') },
  headerCopy: { flex: 1 },
  title: { color: colors.textPrimary, fontSize: scaleFont(22), fontWeight: '900' },
  subtitle: { color: colors.textSecondary, fontSize: scaleFont(12), marginTop: 3 },
  addButton: { borderRadius: 8, minHeight: globalWidth('10.8%'), width: globalWidth('24%') },
  searchBox: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('2%'), minHeight: globalWidth('12.3%'), paddingHorizontal: globalWidth('3%') },
  searchInput: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13) },
  filterWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: globalWidth('2%') },
  filterChip: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, paddingHorizontal: globalWidth('3%'), paddingVertical: globalWidth('2%') },
  filterChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800' },
  filterTextActive: { color: colors.white },
  totalText: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: globalWidth('2.5%'), padding: globalWidth('3%') },
  cardTop: { alignItems: 'center', flexDirection: 'row', gap: globalWidth('3%') },
  cardIcon: { alignItems: 'center', backgroundColor: colors.primaryLight, borderRadius: 22, height: globalWidth('11%'), justifyContent: 'center', width: globalWidth('11%') },
  cardHeading: { flex: 1, gap: 4 },
  accountName: { color: colors.textPrimary, fontSize: scaleFont(15), fontWeight: '900' },
  metaText: { color: colors.textSecondary, fontSize: scaleFont(12) },
  productList: { gap: globalWidth('1.8%'), paddingLeft: globalWidth('14%') },
  productRow: { gap: 2 },
  productName: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '900' },
  percentageText: { color: colors.primary, fontSize: scaleFont(12), fontWeight: '900' },
  notesText: { color: colors.textSecondary, fontSize: scaleFont(11) },
  moreText: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  activePill: { ...pillBase, backgroundColor: '#dff8ec', color: '#087a45' },
  expiredPill: { ...pillBase, backgroundColor: '#fee2e2', color: colors.danger },
  emptyCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 8, padding: globalWidth('4.6%') },
  emptyTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13) },
});
