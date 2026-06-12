import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { navigateBack } from '../../navigation/navigationUtils';
import { listProducts } from '../../store/products/productActions';
import { createTargetAssignment, updateTargetAssignment } from '../../store/targets/targetApi';
import { asProductList, getPricingChannelId, getPricingChannelName, getProductChannelPricing, getProductId as getRawProductId, getProductName, getProductNickname, getTargetValueBasisLabel } from '../products/productUtils';
import { getAssignment, getChannelId, getId, getProductId, formatMoney } from './targetUtils';

const emptyForm = {
  productId: '',
  year: String(new Date().getFullYear()),
  channels: {},
};

const getTargetUnitPrice = (pricing = {}) => {
  const basis = pricing.targetValueBasis || 'cifUsd';
  const price = Number(pricing[basis] || 0);
  return Number.isFinite(price) ? price : 0;
};

const buildChannelRows = (pricingRows = [], channelTargets = {}) =>
  pricingRows.map((pricing) => {
    const channelId = getPricingChannelId(pricing);
    const units = Number(channelTargets[channelId] || 0);
    const unitPrice = getTargetUnitPrice(pricing);
    return {
      channelId,
      channelName: getPricingChannelName(pricing),
      targetValueBasis: pricing.targetValueBasis || 'cifUsd',
      targetCurrency: pricing.targetCurrency || (pricing.targetValueBasis === 'cifUsd' ? 'USD' : 'AED'),
      unitPrice,
      totalTargetUnits: Number.isFinite(units) ? units : 0,
      totalTargetValue: (Number.isFinite(units) ? units : 0) * unitPrice,
    };
  });

export default function TargetAssignmentFormScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const source = route?.params?.duplicateFrom || route?.params?.assignment || {};
  const editingId = route?.params?.duplicateFrom ? '' : getId(source);
  const [form, setForm] = useState(emptyForm);
  const [products, setProducts] = useState([]);
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadOptions = useCallback(async () => {
    if (!token) return;
    const productsResult = await listProducts(token, { page: 1, limit: 500, status: 'active' }).catch(() => null);
    setProducts(asProductList(productsResult));
  }, [token]);

  useEffect(() => { loadOptions(); }, [loadOptions]);

  useEffect(() => {
    if (!Object.keys(source).length) return;
    const target = getAssignment(source);
    const channelId = getChannelId(target);
    setForm({
      productId: getProductId(target),
      year: String(target.year || new Date().getFullYear()),
      channels: channelId ? { [channelId]: String(target.totalTargetUnits ?? '') } : {},
    });
  }, [source]);

  const selectedProduct = products.find((product) => getRawProductId(product) === form.productId);
  const availablePricing = useMemo(() => getProductChannelPricing(selectedProduct), [selectedProduct]);
  const channelRows = useMemo(() => buildChannelRows(availablePricing, form.channels), [availablePricing, form.channels]);
  const totalsByCurrency = useMemo(() => channelRows.reduce((totals, row) => ({
    ...totals,
    [row.targetCurrency]: (totals[row.targetCurrency] || 0) + row.totalTargetValue,
  }), {}), [channelRows]);

  const updateField = (field) => (value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
      ...(field === 'productId' ? { channels: {} } : {}),
    }));
  };

  const updateChannelUnits = (channelId) => (value) => {
    setForm((current) => ({
      ...current,
      channels: {
        ...current.channels,
        [channelId]: value.replace(/[^0-9.]/g, ''),
      },
    }));
  };

  const validate = () => {
    if (!form.productId || !form.year) {
      Alert.alert('Missing details', 'Product and year are required.');
      return false;
    }
    if (!Number.isInteger(Number(form.year))) {
      Alert.alert('Invalid year', 'Enter a valid target year.');
      return false;
    }
    if (!channelRows.some((row) => row.totalTargetUnits > 0)) {
      Alert.alert('Missing target', 'Enter target units for at least one sales channel.');
      return false;
    }
    return true;
  };

  const save = async () => {
    if (!validate()) return;
    const payload = {
      productId: form.productId,
      year: Number(form.year),
      channelTargets: channelRows
        .filter((row) => row.totalTargetUnits > 0)
        .map((row) => ({
          channelId: row.channelId,
          units: row.totalTargetUnits,
        })),
    };
    try {
      setSaving(true);
      const result = editingId ? await updateTargetAssignment(token, editingId, payload) : await createTargetAssignment(token, payload);
      const saved = getAssignment(result);
      Alert.alert(editingId ? 'Target updated' : 'Target created');
      navigation.navigate('TargetAssignmentDetails', { assignment: saved, assignmentId: getId(saved) || editingId });
    } catch (error) {
      Alert.alert('Target save failed', error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigateBack(navigation, 'TargetAssignments')} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="chevron-back" size={27} /></Pressable>
          <Text style={styles.title}>{editingId ? 'Edit Target Assignment' : 'Add Target Assignment'}</Text>
          <View style={styles.headerIcon} />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Assignment Details</Text>
          <ProductDropdown
            onOpen={() => setProductPickerOpen((current) => !current)}
            onSelect={(productId) => {
              updateField('productId')(productId);
              setProductPickerOpen(false);
            }}
            open={productPickerOpen}
            products={products}
            value={form.productId}
          />
          <Input label="Year" onChangeText={updateField('year')} value={form.year} />
          {selectedProduct ? (
            <View style={styles.channelSection}>
              <Text style={styles.sectionTitle}>Targets by Sales Channel</Text>
              {channelRows.map((row) => (
                <View key={row.channelId} style={styles.channelCard}>
                  <View style={styles.channelHeader}>
                    <View style={styles.channelCopy}>
                      <Text style={styles.channelName}>{row.channelName}</Text>
                      <Text style={styles.metaText}>{getTargetValueBasisLabel(row.targetValueBasis)} - {formatMoney(row.unitPrice, row.targetCurrency)} per unit</Text>
                    </View>
                    <Text style={styles.channelValue}>{formatMoney(row.totalTargetValue, row.targetCurrency)}</Text>
                  </View>
                  <Input label="Target Units" onChangeText={updateChannelUnits(row.channelId)} value={form.channels[row.channelId] || ''} />
                </View>
              ))}
              {!channelRows.length ? <Text style={styles.emptyText}>No sales channels are stored with this product.</Text> : null}
              <View style={styles.totalBox}>
                <Text style={styles.totalLabel}>Total Target Value</Text>
                {Object.entries(totalsByCurrency).length ? Object.entries(totalsByCurrency).map(([currency, value]) => (
                  <Text key={currency} style={styles.totalValue}>{formatMoney(value, currency)}</Text>
                )) : <Text style={styles.totalValue}>0</Text>}
              </View>
            </View>
          ) : null}
        </View>

        <View style={styles.actions}>
          <AppButton onPress={() => navigation.navigate('TargetAssignments')} title="Cancel" variant="outline" style={styles.actionButton} />
          <AppButton disabled={saving} onPress={save} title={saving ? 'Saving...' : 'Save'} style={styles.actionButton} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Input({ label, onChangeText, value }) {
  return <View style={styles.inputGroup}><Text style={styles.label}>{label}</Text><TextInput keyboardType={label.includes('Target') || label === 'Year' ? 'numeric' : 'default'} onChangeText={onChangeText} placeholder={label} placeholderTextColor={colors.textMuted} style={styles.input} value={value} /></View>;
}

function ProductDropdown({ onOpen, onSelect, open, products, value }) {
  const selectedProduct = products.find((product) => getRawProductId(product) === value);

  return (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>Product</Text>
      <Pressable onPress={onOpen} style={styles.dropdownButton}>
        <View style={styles.dropdownCopy}>
          <Text numberOfLines={1} style={selectedProduct ? styles.dropdownTitle : styles.dropdownPlaceholder}>
            {selectedProduct ? getProductName(selectedProduct) : 'Select product'}
          </Text>
          {selectedProduct ? <Text numberOfLines={1} style={styles.metaText}>{getProductNickname(selectedProduct)}</Text> : null}
        </View>
        <Ionicons color={colors.textPrimary} name={open ? 'chevron-up' : 'chevron-down'} size={18} />
      </Pressable>
      {open ? (
        <ScrollView nestedScrollEnabled style={styles.dropdownList}>
          {products.map((product) => {
            const productId = getRawProductId(product);
            return (
              <Pressable key={productId} onPress={() => onSelect(productId)} style={[styles.dropdownItem, value === productId && styles.dropdownItemActive]}>
                <Text style={styles.dropdownItemTitle}>{getProductName(product)}</Text>
                <Text style={styles.metaText}>{getProductNickname(product)}</Text>
              </Pressable>
            );
          })}
          {!products.length ? <Text style={styles.emptyText}>No products found.</Text> : null}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(17), fontWeight: '900', textAlign: 'center' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 12, padding: 14 },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  inputGroup: { flex: 1, gap: 6 },
  label: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800' },
  input: { backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, color: colors.textPrimary, minHeight: 44, paddingHorizontal: 12 },
  metaText: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  dropdownButton: { alignItems: 'center', backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', minHeight: 46, paddingHorizontal: 12 },
  dropdownCopy: { flex: 1, gap: 2 },
  dropdownTitle: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  dropdownPlaceholder: { color: colors.textMuted, fontSize: scaleFont(13), fontWeight: '800' },
  dropdownList: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, maxHeight: 260 },
  dropdownItem: { borderBottomColor: colors.border, borderBottomWidth: 1, gap: 3, padding: 12 },
  dropdownItemActive: { backgroundColor: colors.primaryLight },
  dropdownItemTitle: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  channelSection: { gap: 10 },
  channelCard: { backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 8, padding: 12 },
  channelHeader: { alignItems: 'flex-start', flexDirection: 'row', gap: 8 },
  channelCopy: { flex: 1, gap: 3 },
  channelName: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  channelValue: { color: colors.primary, fontSize: scaleFont(13), fontWeight: '900' },
  totalBox: { backgroundColor: colors.surfaceSoft, borderRadius: 8, gap: 3, padding: 12 },
  totalLabel: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '900' },
  totalValue: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  actions: { flexDirection: 'row', gap: 10 },
  actionButton: { flex: 1 },
});
