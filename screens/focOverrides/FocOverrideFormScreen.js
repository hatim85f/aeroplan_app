import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import FormInput from '../../component/FormInput';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { navigateBack } from '../../navigation/navigationUtils';
import { getAccounts } from '../../store/accounts/accountActions';
import { createFocOverride, updateFocOverride } from '../../store/focOverrides/focOverrideActions';
import { listProducts } from '../../store/products/productActions';
import { getAccountArea, getAccountId, getAccountName, getAccountTerritory } from '../accounts/accountUtils';
import { asProductList, getProductId, getProductName, isProductActive } from '../products/productUtils';
import {
  formatFocDate,
  formatFocDatePayload,
  getFocAccount,
  getFocAccountId,
  getFocEndDate,
  getFocOverrideFromResult,
  getFocPercentage,
  getFocProductId,
  getFocRows,
  getFocStartDate,
  parseFocDateValue,
} from './focOverrideUtils';

const emptyRow = () => ({
  productId: '',
  overridePercentage: '',
  notes: '',
});

export default function FocOverrideFormScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const canManage = canManageStructure(userDetails?.user);
  const editingDocument = getFocOverrideFromResult(route?.params?.override || null);
  const preselectedAccount = route?.params?.account || null;
  const isEditing = Boolean(route?.params?.override);
  const [accounts, setAccounts] = useState([]);
  const [products, setProducts] = useState([]);
  const [accountSearch, setAccountSearch] = useState(preselectedAccount ? getAccountName(preselectedAccount) : '');
  const [selectedAccount, setSelectedAccount] = useState(preselectedAccount || getFocAccount(editingDocument) || null);
  const [startDate, setStartDate] = useState(getFocStartDate(editingDocument) || '');
  const [endDate, setEndDate] = useState(getFocEndDate(editingDocument) || '');
  const [rows, setRows] = useState([emptyRow()]);
  const [openAccountList, setOpenAccountList] = useState(false);
  const [openProductIndex, setOpenProductIndex] = useState(null);
  const [activeDateField, setActiveDateField] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isEditing) return;

    const account = getFocAccount(editingDocument);
    setSelectedAccount(account);
    setAccountSearch(account ? getAccountName(account) : '');
    setStartDate(getFocStartDate(editingDocument) || '');
    setEndDate(getFocEndDate(editingDocument) || '');
    setRows(
      getFocRows(editingDocument).length
        ? getFocRows(editingDocument).map((row) => ({
            productId: getFocProductId(row),
            overridePercentage: String(getFocPercentage(row) || ''),
            notes: row.notes || '',
          }))
        : [emptyRow()],
    );
  }, [editingDocument, isEditing]);

  const loadOptions = useCallback(async () => {
    if (!token || !canManage) return;

    try {
      setLoading(true);
      const [accountsResult, productsResult] = await Promise.all([
        getAccounts(token, { limit: 500 }).catch(() => null),
        listProducts(token, { limit: 500, status: 'active' }).catch(() => null),
      ]);
      setAccounts(Array.isArray(accountsResult?.data) ? accountsResult.data : []);
      setProducts(asProductList(productsResult).filter((product) => product && getProductId(product) && isProductActive(product)));
    } catch (error) {
      Alert.alert('FOC setup failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [canManage, token]);

  useEffect(() => {
    if (!canManage) {
      Alert.alert('Access denied', 'Only managers can create or edit FOC overrides.');
      navigation.navigate('FocLookup');
      return;
    }

    loadOptions();
  }, [canManage, loadOptions, navigation]);

  const accountOptions = useMemo(() => {
    const normalized = accountSearch.trim().toLowerCase();
    return normalized
      ? accounts.filter((account) => getAccountName(account).toLowerCase().includes(normalized))
      : accounts;
  }, [accountSearch, accounts]);

  const productMap = useMemo(
    () =>
      products.reduce((map, product) => {
        const productId = getProductId(product);
        return productId ? { ...map, [productId]: product } : map;
      }, {}),
    [products],
  );

  const updateRow = (index, field) => (value) => {
    setRows((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [field]: value } : row,
      ),
    );
  };

  const addRow = () => setRows((current) => [...current, emptyRow()]);

  const removeRow = (index) => {
    setRows((current) => (current.length > 1 ? current.filter((_, rowIndex) => rowIndex !== index) : [emptyRow()]));
    setOpenProductIndex(null);
  };

  const handleDateChange = (event, selectedDate) => {
    const field = activeDateField;
    setActiveDateField(null);
    if (!field || event.type === 'dismissed' || !selectedDate) return;

    if (field === 'startDate') {
      setStartDate(formatFocDatePayload(selectedDate));
    } else {
      setEndDate(formatFocDatePayload(selectedDate));
    }
  };

  const validate = () => {
    const accountId = getAccountId(selectedAccount) || getFocAccountId({ accountId: selectedAccount });
    if (!accountId) {
      Alert.alert('Missing account', 'Select an account for the FOC override.');
      return false;
    }
    if (!startDate || !endDate) {
      Alert.alert('Missing dates', 'Select validity start and end dates.');
      return false;
    }
    const parsedStart = new Date(startDate);
    const parsedEnd = new Date(endDate);
    if (Number.isNaN(parsedStart.getTime()) || Number.isNaN(parsedEnd.getTime()) || parsedEnd < parsedStart) {
      Alert.alert('Invalid dates', 'End date must be on or after start date.');
      return false;
    }
    if (!rows.length) {
      Alert.alert('Missing override', 'Add at least one product override.');
      return false;
    }

    const seenProducts = new Set();
    for (const row of rows) {
      const percentage = Number(row.overridePercentage);
      if (!row.productId) {
        Alert.alert('Missing product', 'Each row needs a product.');
        return false;
      }
      if (seenProducts.has(row.productId)) {
        Alert.alert('Duplicate product', 'Each product can only be added once per account FOC document.');
        return false;
      }
      seenProducts.add(row.productId);
      if (!Number.isFinite(percentage) || percentage < 0) {
        Alert.alert('Invalid FOC', 'Override percentage must be a number greater than or equal to 0.');
        return false;
      }
    }

    return true;
  };

  const handleSave = async () => {
    if (!validate()) return;

    const accountId = getAccountId(selectedAccount) || selectedAccount;
    const payload = {
      accountId,
      startDate,
      endDate,
      overrides: rows.map((row) => ({
        productId: row.productId,
        overridePercentage: Number(row.overridePercentage),
        ...(row.notes.trim() ? { notes: row.notes.trim() } : {}),
      })),
    };

    try {
      setSaving(true);
      if (isEditing) {
        await updateFocOverride(token, accountId, payload);
        Alert.alert('FOC override updated');
        navigation.navigate('FocOverrides');
        return;
      }

      await createFocOverride(token, payload);
      Alert.alert('FOC overrides saved');
      navigation.navigate('FocOverrides');
    } catch (error) {
      Alert.alert(isEditing ? 'Update failed' : 'Create failed', error.message);
    } finally {
      setSaving(false);
    }
  };

  if (!canManage) return null;

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigateBack(navigation, 'FocOverrides')} style={styles.backButton}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
          </Pressable>
          <View style={styles.headerCopy}>
            <Text style={styles.title}>{isEditing ? 'Edit FOC Override' : 'Add FOC Override'}</Text>
            <Text style={styles.subtitle}>Create account-level special FOC</Text>
          </View>
          <View style={styles.backButton} />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Select Account</Text>
          <View style={styles.searchBox}>
            <Ionicons color={colors.textMuted} name="search" size={19} />
            <TextInput
              onChangeText={(value) => {
                setAccountSearch(value);
                setOpenAccountList(true);
              }}
              onFocus={() => setOpenAccountList(true)}
              placeholder="Search and select account..."
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
              value={accountSearch}
            />
            <Ionicons color={colors.textPrimary} name={openAccountList ? 'chevron-up' : 'chevron-down'} size={20} />
          </View>
          {openAccountList ? (
            <View style={styles.dropdownList}>
              {accountOptions.slice(0, 10).map((account) => {
                const accountId = getAccountId(account);
                const selected = accountId && accountId === getAccountId(selectedAccount);
                return (
                  <Pressable
                    key={accountId}
                    onPress={() => {
                      setSelectedAccount(account);
                      setAccountSearch(getAccountName(account));
                      setOpenAccountList(false);
                    }}
                    style={[styles.optionRow, selected && styles.optionRowActive]}
                  >
                    <MaterialCommunityIcons color={colors.primary} name="hospital-building" size={20} />
                    <View style={styles.optionCopy}>
                      <Text style={styles.optionTitle}>{getAccountName(account)}</Text>
                      <Text style={styles.optionMeta}>{[getAccountArea(account), getAccountTerritory(account)].filter(Boolean).join(' - ') || 'Account'}</Text>
                    </View>
                    {selected ? <Ionicons color={colors.success} name="checkmark-circle" size={20} /> : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Validity</Text>
          <View style={styles.dateRow}>
            <DateField label="Start Date *" onPress={() => setActiveDateField('startDate')} value={startDate} />
            <DateField label="End Date *" onPress={() => setActiveDateField('endDate')} value={endDate} />
          </View>
        </View>

        <Text style={styles.sectionTitle}>Product Overrides</Text>
        {rows.map((row, index) => {
          const product = productMap[row.productId];
          const productOpen = openProductIndex === index;

          return (
            <View key={`override-row-${index}`} style={styles.card}>
              <View style={styles.rowHeader}>
                <Text style={styles.rowTitle}>{index + 1}. {product ? getProductName(product) : 'Product override'}</Text>
                <Pressable onPress={() => removeRow(index)} style={styles.removeButton}>
                  <Ionicons color={colors.danger} name="trash-outline" size={17} />
                  <Text style={styles.removeText}>Remove</Text>
                </Pressable>
              </View>

              <DropdownButton
                icon="cube-outline"
                label={product ? getProductName(product) : 'Select product'}
                open={productOpen}
                onPress={() => setOpenProductIndex(productOpen ? null : index)}
              />
              {productOpen ? (
                <View style={styles.dropdownList}>
                  {products.map((item) => {
                    const productId = getProductId(item);
                    const selected = productId === row.productId;
                    return (
                      <Pressable
                        key={productId}
                        onPress={() => {
                          updateRow(index, 'productId')(productId);
                          setOpenProductIndex(null);
                        }}
                        style={[styles.optionRow, selected && styles.optionRowActive]}
                      >
                        <Ionicons color={selected ? colors.primary : colors.textMuted} name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={19} />
                        <Text numberOfLines={1} style={styles.optionTitle}>{getProductName(item)}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              <FormInput
                keyboardType="decimal-pad"
                label="Override Percentage *"
                onChangeText={updateRow(index, 'overridePercentage')}
                placeholder="10"
                value={row.overridePercentage}
              />
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Notes</Text>
                <TextInput
                  multiline
                  onChangeText={updateRow(index, 'notes')}
                  placeholder="Special FOC agreement"
                  placeholderTextColor={colors.textMuted}
                  style={styles.notesArea}
                  value={row.notes}
                />
              </View>
            </View>
          );
        })}

        {activeDateField ? (
          <DateTimePicker
            mode="date"
            onChange={handleDateChange}
            value={parseFocDateValue(activeDateField === 'startDate' ? startDate : endDate)}
          />
        ) : null}

        <Pressable onPress={addRow} style={styles.addAnotherButton}>
          <Ionicons color={colors.primary} name="add-circle-outline" size={20} />
          <Text style={styles.addAnotherText}>Add another product</Text>
        </Pressable>

        <View style={styles.actions}>
          <AppButton onPress={() => navigation.navigate('FocOverrides')} title="Cancel" variant="outline" style={styles.actionButton} />
          <AppButton disabled={loading || saving} onPress={handleSave} title={saving ? 'Saving...' : 'Save All Overrides'} style={styles.actionButton} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function DropdownButton({ icon, label, onPress, open }) {
  return (
    <Pressable onPress={onPress} style={styles.dropdownButton}>
      <Ionicons color={colors.primary} name={icon} size={19} />
      <Text numberOfLines={1} style={styles.dropdownText}>{label}</Text>
      <Ionicons color={colors.textPrimary} name={open ? 'chevron-up' : 'chevron-down'} size={19} />
    </Pressable>
  );
}

function DateField({ label, onPress, value }) {
  return (
    <View style={styles.dateField}>
      <Text style={styles.label}>{label}</Text>
      <Pressable onPress={onPress} style={styles.dateInput}>
        <Text style={[styles.dateText, !value && styles.placeholder]}>{formatFocDate(value) || 'Select date'}</Text>
        <Ionicons color={colors.textSecondary} name="calendar-outline" size={18} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  backButton: { alignItems: 'center', height: globalWidth('10.8%'), justifyContent: 'center', width: globalWidth('10.8%') },
  headerCopy: { alignItems: 'center', flex: 1 },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  subtitle: { color: colors.textSecondary, fontSize: scaleFont(12), marginTop: 3 },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: globalWidth('3%'), padding: globalWidth('3.6%') },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  searchBox: { alignItems: 'center', backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('2%'), minHeight: globalWidth('12.3%'), paddingHorizontal: globalWidth('3%') },
  searchInput: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13) },
  dropdownList: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: globalWidth('1.5%'), padding: globalWidth('2%') },
  optionRow: { alignItems: 'center', backgroundColor: colors.backgroundColor, borderColor: 'transparent', borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('2%'), minHeight: globalWidth('12%'), paddingHorizontal: globalWidth('3%'), paddingVertical: globalWidth('2%') },
  optionRowActive: { backgroundColor: colors.surfaceSoft, borderColor: colors.primary },
  optionCopy: { flex: 1, gap: 3 },
  optionTitle: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13), fontWeight: '900' },
  optionMeta: { color: colors.textSecondary, fontSize: scaleFont(11) },
  rowHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  rowTitle: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(14), fontWeight: '900' },
  removeButton: { alignItems: 'center', flexDirection: 'row', gap: 4 },
  removeText: { color: colors.danger, fontSize: scaleFont(11), fontWeight: '900' },
  dropdownButton: { alignItems: 'center', backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('2%'), minHeight: globalWidth('12.3%'), paddingHorizontal: globalWidth('3%') },
  dropdownText: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13), fontWeight: '800' },
  dateRow: { gap: globalWidth('3%') },
  dateField: { gap: 7 },
  dateInput: { alignItems: 'center', backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 11, borderWidth: 1, flexDirection: 'row', justifyContent: 'space-between', minHeight: 50, paddingHorizontal: 14 },
  dateText: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '700' },
  placeholder: { color: colors.textMuted, fontWeight: '400' },
  inputGroup: { gap: 7 },
  label: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '700' },
  notesArea: { backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 11, borderWidth: 1, color: colors.textPrimary, fontSize: scaleFont(14), minHeight: 74, padding: 12, textAlignVertical: 'top' },
  addAnotherButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.primary, borderRadius: 8, borderStyle: 'dashed', borderWidth: 1.4, flexDirection: 'row', gap: globalWidth('2%'), justifyContent: 'center', minHeight: globalWidth('11.8%') },
  addAnotherText: { color: colors.primary, fontSize: scaleFont(13), fontWeight: '900' },
  actions: { flexDirection: 'row', gap: globalWidth('3%'), marginTop: globalWidth('3%') },
  actionButton: { borderRadius: 8, flex: 1 },
});
