import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { getAccounts } from '../../store/accounts/accountActions';
import { getProductById, listProducts } from '../../store/products/productActions';
import { listSalesChannels } from '../../store/salesChannels/salesChannelActions';
import { createManualSale } from '../../store/sales/salesApi';
import { getAccountId, getAccountName as getAccountOptionName } from '../accounts/accountUtils';
import {
  asProductList,
  getProductChannelPricing,
  getProductId,
  getProductName as getProductOptionName,
  getPricingChannelId,
} from '../products/productUtils';
import { asSalesChannelList, getSalesChannelId, getSalesChannelName } from '../salesChannels/salesChannelUtils';
import { getList, monthOptions, yearOptions } from './salesUtils';

const now = new Date();
const defaultDate = [
  now.getFullYear(),
  String(now.getMonth() + 1).padStart(2, '0'),
  String(now.getDate()).padStart(2, '0'),
].join('-');
const defaultMonth = String(now.getMonth() + 1);
const defaultYear = String(now.getFullYear());

const priceBasisOptions = [
  { label: 'CIF USD', value: 'cifUsd', currency: 'USD' },
  { label: 'Wholesale AED', value: 'wholesaleAed', currency: 'AED' },
  { label: 'Retail AED', value: 'retailAed', currency: 'AED' },
];

const createEmptyLine = () => ({
  id: String(Date.now() + Math.random()),
  productId: '',
  channelId: '',
  priceBasis: 'cifUsd',
  quantity: '',
  freeQuantity: '0',
  channelPricing: [],
});

function getLineCurrency(line) {
  return priceBasisOptions.find((o) => o.value === line.priceBasis)?.currency || 'AED';
}

function computeLineValue(line) {
  const qty = Number(line.quantity);
  if (!line.productId || !qty) return null;
  const pricing = line.channelPricing.find(
    (p) => getPricingChannelId(p) === line.channelId,
  );
  const unitPrice = pricing ? Number(pricing[line.priceBasis] || 0) : 0;
  return unitPrice ? unitPrice * qty : null;
}

function formatCurrencyValue(value, currency = 'AED') {
  const number = Number(value || 0);
  return `${Number.isFinite(number) ? number.toLocaleString(undefined, { maximumFractionDigits: 2 }) : '0'} ${currency}`;
}

export default function ManualSalesEntryScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const canManage = canManageStructure(userDetails?.user);
  const years = useMemo(() => yearOptions(now.getFullYear()), []);

  const [loadingOptions, setLoadingOptions] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [accounts, setAccounts] = useState([]);
  const [products, setProducts] = useState([]);
  const [channels, setChannels] = useState([]);

  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [salesDate, setSalesDate] = useState(defaultDate);
  const [month, setMonth] = useState(defaultMonth);
  const [year, setYear] = useState(defaultYear);
  const [accountId, setAccountId] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState([createEmptyLine()]);
  const [errors, setErrors] = useState({});
  const [errorBanner, setErrorBanner] = useState('');
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    if (!token) return;

    const loadOptions = async () => {
      try {
        setLoadingOptions(true);
        const [productResult, accountResult, channelResult] = await Promise.all([
          listProducts(token, { limit: 300, status: 'active' }).catch(() => null),
          getAccounts(token, { limit: 300 }).catch(() => null),
          listSalesChannels(token, { limit: 200, status: 'active' }).catch(() => null),
        ]);
        setProducts(
          asProductList(productResult)
            .map((p) => ({
              label: getProductOptionName(p),
              value: getProductId(p),
              channelPricing: getProductChannelPricing(p),
            }))
            .filter((p) => p.label && p.value)
            .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' })),
        );
        setAccounts(
          getList(accountResult, ['accounts'])
            .map((a) => ({ label: getAccountOptionName(a), value: getAccountId(a) }))
            .filter((a) => a.label && a.value)
            .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' })),
        );
        setChannels(
          asSalesChannelList(channelResult)
            .map((c) => ({ label: getSalesChannelName(c), value: getSalesChannelId(c) }))
            .filter((c) => c.label && c.value)
            .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' })),
        );
      } finally {
        setLoadingOptions(false);
      }
    };

    loadOptions();
  }, [token]);

  const handleProductSelect = useCallback(
    async (lineId, productId) => {
      const existing = products.find((p) => p.value === productId);
      const localPricing = existing?.channelPricing || [];

      setLines((current) =>
        current.map((line) =>
          line.id === lineId
            ? { ...line, productId, channelId: '', channelPricing: localPricing }
            : line,
        ),
      );

      if (localPricing.length === 0 && productId && token) {
        try {
          const result = await getProductById(token, productId);
          const product =
            result?.data?.product || result?.data || result?.product || result || {};
          const fetched = getProductChannelPricing(product);
          setLines((current) =>
            current.map((line) =>
              line.id === lineId && line.productId === productId
                ? { ...line, channelPricing: fetched }
                : line,
            ),
          );
        } catch {
          // pricing stays empty; backend will handle it
        }
      }
    },
    [products, token],
  );

  const updateLine = (lineId, key, value) => {
    setLines((current) =>
      current.map((line) => (line.id === lineId ? { ...line, [key]: value } : line)),
    );
  };

  const addLine = () => setLines((current) => [...current, createEmptyLine()]);

  const removeLine = (lineId) => {
    if (lines.length <= 1) return;
    setLines((current) => current.filter((line) => line.id !== lineId));
  };

  const totals = useMemo(() => {
    return lines.reduce((acc, line) => {
      const value = computeLineValue(line);
      if (!value) return acc;
      const currency = getLineCurrency(line);
      acc[currency] = (acc[currency] || 0) + value;
      return acc;
    }, {});
  }, [lines]);

  const totalUploadedValue = useMemo(() => {
    const entries = Object.entries(totals);
    if (!entries.length) return '0 AED';
    return entries.map(([currency, value]) => formatCurrencyValue(value, currency)).join(' / ');
  }, [totals]);

  const validate = () => {
    const next = {};
    if (!month) next.month = 'Month is required';
    if (!year) next.year = 'Year is required';
    if (!accountId) next.accountId = 'Account is required';
    lines.forEach((line, i) => {
      if (!line.productId) next[`line_${i}_product`] = 'Product is required';
      if (!line.quantity || Number(line.quantity) <= 0)
        next[`line_${i}_qty`] = 'Quantity is required';
    });
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setErrorBanner('');
    try {
      setSubmitting(true);
      const productLines = lines.map((line) => {
        const value = computeLineValue(line);
        const currency = getLineCurrency(line);
        return {
          productId: line.productId,
          ...(line.channelId ? { channelId: line.channelId } : {}),
          quantity: Number(line.quantity),
          freeQuantity: Number(line.freeQuantity || 0),
          uploadedSalesValue: value || 0,
          uploadedCurrency: currency,
        };
      });
      const payload = {
        ...(invoiceNumber.trim() ? { invoiceNumber: invoiceNumber.trim() } : {}),
        ...(salesDate.trim() ? { salesDate: salesDate.trim() } : {}),
        month: Number(month),
        year: Number(year),
        accountId,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        products: productLines,
      };
      const result = await createManualSale(token, payload);
      const createdInvoice =
        result?.data?.invoiceNumber ||
        result?.data?.sale?.invoiceNumber ||
        result?.invoiceNumber ||
        invoiceNumber.trim() ||
        'Generated';
      setSuccess({ invoiceNumber: createdInvoice });
    } catch (error) {
      setErrorBanner(error.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setInvoiceNumber('');
    setSalesDate(defaultDate);
    setMonth(defaultMonth);
    setYear(defaultYear);
    setAccountId('');
    setNotes('');
    setLines([createEmptyLine()]);
    setErrors({});
    setErrorBanner('');
    setSuccess(null);
  };

  if (!canManage) {
    return (
      <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
        <View style={styles.guardWrap}>
          <View style={styles.guardCard}>
            <Ionicons color={colors.textMuted} name="lock-closed-outline" size={44} />
            <Text style={styles.guardTitle}>Access Restricted</Text>
            <Text style={styles.guardText}>Manual sales entry is for managers only.</Text>
            <Pressable onPress={() => navigation.goBack()} style={styles.outlineBtn}>
              <Text style={styles.outlineBtnText}>Go Back</Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (success) {
    return (
      <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
        <View style={styles.guardWrap}>
          <View style={styles.successCard}>
            <View style={styles.successIconCircle}>
              <Ionicons color={colors.white} name="checkmark" size={34} />
            </View>
            <Text style={styles.successTitle}>Sales entry recorded successfully</Text>
            <Text style={styles.successInvoice}>Invoice: {success.invoiceNumber}</Text>
            <View style={styles.successButtons}>
              <Pressable onPress={resetForm} style={styles.outlineBtn}>
                <Text style={styles.outlineBtnText}>Add Another</Text>
              </Pressable>
              <Pressable
                onPress={() => navigation.navigate('SalesRecords')}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>View Sales Table</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Pressable onPress={() => navigation.goBack()} style={styles.iconButton}>
              <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
            </Pressable>
            <Text numberOfLines={1} style={styles.title}>Manual Sales Entry</Text>
            <View style={styles.iconButton} />
          </View>

          {errorBanner ? (
            <View style={styles.errorBanner}>
              <Ionicons color={colors.danger} name="alert-circle" size={18} />
              <Text style={styles.errorBannerText}>{errorBanner}</Text>
            </View>
          ) : null}

          <View style={styles.formSection}>
            <FieldLabel label="Invoice Number" />
            <TextInput
              onChangeText={setInvoiceNumber}
              placeholder="MANUAL-001"
              placeholderTextColor={colors.textMuted}
              style={styles.textInput}
              value={invoiceNumber}
            />

            <FieldLabel label="Sales Date" />
            <View style={[styles.dateInputWrap, !salesDate && styles.inputError]}>
              <TextInput
                onChangeText={setSalesDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textMuted}
                style={styles.dateInput}
                value={salesDate}
              />
              <Ionicons color={colors.textMuted} name="calendar-outline" size={20} />
            </View>

            <View style={styles.row}>
              <View style={styles.halfField}>
                <FieldLabel label="Month *" />
                <InlineSelect
                  label="Month"
                  onSelect={setMonth}
                  options={monthOptions}
                  value={month}
                />
                {errors.month ? <Text style={styles.fieldError}>{errors.month}</Text> : null}
              </View>
              <View style={styles.halfField}>
                <FieldLabel label="Year *" />
                <InlineSelect label="Year" onSelect={setYear} options={years} value={year} />
                {errors.year ? <Text style={styles.fieldError}>{errors.year}</Text> : null}
              </View>
            </View>

            <FieldLabel label="Account *" />
            <InlineSelect
              label="Account"
              onSelect={setAccountId}
              options={accounts}
              placeholder={loadingOptions ? 'Loading accounts...' : 'Select account...'}
              searchable
              value={accountId}
            />
            {errors.accountId ? (
              <Text style={styles.fieldError}>{errors.accountId}</Text>
            ) : null}
          </View>

          <View style={styles.productsHeader}>
            <View style={styles.productsHeaderCopy}>
              <Text style={styles.productsTitle}>Products</Text>
              <Text style={styles.productsSubtitle}>All product lines will be sent under the selected account.</Text>
            </View>
            <Pressable onPress={addLine} style={styles.addLineBtn}>
              <Ionicons color={colors.primary} name="add" size={18} />
              <Text style={styles.addLineBtnText}>Add Product</Text>
            </Pressable>
          </View>

          <View style={styles.productStack}>
            {lines.map((line, index) => (
              <ProductLineCard
                key={line.id}
                channels={channels}
                errors={errors}
                index={index}
                line={line}
                loadingOptions={loadingOptions}
                onChannelSelect={(v) => updateLine(line.id, 'channelId', v)}
                onFreeQtyChange={(v) => updateLine(line.id, 'freeQuantity', v)}
                onPriceBasisSelect={(v) => updateLine(line.id, 'priceBasis', v)}
                onProductSelect={(v) => handleProductSelect(line.id, v)}
                onQtyChange={(v) => updateLine(line.id, 'quantity', v)}
                onRemove={() => removeLine(line.id)}
                products={products}
                showRemove={lines.length > 1}
              />
            ))}
          </View>

          <View style={styles.totalEntryCard}>
            <Text style={styles.totalEntryLabel}>Total uploaded entry value</Text>
            <Text style={styles.totalEntryValue}>{totalUploadedValue}</Text>
          </View>

          <View style={styles.formSection}>
            <FieldLabel label="Notes" />
            <TextInput
              multiline
              numberOfLines={4}
              onChangeText={setNotes}
              placeholder="Manual sales entry notes"
              placeholderTextColor={colors.textMuted}
              style={[styles.textInput, styles.multilineInput]}
              textAlignVertical="top"
              value={notes}
            />
          </View>

          <Pressable
            disabled={submitting}
            onPress={handleSubmit}
            style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
          >
            <Ionicons color={colors.white} name="checkmark" size={20} />
            <Text style={styles.submitBtnText}>
              {submitting ? 'Creating...' : `Create ${lines.length} Manual Sale${lines.length === 1 ? '' : 's'}`}
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ProductLineCard({
  channels,
  errors,
  index,
  line,
  loadingOptions,
  onChannelSelect,
  onFreeQtyChange,
  onPriceBasisSelect,
  onProductSelect,
  onQtyChange,
  onRemove,
  products,
  showRemove,
}) {
  const computed = computeLineValue(line);
  const currency = getLineCurrency(line);
  const channelOptions = useMemo(
    () => [{ label: 'No channel', value: '' }, ...channels],
    [channels],
  );

  return (
    <View style={styles.lineCard}>
      <View style={styles.lineHeader}>
        <Text style={styles.lineTitle}>Line {index + 1}</Text>
        {showRemove && (
          <Pressable hitSlop={8} onPress={onRemove} style={styles.removeBtn}>
            <Ionicons color={colors.danger} name="trash-outline" size={18} />
          </Pressable>
        )}
      </View>

      <FieldLabel label="Product *" />
      <InlineSelect
        label="Product"
        onSelect={onProductSelect}
        options={products}
        placeholder={loadingOptions ? 'Loading products...' : 'Select product...'}
        searchable
        value={line.productId}
      />
      {errors[`line_${index}_product`] ? (
        <Text style={styles.fieldError}>{errors[`line_${index}_product`]}</Text>
      ) : null}

      <FieldLabel label="Channel" />
      <InlineSelect
        label="Channel"
        onSelect={onChannelSelect}
        options={channelOptions}
        placeholder="No channel"
        searchable
        value={line.channelId}
      />

      <FieldLabel label="Value Basis *" />
      <InlineSelect
        label="Price Basis"
        onSelect={onPriceBasisSelect}
        options={priceBasisOptions}
        value={line.priceBasis}
      />

      <View style={styles.row}>
        <View style={styles.halfField}>
          <FieldLabel label="Quantity *" />
          <TextInput
            keyboardType="numeric"
            onChangeText={onQtyChange}
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            style={[styles.textInput, errors[`line_${index}_qty`] && styles.inputError]}
            value={line.quantity}
          />
          {errors[`line_${index}_qty`] ? (
            <Text style={styles.fieldError}>{errors[`line_${index}_qty`]}</Text>
          ) : null}
        </View>
        <View style={styles.halfField}>
          <FieldLabel label="Free Quantity" />
          <TextInput
            keyboardType="numeric"
            onChangeText={onFreeQtyChange}
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            style={styles.textInput}
            value={line.freeQuantity}
          />
        </View>
      </View>

      {computed !== null && (
        <View style={styles.computedRow}>
          <Text style={styles.computedLabel}>Line value</Text>
          <Text style={styles.computedValue}>{formatCurrencyValue(computed, currency)}</Text>
        </View>
      )}
    </View>
  );
}

function FieldLabel({ label }) {
  return <Text style={styles.fieldLabel}>{label}</Text>;
}

function InlineSelect({ label, onSelect, options = [], placeholder = 'Select...', searchable = false, value }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = options.find((o) => String(o.value) === String(value ?? ''));
  const displayLabel = selected?.label || placeholder;

  const visibleOptions = useMemo(() => {
    if (!searchable || !query.trim()) return options;
    const lower = query.toLowerCase();
    return options.filter((o) => (o.label || '').toLowerCase().includes(lower));
  }, [options, query, searchable]);

  const handleSelect = (optionValue) => {
    onSelect(optionValue);
    setOpen(false);
    setQuery('');
  };

  const handleClose = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={styles.selectField}>
        <Text
          numberOfLines={1}
          style={[styles.selectFieldText, !selected && styles.selectFieldPlaceholder]}
        >
          {displayLabel}
        </Text>
        <Ionicons color={colors.textMuted} name="chevron-down" size={16} />
      </Pressable>

      <Modal animationType="fade" onRequestClose={handleClose} transparent visible={open}>
        <Pressable onPress={handleClose} style={styles.modalBackdrop}>
          <Pressable style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Select {label}</Text>
            {searchable && (
              <View style={styles.modalSearch}>
                <Ionicons color={colors.textMuted} name="search" size={16} />
                <TextInput
                  autoFocus
                  onChangeText={setQuery}
                  placeholder={`Search ${label.toLowerCase()}...`}
                  placeholderTextColor={colors.textMuted}
                  style={styles.modalSearchInput}
                  value={query}
                />
                {query.length > 0 && (
                  <Pressable onPress={() => setQuery('')}>
                    <Ionicons color={colors.textMuted} name="close-circle" size={16} />
                  </Pressable>
                )}
              </View>
            )}
            <ScrollView showsVerticalScrollIndicator={false}>
              {visibleOptions.map((option) => {
                const active = String(option.value) === String(value ?? '');
                return (
                  <Pressable
                    key={`${label}-${option.value ?? 'none'}`}
                    onPress={() => handleSelect(option.value)}
                    style={[styles.modalOption, active && styles.modalOptionActive]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[styles.modalOptionText, active && styles.modalOptionTextActive]}
                    >
                      {option.label}
                    </Text>
                    {active ? <Ionicons color={colors.white} name="checkmark" size={16} /> : null}
                  </Pressable>
                );
              })}
              {visibleOptions.length === 0 && (
                <Text style={styles.modalNoResults}>No results for "{query}"</Text>
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('4%'), padding: globalWidth('4.8%'), paddingBottom: globalWidth('10%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 },
  iconButton: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(18), fontWeight: '900', textAlign: 'center' },
  errorBanner: { alignItems: 'center', backgroundColor: '#fee2e2', borderColor: '#fca5a5', borderRadius: 14, borderWidth: 1, flexDirection: 'row', gap: 8, padding: 12 },
  errorBannerText: { color: colors.danger, flex: 1, fontSize: scaleFont(13), fontWeight: '700' },
  formSection: { gap: 10 },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 18, borderWidth: 1, gap: 10, padding: globalWidth('4%') },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  sectionHeaderRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  fieldLabel: { color: colors.textSecondary, fontSize: scaleFont(13), fontWeight: '900', letterSpacing: 0.2, marginBottom: 2, marginTop: 4, textTransform: 'uppercase' },
  textInput: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 16, borderWidth: 1, color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '800', minHeight: 58, paddingHorizontal: 16, paddingVertical: 12 },
  dateInputWrap: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 16, borderWidth: 1, flexDirection: 'row', minHeight: 58, paddingHorizontal: 16 },
  dateInput: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(16), fontWeight: '800', paddingVertical: 12 },
  multilineInput: { minHeight: 104, paddingTop: 16 },
  inputError: { borderColor: colors.danger },
  fieldError: { color: colors.danger, fontSize: scaleFont(11), fontWeight: '700', marginTop: 2 },
  row: { flexDirection: 'row', gap: 14 },
  halfField: { flex: 1 },
  selectField: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 16, borderWidth: 1, flexDirection: 'row', gap: 8, minHeight: 58, paddingHorizontal: 16, paddingVertical: 12 },
  selectFieldText: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(16), fontWeight: '800' },
  selectFieldPlaceholder: { color: colors.textMuted, fontWeight: '400' },
  productsHeader: { alignItems: 'flex-start', flexDirection: 'row', gap: 10, justifyContent: 'space-between', marginTop: 4 },
  productsHeaderCopy: { flex: 1, gap: 6 },
  productsTitle: { color: colors.textPrimary, fontSize: scaleFont(21), fontWeight: '900' },
  productsSubtitle: { color: colors.textSecondary, fontSize: scaleFont(14), lineHeight: 20 },
  addLineBtn: { alignItems: 'center', backgroundColor: colors.primaryLight, borderRadius: 14, flexDirection: 'row', gap: 4, minHeight: 44, paddingHorizontal: 14 },
  addLineBtnText: { color: colors.primary, fontSize: scaleFont(15), fontWeight: '900' },
  productStack: { gap: 12 },
  lineCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 18, borderWidth: 1, gap: 10, padding: globalWidth('4.5%') },
  lineHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  lineTitle: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  removeBtn: { padding: 4 },
  computedRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4, paddingTop: 4 },
  computedLabel: { color: colors.textSecondary, fontSize: scaleFont(14), fontWeight: '900' },
  computedValue: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  totalsRow: { alignItems: 'center', borderColor: colors.border, borderTopWidth: 1, flexDirection: 'row', justifyContent: 'space-between', marginTop: 4, paddingTop: 12 },
  totalsLabel: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  totalsValues: { alignItems: 'flex-end', gap: 2 },
  totalsValue: { color: colors.primary, fontSize: scaleFont(14), fontWeight: '900' },
  totalEntryCard: { alignItems: 'center', backgroundColor: colors.primaryLight, borderColor: '#bcd4ff', borderRadius: 16, borderWidth: 1, flexDirection: 'row', justifyContent: 'space-between', minHeight: 64, paddingHorizontal: 18 },
  totalEntryLabel: { color: colors.textSecondary, flex: 1, fontSize: scaleFont(15), fontWeight: '900' },
  totalEntryValue: { color: colors.primary, fontSize: scaleFont(20), fontWeight: '900' },
  submitBtn: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: 16, elevation: 4, flexDirection: 'row', gap: 10, justifyContent: 'center', minHeight: 58, paddingHorizontal: 24, shadowColor: colors.primary, shadowOffset: { height: 6, width: 0 }, shadowOpacity: 0.2, shadowRadius: 12 },
  submitBtnDisabled: { opacity: 0.6 },
  submitBtnText: { color: colors.white, fontSize: scaleFont(18), fontWeight: '900' },
  // Guard / success
  guardWrap: { alignItems: 'center', flex: 1, justifyContent: 'center', padding: globalWidth('6%') },
  guardCard: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 12, borderWidth: 1, gap: 12, padding: globalWidth('6%'), width: '100%' },
  guardTitle: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  guardText: { color: colors.textSecondary, fontSize: scaleFont(14), textAlign: 'center' },
  successCard: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 12, borderWidth: 1, gap: 14, padding: globalWidth('6%'), width: '100%' },
  successIconCircle: { alignItems: 'center', backgroundColor: colors.success, borderRadius: 36, height: 72, justifyContent: 'center', width: 72 },
  successTitle: { color: colors.textPrimary, fontSize: scaleFont(17), fontWeight: '900', textAlign: 'center' },
  successInvoice: { color: colors.textSecondary, fontSize: scaleFont(14), fontWeight: '700' },
  successButtons: { flexDirection: 'row', gap: 10, marginTop: 4, width: '100%' },
  outlineBtn: { alignItems: 'center', borderColor: colors.border, borderRadius: 8, borderWidth: 1, flex: 1, justifyContent: 'center', minHeight: 44 },
  outlineBtnText: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  primaryBtn: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: 8, flex: 1, justifyContent: 'center', minHeight: 44 },
  primaryBtnText: { color: colors.white, fontSize: scaleFont(13), fontWeight: '900' },
  // Modal
  modalBackdrop: { alignItems: 'center', backgroundColor: 'rgba(7,18,47,0.3)', flex: 1, justifyContent: 'center', padding: globalWidth('5%') },
  modalSheet: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 18, borderWidth: 1, gap: 10, maxHeight: '75%', padding: globalWidth('4%'), width: '100%' },
  modalTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  modalSearch: { alignItems: 'center', backgroundColor: colors.surfaceSoft, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: 8, paddingHorizontal: 10, paddingVertical: 8 },
  modalSearchInput: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13) },
  modalOption: { alignItems: 'center', borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', justifyContent: 'space-between', minHeight: 44, paddingHorizontal: 4, paddingVertical: 10 },
  modalOptionActive: { backgroundColor: colors.primary, borderBottomColor: colors.primary, borderRadius: 6, paddingHorizontal: 8 },
  modalOptionText: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13), fontWeight: '700' },
  modalOptionTextActive: { color: colors.white },
  modalNoResults: { color: colors.textMuted, fontSize: scaleFont(13), paddingVertical: 16, textAlign: 'center' },
});
