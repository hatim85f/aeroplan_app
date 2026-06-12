import { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { listProducts } from '../../store/products/productActions';
import { asProductList, getProductId, getProductName, getProductNickname } from '../products/productUtils';
import { createStockUpdate } from '../../store/stockAccounts/stockApi';

const emptyItem = () => ({
  key: `${Date.now()}-${Math.random()}`,
  productId: '',
  search: '',
  open: false,
  currentStock: '',
  adjustmentQuantity: '',
  adjustmentNote: '',
  notes: '',
});

export default function UpdateStockScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const { stockAccountId, stockAccountName } = route?.params || {};
  const [products, setProducts] = useState([]);
  const [items, setItems] = useState([emptyItem()]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!token) return;
    listProducts(token, { limit: 500 })
      .then((result) => setProducts(asProductList(result)))
      .catch(() => setProducts([]));
  }, [token]);

  const productOptions = useMemo(() => products.map((product) => ({
    value: getProductId(product),
    label: getProductNickname(product) && getProductNickname(product) !== '-'
      ? getProductNickname(product)
      : getProductName(product),
  })).filter((option) => option.value), [products]);

  const setItem = (key, patch) => {
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  };

  const saveUpdate = async () => {
    const rows = items.filter((item) => item.productId || String(item.currentStock).trim());

    if (!rows.length) {
      Alert.alert('Nothing to save', 'Add at least one product with its current stock.');
      return;
    }

    const seen = new Set();
    for (const row of rows) {
      if (!row.productId) { Alert.alert('Product required', 'Select a product for every row.'); return; }
      if (seen.has(row.productId)) { Alert.alert('Duplicate product', 'Product already added in this update.'); return; }
      seen.add(row.productId);
      const stock = Number(row.currentStock);
      if (!String(row.currentStock).trim() || !Number.isFinite(stock)) { Alert.alert('Current stock required', 'Enter the current stock for every product.'); return; }
      if (stock < 0) { Alert.alert('Invalid stock', 'Current stock cannot be negative.'); return; }
      const adjustment = Number(row.adjustmentQuantity || 0);
      if (!Number.isFinite(adjustment)) { Alert.alert('Invalid adjustment', 'Adjustment must be a number.'); return; }
      if (adjustment !== 0 && !row.adjustmentNote.trim()) { Alert.alert('Note required', 'Adjustment note is required when an adjustment is entered.'); return; }
    }

    try {
      setSaving(true);
      await createStockUpdate(token, stockAccountId, rows.map((row) => ({
        productId: row.productId,
        currentStock: Number(row.currentStock),
        adjustmentQuantity: Number(row.adjustmentQuantity || 0) || 0,
        adjustmentNote: row.adjustmentNote.trim() || undefined,
        notes: row.notes.trim() || undefined,
      })));
      Alert.alert('Stock updated successfully', '', [
        { onPress: () => navigation.goBack(), text: 'OK' },
      ]);
    } catch (error) {
      Alert.alert('Save failed', error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Pressable onPress={() => navigation.goBack()} style={styles.headerIcon}>
              <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
            </Pressable>
            <View style={styles.headerCopy}>
              <Text numberOfLines={1} style={styles.title}>Update Stock</Text>
              <Text numberOfLines={1} style={styles.subtitle}>{stockAccountName || ''}</Text>
            </View>
            <View style={styles.headerIcon} />
          </View>

          <Text style={styles.helperText}>
            Enter the current stock you count. “Added from Sales” and movement are calculated automatically after saving.
          </Text>

          {items.map((item) => {
            const selected = productOptions.find((option) => option.value === item.productId);
            const filtered = productOptions.filter((option) =>
              !item.search || option.label.toLowerCase().includes(item.search.toLowerCase()));
            return (
              <View key={item.key} style={styles.itemCard}>
                <Text style={styles.fieldLabel}>Product</Text>
                <Pressable onPress={() => setItem(item.key, { open: !item.open })} style={styles.dropdownButton}>
                  <Text numberOfLines={1} style={selected ? styles.dropdownTitle : styles.dropdownPlaceholder}>
                    {selected ? selected.label : 'Select product'}
                  </Text>
                  <Ionicons color={colors.textMuted} name={item.open ? 'chevron-up' : 'chevron-down'} size={18} />
                </Pressable>
                {item.open ? (
                  <View style={styles.dropdownList}>
                    <TextInput
                      onChangeText={(t) => setItem(item.key, { search: t })}
                      placeholder="Search products"
                      placeholderTextColor={colors.textMuted}
                      style={styles.dropdownSearch}
                      value={item.search}
                    />
                    <ScrollView nestedScrollEnabled style={{ maxHeight: 220 }}>
                      {filtered.slice(0, 60).map((option) => (
                        <Pressable
                          key={option.value}
                          onPress={() => setItem(item.key, { productId: option.value, open: false })}
                          style={styles.dropdownItem}
                        >
                          <Text style={styles.dropdownItemTitle}>{option.label}</Text>
                        </Pressable>
                      ))}
                      {!filtered.length ? <Text style={styles.emptyText}>No products found.</Text> : null}
                    </ScrollView>
                  </View>
                ) : null}

                <Text style={styles.fieldLabel}>Current Stock</Text>
                <TextInput
                  keyboardType="numeric"
                  onChangeText={(t) => setItem(item.key, { currentStock: t })}
                  placeholder="e.g. 90"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                  value={String(item.currentStock)}
                />

                <Text style={styles.fieldLabel}>Adjustment (optional, ±)</Text>
                <TextInput
                  keyboardType="numbers-and-punctuation"
                  onChangeText={(t) => setItem(item.key, { adjustmentQuantity: t })}
                  placeholder="e.g. -10"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                  value={String(item.adjustmentQuantity)}
                />

                {Number(item.adjustmentQuantity) ? (
                  <>
                    <Text style={[styles.fieldLabel, { color: colors.warning }]}>Adjustment Note (required)</Text>
                    <TextInput
                      onChangeText={(t) => setItem(item.key, { adjustmentNote: t })}
                      placeholder="e.g. Expiry replacement"
                      placeholderTextColor={colors.textMuted}
                      style={[styles.input, { borderColor: '#f6d28f' }]}
                      value={item.adjustmentNote}
                    />
                  </>
                ) : null}

                <Text style={styles.fieldLabel}>Notes (optional)</Text>
                <TextInput
                  onChangeText={(t) => setItem(item.key, { notes: t })}
                  placeholder="Optional note"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                  value={item.notes}
                />

                {items.length > 1 ? (
                  <Pressable onPress={() => setItems((cur) => cur.filter((entry) => entry.key !== item.key))} style={styles.removeRow}>
                    <Ionicons color={colors.danger} name="trash-outline" size={16} />
                    <Text style={styles.removeRowText}>Remove product</Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })}

          <AppButton
            onPress={() => setItems((cur) => [...cur, emptyItem()])}
            title="+  Add another product"
            variant="outline"
          />
          <AppButton disabled={saving} onPress={saveUpdate} title={saving ? 'Saving…' : 'Save Stock Update'} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  headerCopy: { alignItems: 'center', flex: 1, gap: 2 },
  title: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  subtitle: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  helperText: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '700' },
  itemCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 8, padding: 14 },
  fieldLabel: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800' },
  input: { backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, color: colors.textPrimary, fontSize: scaleFont(14), minHeight: 44, paddingHorizontal: 12 },
  dropdownButton: { alignItems: 'center', backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', justifyContent: 'space-between', minHeight: 44, paddingHorizontal: 12 },
  dropdownTitle: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13), fontWeight: '900' },
  dropdownPlaceholder: { color: colors.textMuted, flex: 1, fontSize: scaleFont(13), fontWeight: '800' },
  dropdownList: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1 },
  dropdownSearch: { borderBottomColor: colors.border, borderBottomWidth: 1, color: colors.textPrimary, fontSize: scaleFont(13), minHeight: 42, paddingHorizontal: 12 },
  dropdownItem: { borderBottomColor: colors.border, borderBottomWidth: 1, padding: 12 },
  dropdownItemTitle: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  removeRow: { alignItems: 'center', flexDirection: 'row', gap: 5, justifyContent: 'center', paddingVertical: 4 },
  removeRowText: { color: colors.danger, fontSize: scaleFont(12), fontWeight: '900' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(12), padding: 12, textAlign: 'center' },
});
