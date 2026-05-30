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

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { getAccounts } from '../../store/accounts/accountActions';
import { getFocOverridesByAccount } from '../../store/focOverrides/focOverrideActions';
import { getAccountArea, getAccountId, getAccountName, getAccountTerritory } from '../accounts/accountUtils';
import {
  formatFocDate,
  getFocEndDate,
  getFocOverrideFromResult,
  getFocPercentage,
  getFocProductName,
  getFocRows,
  getFocStartDate,
  getFocNotes,
  isFocOverrideActive,
} from './focOverrideUtils';

export default function FocLookupScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const [accounts, setAccounts] = useState([]);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [accountSearch, setAccountSearch] = useState('');
  const [document, setDocument] = useState(null);
  const [showExpired, setShowExpired] = useState(false);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [loadingOverrides, setLoadingOverrides] = useState(false);

  const loadAccounts = useCallback(async () => {
    if (!token) return;

    try {
      setLoadingAccounts(true);
      const result = await getAccounts(token, { limit: 500, search: accountSearch.trim() });
      setAccounts(Array.isArray(result.data) ? result.data : []);
    } catch (error) {
      Alert.alert('Accounts failed', error.message);
    } finally {
      setLoadingAccounts(false);
    }
  }, [accountSearch, token]);

  const loadOverrides = useCallback(async () => {
    const accountId = getAccountId(selectedAccount);
    if (!token || !accountId) return;

    try {
      setLoadingOverrides(true);
      const result = await getFocOverridesByAccount(token, accountId);
      setDocument(getFocOverrideFromResult(result));
    } catch (error) {
      setDocument(null);
      if (!String(error.message || '').toLowerCase().includes('not found')) {
        Alert.alert('FOC lookup failed', error.message);
      }
    } finally {
      setLoadingOverrides(false);
    }
  }, [selectedAccount, token]);

  useFocusEffect(useCallback(() => {
    loadAccounts();
  }, [loadAccounts]));

  useFocusEffect(useCallback(() => {
    loadOverrides();
  }, [loadOverrides]));

  const accountOptions = useMemo(() => {
    const normalized = accountSearch.trim().toLowerCase();
    return (normalized
      ? accounts.filter((account) => getAccountName(account).toLowerCase().includes(normalized))
      : accounts
    ).slice(0, 10);
  }, [accountSearch, accounts]);

  const rows = getFocRows(document);
  const documentActive = document && isFocOverrideActive(document);
  const visibleRows = documentActive || showExpired ? rows : [];

  const handleAccountSelect = (account) => {
    setSelectedAccount(account);
    setAccountSearch(getAccountName(account));
    setDocument(null);
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <FlatList
        contentContainerStyle={styles.container}
        data={visibleRows}
        keyExtractor={(item, index) => item._id || `${getFocProductName(item)}-${index}`}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Pressable onPress={() => navigation.openDrawer()} style={styles.iconButton}>
                <Ionicons color={colors.textPrimary} name="menu" size={27} />
              </Pressable>
              <View style={styles.headerCopy}>
                <Text style={styles.title}>FOC Lookup</Text>
                <Text style={styles.subtitle}>Find special FOC during customer visits</Text>
              </View>
              <View style={styles.iconButton} />
            </View>

            <View style={styles.card}>
              <Text style={styles.fieldLabel}>Select / Search Account</Text>
              <View style={styles.searchBox}>
                <TextInput
                  onChangeText={(value) => {
                    setAccountSearch(value);
                    setSelectedAccount(null);
                    setDocument(null);
                  }}
                  placeholder="Search account..."
                  placeholderTextColor={colors.textMuted}
                  style={styles.searchInput}
                  value={accountSearch}
                />
                {accountSearch ? (
                  <Pressable
                    onPress={() => {
                      setAccountSearch('');
                      setSelectedAccount(null);
                      setDocument(null);
                    }}
                  >
                    <Ionicons color={colors.textMuted} name="close-circle-outline" size={20} />
                  </Pressable>
                ) : null}
              </View>
              {!selectedAccount ? (
                <View style={styles.accountOptions}>
                  {accountOptions.map((account) => (
                    <Pressable key={getAccountId(account)} onPress={() => handleAccountSelect(account)} style={styles.accountOption}>
                      <MaterialCommunityIcons color={colors.primary} name="hospital-building" size={20} />
                      <View style={styles.optionCopy}>
                        <Text style={styles.optionTitle}>{getAccountName(account)}</Text>
                        <Text style={styles.optionMeta}>{[getAccountArea(account), getAccountTerritory(account)].filter(Boolean).join(' - ') || 'Account'}</Text>
                      </View>
                    </Pressable>
                  ))}
                  {loadingAccounts ? <Text style={styles.helperText}>Loading accounts...</Text> : null}
                </View>
              ) : (
                <View style={styles.selectedAccount}>
                  <MaterialCommunityIcons color={colors.primary} name="hospital-building" size={24} />
                  <View style={styles.optionCopy}>
                    <Text style={styles.optionTitle}>{getAccountName(selectedAccount)}</Text>
                    <Text style={styles.optionMeta}>{[getAccountArea(selectedAccount), getAccountTerritory(selectedAccount)].filter(Boolean).join(' - ') || 'Selected account'}</Text>
                  </View>
                  <Ionicons color={colors.success} name="checkmark-circle" size={20} />
                </View>
              )}
            </View>

            {selectedAccount ? (
              <>
                <View style={styles.lookupTop}>
                  <View>
                    <Text style={styles.sectionTitle}>Special FOC for this Account</Text>
                    {document ? (
                      <Text style={styles.optionMeta}>
                        Validity: {formatFocDate(getFocStartDate(document))} - {formatFocDate(getFocEndDate(document))}
                      </Text>
                    ) : null}
                  </View>
                  {document && !documentActive ? (
                    <Pressable onPress={() => setShowExpired((current) => !current)} style={styles.filterButton}>
                      <Text style={styles.filterText}>{showExpired ? 'Hide expired' : 'Show expired'}</Text>
                    </Pressable>
                  ) : null}
                </View>
              </>
            ) : null}
          </>
        }
        refreshControl={<RefreshControl refreshing={loadingOverrides} onRefresh={loadOverrides} />}
        renderItem={({ item }) => (
          <LookupCard
            onPress={() => navigation.navigate('FocOverrideDetails', {
              accountId: getAccountId(selectedAccount),
              override: document,
              returnRoute: 'FocLookup',
            })}
            row={item}
          />
        )}
        ListEmptyComponent={
          selectedAccount && !loadingOverrides ? (
            <View style={styles.emptyCard}>
              <Ionicons color={colors.primary} name="information-circle-outline" size={24} />
              <View style={styles.optionCopy}>
                <Text style={styles.emptyTitle}>No special FOC found.</Text>
                <Text style={styles.emptyText}>Product default FOC will apply.</Text>
              </View>
            </View>
          ) : null
        }
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

function LookupCard({ onPress, row }) {
  return (
    <Pressable onPress={onPress} style={styles.overrideCard}>
      <View style={styles.productIcon}>
        <MaterialCommunityIcons color={colors.primary} name="package-variant-closed" size={24} />
      </View>
      <View style={styles.optionCopy}>
        <View style={styles.cardTop}>
          <Text numberOfLines={1} style={styles.productName}>{getFocProductName(row)}</Text>
          <Text style={styles.activePill}>Active</Text>
        </View>
        <Text style={styles.metaText}>{getFocPercentage(row)}% FOC</Text>
        {getFocNotes(row) ? <Text style={styles.notesText}>Note: {getFocNotes(row)}</Text> : null}
      </View>
    </Pressable>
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
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: globalWidth('3%'), padding: globalWidth('3.6%') },
  fieldLabel: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '800' },
  searchBox: { alignItems: 'center', backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('2%'), minHeight: globalWidth('12.3%'), paddingHorizontal: globalWidth('3%') },
  searchInput: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13) },
  accountOptions: { gap: globalWidth('2%') },
  accountOption: { alignItems: 'center', backgroundColor: colors.backgroundColor, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('2.5%'), padding: globalWidth('3%') },
  selectedAccount: { alignItems: 'center', backgroundColor: colors.surfaceSoft, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('2.5%'), padding: globalWidth('3%') },
  optionCopy: { flex: 1, gap: 4 },
  optionTitle: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  optionMeta: { color: colors.textSecondary, fontSize: scaleFont(12) },
  helperText: { color: colors.textSecondary, fontSize: scaleFont(12) },
  lookupTop: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  filterButton: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, paddingHorizontal: globalWidth('3%'), paddingVertical: globalWidth('2%') },
  filterText: { color: colors.primary, fontSize: scaleFont(12), fontWeight: '900' },
  overrideCard: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('3%'), padding: globalWidth('3%') },
  productIcon: { alignItems: 'center', backgroundColor: colors.primaryLight, borderRadius: 8, height: globalWidth('16%'), justifyContent: 'center', width: globalWidth('16%') },
  cardTop: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  productName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(15), fontWeight: '900' },
  metaText: { color: colors.textSecondary, fontSize: scaleFont(12) },
  notesText: { color: colors.textSecondary, fontSize: scaleFont(11) },
  activePill: { backgroundColor: '#dff8ec', borderRadius: 7, color: '#087a45', fontSize: scaleFont(10), fontWeight: '900', overflow: 'hidden', paddingHorizontal: globalWidth('1.8%'), paddingVertical: globalWidth('1%') },
  emptyCard: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.primaryLight, borderRadius: 8, borderStyle: 'dashed', borderWidth: 1.4, flexDirection: 'row', gap: globalWidth('3%'), padding: globalWidth('4%') },
  emptyTitle: { color: colors.primary, fontSize: scaleFont(14), fontWeight: '900' },
  emptyText: { color: colors.textPrimary, fontSize: scaleFont(13) },
});
