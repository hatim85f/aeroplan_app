import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Linking,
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

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { DEFAULT_WEBSITE_URL } from '../../store/appMainDetails/appMainDetailsActions';
import {
  assignRepToAccountsBulk,
  getAccounts,
  getMyVisitAccounts,
} from '../../store/accounts/accountActions';
import {
  getAccountAddress,
  getAccountArea,
  getAccountContact,
  getAccountId,
  getAccountName,
  getAccountTerritory,
  getAssignedRepIds,
  isAccountSelectedForVisit,
} from './accountUtils';
import { getRepLabel, loadAccessibleTeamMembers } from './accountMemberUtils';

const pageSize = 20;

export default function AccountsScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const user = userDetails?.user || {};
  const isManager = canManageStructure(userDetails?.user);
  const currentUserId = user._id || user._Id || user.id || user.userId || '';
  const [accounts, setAccounts] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: pageSize, total: 0, pages: 0 });
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState('all');
  const [search, setSearch] = useState('');
  const [areaTerritory, setAreaTerritory] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [appliedAreaTerritory, setAppliedAreaTerritory] = useState('');
  const [sortDirection, setSortDirection] = useState('asc');
  const [selectedAccountIds, setSelectedAccountIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submittingAssignments, setSubmittingAssignments] = useState(false);

  const loadAccounts = useCallback(async () => {
    if (!token) return;

    try {
      setLoading(true);
      const request = !isManager && viewMode === 'myVisits' ? getMyVisitAccounts : getAccounts;
      const result = await request(token, {
        page,
        limit: pageSize,
        search: appliedSearch,
        ...(!isManager && viewMode === 'assigned' && currentUserId ? { repId: currentUserId } : {}),
      });

      const resultAccounts = Array.isArray(result.data) ? result.data : [];
      const normalizedAreaTerritory = appliedAreaTerritory.toLowerCase();
      const userScopedAccounts =
        !isManager && viewMode === 'assigned' && currentUserId
          ? resultAccounts.filter((account) => getAssignedRepIds(account).includes(currentUserId))
          : resultAccounts;
      const nextAccounts = normalizedAreaTerritory
        ? userScopedAccounts.filter((account) =>
            [getAccountArea(account), getAccountTerritory(account)]
              .filter(Boolean)
              .join(' ')
              .toLowerCase()
              .includes(normalizedAreaTerritory),
          )
        : userScopedAccounts;

      setAccounts(nextAccounts);
      setPagination(result.pagination || { page, limit: pageSize, total: 0, pages: 0 });
    } catch (error) {
      Alert.alert('Accounts failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [appliedAreaTerritory, appliedSearch, currentUserId, isManager, page, token, viewMode]);

  const loadTeamMembers = useCallback(async () => {
    if (!token) return;

    try {
      setTeamMembers(await loadAccessibleTeamMembers(token));
    } catch {
      setTeamMembers([]);
    }
  }, [token]);

  useFocusEffect(useCallback(() => {
    loadAccounts();
    loadTeamMembers();
  }, [loadAccounts, loadTeamMembers]));

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setAppliedSearch(search.trim());
    }, 450);

    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setAppliedAreaTerritory(areaTerritory.trim());
    }, 300);

    return () => clearTimeout(timer);
  }, [areaTerritory]);

  const totalLabel = useMemo(() => {
    const total = Number(pagination.total || 0);
    if (!total || appliedAreaTerritory || viewMode === 'assigned') return `${accounts.length} Accounts`;
    return `${total} Accounts`;
  }, [accounts.length, appliedAreaTerritory, pagination.total, viewMode]);

  const sortedAccounts = useMemo(() => {
    return [...accounts].sort((a, b) => {
      const comparison = getAccountName(a).localeCompare(getAccountName(b));
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [accounts, sortDirection]);

  const sortLabel = sortDirection === 'asc' ? 'Account Name (A-Z)' : 'Account Name (Z-A)';

  const toggleSortDirection = () => {
    setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
  };

  const applyAreaTerritoryFilter = () => {
    setPage(1);
    setAppliedAreaTerritory(areaTerritory.trim());
  };

  const clearFilters = () => {
    setSearch('');
    setAreaTerritory('');
    setAppliedSearch('');
    setAppliedAreaTerritory('');
    setPage(1);
  };

  const handleViewModeChange = (nextMode) => {
    setPage(1);
    setSelectedAccountIds([]);
    setViewMode(nextMode);
  };

  const handleAccountSelectionToggle = (account) => {
    const accountId = getAccountId(account);
    if (!accountId) return;

    setSelectedAccountIds((current) =>
      current.includes(accountId)
        ? current.filter((id) => id !== accountId)
        : [...current, accountId],
    );
  };

  const handleSubmitAssignments = async () => {
    if (!selectedAccountIds.length || !token) return;

    const medicalRepId = currentUserId;
    if (!medicalRepId) {
      Alert.alert('Missing user details', 'Your user id was not found. Please log out and sign in again.');
      return;
    }

    try {
      setSubmittingAssignments(true);
      const result = await assignRepToAccountsBulk(token, {
        accountIds: selectedAccountIds,
        medicalRepId,
      });
      const updatedIds = result.data?.updatedAccountIds?.length
        ? result.data.updatedAccountIds
        : selectedAccountIds;

      setAccounts((current) =>
        current.map((account) => {
          const accountId = getAccountId(account);
          if (!updatedIds.includes(accountId)) return account;

          const assignedIds = getAssignedRepIds(account);
          return {
            ...account,
            assignedMedicalRepIds: assignedIds.includes(medicalRepId)
              ? assignedIds
              : [...assignedIds, medicalRepId],
          };
        }),
      );
      setSelectedAccountIds([]);
      Alert.alert('Accounts assigned', result.message || 'Medical rep assigned to accounts successfully.');
    } catch (error) {
      Alert.alert('Assignment failed', error.message);
    } finally {
      setSubmittingAssignments(false);
    }
  };

  const canGoBack = page > 1;
  const canGoForward = page < Number(pagination.pages || 1);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <FlatList
        contentContainerStyle={styles.container}
        extraData={selectedAccountIds}
        data={sortedAccounts}
        keyExtractor={(item, index) => getAccountId(item) || `${getAccountName(item)}-${index}`}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Pressable onPress={() => navigation.openDrawer()} style={styles.iconButton}>
                <Ionicons color={colors.textPrimary} name="menu" size={27} />
              </Pressable>
              <Text style={styles.title}>Accounts</Text>
              <Pressable
                onPress={() => navigation.navigate('CreateAccount', { account: null, returnRoute: 'Accounts' })}
                style={styles.addButton}
              >
                <Ionicons color={colors.white} name="add" size={18} />
                <Text style={styles.addButtonText}>Add Account</Text>
              </Pressable>
            </View>

            {!isManager ? (
              <View style={styles.segmentRow}>
                {[
                  { label: 'All Accounts', value: 'all' },
                  { label: 'Assigned', value: 'assigned' },
                  { label: 'My Visits', value: 'myVisits' },
                ].map((option) => (
                  <Pressable
                    key={option.value}
                    onPress={() => {
                      handleViewModeChange(option.value);
                    }}
                    style={[styles.segmentButton, viewMode === option.value && styles.segmentButtonActive]}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        viewMode === option.value && styles.segmentTextActive,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            <View style={styles.searchBox}>
              <Ionicons color={colors.textMuted} name="search" size={19} />
              <TextInput
                onChangeText={setSearch}
                placeholder="Search accounts..."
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

            <View style={styles.filterRow}>
              <View style={styles.locationFilter}>
                <MaterialCommunityIcons color={colors.primary} name="map-marker-radius-outline" size={18} />
                <TextInput
                  autoCapitalize="words"
                  onChangeText={setAreaTerritory}
                  onSubmitEditing={applyAreaTerritoryFilter}
                  placeholder="Search by Area or Territory"
                  placeholderTextColor={colors.textMuted}
                  returnKeyType="search"
                  style={styles.locationInput}
                  value={areaTerritory}
                />
              </View>
              <Pressable onPress={toggleSortDirection} style={styles.filterButton}>
                <MaterialCommunityIcons
                  color={colors.primary}
                  name={sortDirection === 'asc' ? 'sort-alphabetical-ascending' : 'sort-alphabetical-descending'}
                  size={22}
                />
              </Pressable>
              {(appliedSearch || appliedAreaTerritory) ? (
                <Pressable onPress={clearFilters} style={styles.clearButton}>
                  <Text style={styles.clearText}>Clear</Text>
                </Pressable>
              ) : null}
            </View>

            <Text style={styles.websiteNotice}>
              For adding a bulk accounts number use the{' '}
              <Text
                onPress={() => Linking.openURL(DEFAULT_WEBSITE_URL)}
                style={styles.websiteLink}
              >
                Website
              </Text>
            </Text>

            <View style={styles.listMeta}>
              <Text style={styles.totalText}>{totalLabel}</Text>
              <View style={styles.sortButton}>
                <MaterialCommunityIcons color={colors.primary} name="sort" size={16} />
                <Text style={styles.sortText}>Sort by: {sortLabel}</Text>
              </View>
            </View>

            {!isManager && viewMode === 'all' && selectedAccountIds.length ? (
              <View style={styles.bulkBar}>
                <View style={styles.bulkCopy}>
                  <Text style={styles.bulkTitle}>{selectedAccountIds.length} selected</Text>
                  <Text style={styles.bulkSubtitle}>Assign selected accounts to you</Text>
                </View>
                <Pressable
                  disabled={submittingAssignments}
                  onPress={handleSubmitAssignments}
                  style={[styles.submitBulkButton, submittingAssignments && styles.submitBulkButtonDisabled]}
                >
                  <Text style={styles.submitBulkText}>
                    {submittingAssignments ? 'Submitting...' : 'Submit'}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </>
        }
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAccounts} />}
        renderItem={({ item }) => (
          <AccountCard
            account={item}
            isManager={isManager}
            onPress={() => navigation.navigate('AccountDetail', { account: item, returnRoute: 'Accounts' })}
            onVisitToggle={() => handleAccountSelectionToggle(item)}
            currentUserId={currentUserId}
            selectedForBulk={selectedAccountIds.includes(getAccountId(item))}
            showBulkSelect={!isManager && viewMode === 'all'}
            teamMembers={teamMembers}
          />
        )}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No accounts found</Text>
              <Text style={styles.emptyText}>
                {viewMode === 'assigned'
                  ? 'No accounts are assigned to you yet.'
                  : 'Try another search or add a new account.'}
              </Text>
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
            <Text style={styles.pageText}>
              Page {pagination.page || page} of {Math.max(1, pagination.pages || 1)}
            </Text>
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

function AccountCard({
  account,
  currentUserId,
  isManager,
  onPress,
  onVisitToggle,
  selectedForBulk,
  showBulkSelect,
  teamMembers,
}) {
  const reps = getAssignedRepIds(account);
  const repLabels = reps.map((repId) => getRepLabel(repId, teamMembers));
  const areaTerritory = [getAccountArea(account), getAccountTerritory(account)].filter(Boolean).join(' - ');
  const assignedToCurrentUser = currentUserId ? reps.includes(currentUserId) : false;
  const canBulkSelect = showBulkSelect && !assignedToCurrentUser;

  return (
    <Pressable onPress={onPress} style={styles.accountCard}>
      <View style={styles.accountIcon}>
        <MaterialCommunityIcons color={colors.white} name="hospital-building" size={26} />
      </View>
      <View style={styles.accountBody}>
        <View style={styles.cardTop}>
          <Text numberOfLines={1} style={styles.accountName}>{getAccountName(account)}</Text>
          <Text style={styles.activePill}>Active</Text>
        </View>
        <Text numberOfLines={1} style={styles.contactText}>{getAccountContact(account)}</Text>
        {areaTerritory ? (
          <Text numberOfLines={1} style={styles.areaText}>{areaTerritory}</Text>
        ) : null}
        <Text numberOfLines={1} style={styles.addressText}>{getAccountAddress(account)}</Text>
        <View style={styles.repLine}>
          <MaterialCommunityIcons color={colors.textPrimary} name="account-tie" size={15} />
          <Text numberOfLines={1} style={styles.repText}>
            {repLabels.length ? repLabels.join(', ') : 'No assigned reps'}
          </Text>
        </View>
      </View>
      {canBulkSelect ? (
        <Pressable
          onPress={(event) => {
            event.stopPropagation();
            onVisitToggle();
          }}
          style={[styles.visitButton, selectedForBulk && styles.visitButtonSelected]}
        >
          <Ionicons
            color={selectedForBulk ? colors.white : colors.primary}
            name={selectedForBulk ? 'checkmark' : 'add'}
            size={17}
          />
        </Pressable>
      ) : isManager ? (
        <Ionicons color={colors.textPrimary} name="chevron-forward" size={22} />
      ) : (
        <View style={styles.cardSpacer} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: colors.backgroundColor,
    flex: 1,
  },
  container: {
    gap: globalWidth('3%'),
    padding: globalWidth('4.1%'),
    paddingBottom: globalWidth('8.7%'),
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: globalWidth('3%'),
  },
  iconButton: {
    alignItems: 'center',
    height: globalWidth('11.3%'),
    justifyContent: 'center',
    width: globalWidth('11.3%'),
  },
  title: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(22),
    fontWeight: '900',
  },
  addButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 8,
    flexDirection: 'row',
    gap: globalWidth('1.5%'),
    justifyContent: 'center',
    minHeight: globalWidth('10.8%'),
    paddingHorizontal: globalWidth('3.2%'),
    width: globalWidth('31%'),
  },
  addButtonText: {
    color: colors.white,
    fontSize: scaleFont(11),
    fontWeight: '900',
  },
  segmentRow: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    padding: globalWidth('1%'),
  },
  segmentButton: {
    alignItems: 'center',
    borderRadius: 7,
    flex: 1,
    minHeight: globalWidth('9%'),
    justifyContent: 'center',
  },
  segmentButtonActive: {
    backgroundColor: colors.primary,
  },
  segmentText: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
    fontWeight: '900',
  },
  segmentTextActive: {
    color: colors.white,
  },
  searchBox: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: globalWidth('2%'),
    minHeight: globalWidth('12.3%'),
    paddingHorizontal: globalWidth('3%'),
  },
  searchInput: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(13),
  },
  filterRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: globalWidth('2%'),
  },
  locationFilter: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    gap: globalWidth('2%'),
    minHeight: globalWidth('10.8%'),
    paddingHorizontal: globalWidth('3%'),
  },
  locationInput: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(12),
  },
  filterButton: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    height: globalWidth('10.8%'),
    justifyContent: 'center',
    width: globalWidth('10.8%'),
  },
  clearButton: {
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: 8,
    height: globalWidth('10.8%'),
    justifyContent: 'center',
    paddingHorizontal: globalWidth('3%'),
  },
  clearText: {
    color: colors.primary,
    fontSize: scaleFont(12),
    fontWeight: '900',
  },
  websiteNotice: {
    color: colors.textSecondary,
    fontSize: scaleFont(14),
    fontWeight: '700',
    lineHeight: 20,
    paddingVertical: 15,
    textAlign: 'center',
  },
  websiteLink: {
    color: colors.primary,
    fontWeight: '900',
    textDecorationLine: 'underline',
  },
  listMeta: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  bulkBar: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderColor: colors.primaryLight,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: globalWidth('3%'),
    padding: globalWidth('3%'),
  },
  bulkCopy: {
    flex: 1,
    gap: globalWidth('0.8%'),
  },
  bulkTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(14),
    fontWeight: '900',
  },
  bulkSubtitle: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
  },
  submitBulkButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 8,
    justifyContent: 'center',
    minHeight: globalWidth('10%'),
    paddingHorizontal: globalWidth('4%'),
  },
  submitBulkButtonDisabled: {
    opacity: 0.55,
  },
  submitBulkText: {
    color: colors.white,
    fontSize: scaleFont(12),
    fontWeight: '900',
  },
  totalText: {
    color: colors.textSecondary,
    fontSize: scaleFont(13),
    fontWeight: '800',
  },
  sortText: {
    color: colors.primary,
    fontSize: scaleFont(12),
    fontWeight: '800',
  },
  sortButton: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: globalWidth('1%'),
    minHeight: globalWidth('8%'),
    paddingLeft: globalWidth('2%'),
  },
  accountCard: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: globalWidth('3%'),
    padding: globalWidth('3%'),
  },
  accountIcon: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 28,
    height: globalWidth('14.3%'),
    justifyContent: 'center',
    width: globalWidth('14.3%'),
  },
  accountBody: {
    flex: 1,
    gap: 4,
  },
  cardTop: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: globalWidth('2%'),
  },
  accountName: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(16),
    fontWeight: '900',
  },
  activePill: {
    backgroundColor: '#dff8ec',
    borderRadius: 7,
    color: '#087a45',
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: globalWidth('2%'),
    paddingVertical: globalWidth('1.3%'),
  },
  contactText: {
    color: colors.textSecondary,
    fontSize: scaleFont(13),
  },
  areaText: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: '800',
  },
  addressText: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
  },
  repLine: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: globalWidth('1.3%'),
  },
  visitButton: {
    alignItems: 'center',
    borderColor: colors.primary,
    borderRadius: 8,
    borderWidth: 1.4,
    height: globalWidth('9.7%'),
    justifyContent: 'center',
    width: globalWidth('9.7%'),
  },
  visitButtonSelected: {
    backgroundColor: colors.primary,
  },
  cardSpacer: {
    width: globalWidth('5.5%'),
  },
  repText: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(12),
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: globalWidth('1.5%'),
    padding: globalWidth('4.6%'),
  },
  emptyTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(16),
    fontWeight: '900',
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: scaleFont(13),
  },
  paginationRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: globalWidth('2%'),
  },
  pageButton: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: globalWidth('1%'),
    minHeight: globalWidth('10.3%'),
    paddingHorizontal: globalWidth('3%'),
  },
  pageButtonDisabled: {
    opacity: 0.45,
  },
  pageButtonText: {
    color: colors.primary,
    fontSize: scaleFont(12),
    fontWeight: '900',
  },
  pageText: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
    fontWeight: '800',
  },
});
