import { useCallback, useEffect, useState } from 'react';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Alert, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { navigateBack } from '../../navigation/navigationUtils';
import { createMedicalRepProductAssignment } from '../../store/medicalRepProductAssignments/medicalRepProductAssignmentActions';
import { listProducts } from '../../store/products/productActions';
import { getMemberId, getMemberLabel, loadAccessibleTeamMembers } from '../accounts/accountMemberUtils';
import { asProductList, getProductId, getProductName, getProductNickname } from '../products/productUtils';

const todayPayload = () => {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

const emptyForm = {
  medicalRepId: '',
  productIds: [],
  percentages: {},
  startDate: todayPayload(),
  endDate: '',
};

export default function ProductAccountabilityFormScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const [form, setForm] = useState(emptyForm);
  const [medicalReps, setMedicalReps] = useState([]);
  const [products, setProducts] = useState([]);
  const [repOpen, setRepOpen] = useState(false);
  const [productsOpen, setProductsOpen] = useState(false);
  const [activeDateField, setActiveDateField] = useState('');
  const [saving, setSaving] = useState(false);

  const loadOptions = useCallback(async () => {
    if (!token) return;
    const [repResult, productResult] = await Promise.all([
      loadAccessibleTeamMembers(token).catch(() => []),
      listProducts(token, { page: 1, limit: 500, status: 'active' }).catch(() => null),
    ]);
    setMedicalReps(repResult.filter((rep) => getMemberId(rep)));
    setProducts(asProductList(productResult).filter((product) => getProductId(product)));
  }, [token]);

  useEffect(() => { loadOptions(); }, [loadOptions]);

  const selectedRep = medicalReps.find((rep) => getMemberId(rep) === form.medicalRepId);
  const selectedProducts = products.filter((product) => form.productIds.includes(getProductId(product)));

  const toggleProduct = (productId) => {
    setForm((current) => {
      const selected = current.productIds.includes(productId);
      return {
        ...current,
        productIds: selected ? current.productIds.filter((id) => id !== productId) : [...current.productIds, productId],
        percentages: selected
          ? Object.fromEntries(Object.entries(current.percentages).filter(([id]) => id !== productId))
          : { ...current.percentages, [productId]: current.percentages[productId] || '100' },
      };
    });
  };

  const updatePercentage = (productId) => (value) => {
    setForm((current) => ({
      ...current,
      percentages: { ...current.percentages, [productId]: value.replace(/[^0-9.]/g, '') },
    }));
  };

  const handleDateChange = (_event, selectedDate) => {
    const field = activeDateField;
    setActiveDateField('');
    if (!field || !selectedDate) return;
    const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
    const day = String(selectedDate.getDate()).padStart(2, '0');
    setForm((current) => ({ ...current, [field]: `${selectedDate.getFullYear()}-${month}-${day}` }));
  };

  const save = async () => {
    if (!form.medicalRepId || !form.productIds.length || !form.startDate || !form.endDate) {
      Alert.alert('Missing details', 'Select a medical rep, product, start date, and end date.');
      return;
    }
    if (new Date(form.endDate) < new Date(form.startDate)) {
      Alert.alert('Invalid dates', 'End date cannot be before start date.');
      return;
    }
    for (const productId of form.productIds) {
      const percentage = Number(form.percentages[productId] || 0);
      if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
        Alert.alert('Invalid accountability', 'Each accountability percentage must be between 0 and 100.');
        return;
      }
    }

    try {
      setSaving(true);
      await createMedicalRepProductAssignment(token, {
        medicalRepId: form.medicalRepId,
        products: form.productIds.map((productId) => ({
          productId,
          percentage: Number(form.percentages[productId] || 0),
        })),
        startDate: form.startDate,
        endDate: form.endDate,
      });
      Alert.alert('Accountability saved');
      navigation.navigate('TargetAssignments');
    } catch (error) {
      Alert.alert('Accountability failed', error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigateBack(navigation, 'TargetAssignments')} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="chevron-back" size={27} /></Pressable>
          <Text style={styles.title}>Product Accountability</Text>
          <View style={styles.headerIcon} />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Medical Rep Accountability</Text>
          <Dropdown
            label="Medical Rep"
            onOpen={() => setRepOpen((current) => !current)}
            open={repOpen}
            options={medicalReps.map((rep) => ({ label: getMemberLabel(rep), value: getMemberId(rep) }))}
            placeholder="Select medical rep"
            valueLabel={selectedRep ? getMemberLabel(selectedRep) : ''}
            onSelect={(medicalRepId) => {
              setForm((current) => ({ ...current, medicalRepId }));
              setRepOpen(false);
            }}
          />

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Products</Text>
            <Pressable onPress={() => setProductsOpen((current) => !current)} style={styles.dropdownButton}>
              <Text style={selectedProducts.length ? styles.dropdownTitle : styles.dropdownPlaceholder}>
                {selectedProducts.length ? `${selectedProducts.length} selected` : 'Select products'}
              </Text>
              <Ionicons color={colors.textPrimary} name={productsOpen ? 'chevron-up' : 'chevron-down'} size={18} />
            </Pressable>
            {productsOpen ? (
              <ScrollView nestedScrollEnabled style={styles.dropdownList}>
                {products.map((product) => {
                  const productId = getProductId(product);
                  const selected = form.productIds.includes(productId);
                  return (
                    <Pressable key={productId} onPress={() => toggleProduct(productId)} style={[styles.dropdownItem, selected && styles.dropdownItemActive]}>
                      <Text style={styles.dropdownItemTitle}>{getProductName(product)}</Text>
                      <Text style={styles.metaText}>{getProductNickname(product)}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}
          </View>

          {selectedProducts.map((product) => {
            const productId = getProductId(product);
            return <Input key={productId} label={`${getProductName(product)} Accountability %`} onChangeText={updatePercentage(productId)} value={form.percentages[productId] || ''} />;
          })}

          <View style={styles.twoColumn}>
            <DateField label="Start Date" onPress={() => setActiveDateField('startDate')} value={form.startDate} />
            <DateField label="End Date" onPress={() => setActiveDateField('endDate')} value={form.endDate} />
          </View>
        </View>

        <View style={styles.actions}>
          <AppButton onPress={() => navigation.navigate('TargetAssignments')} title="Cancel" variant="outline" style={styles.actionButton} />
          <AppButton disabled={saving} onPress={save} title={saving ? 'Saving...' : 'Save'} style={styles.actionButton} />
        </View>
        {activeDateField ? <DateTimePicker mode="date" onChange={handleDateChange} value={new Date(form[activeDateField] || todayPayload())} /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Dropdown({ label, onOpen, onSelect, open, options, placeholder, valueLabel }) {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>
      <Pressable onPress={onOpen} style={styles.dropdownButton}>
        <Text style={valueLabel ? styles.dropdownTitle : styles.dropdownPlaceholder}>{valueLabel || placeholder}</Text>
        <Ionicons color={colors.textPrimary} name={open ? 'chevron-up' : 'chevron-down'} size={18} />
      </Pressable>
      {open ? (
        <ScrollView nestedScrollEnabled style={styles.dropdownList}>
          {options.map((option) => (
            <Pressable key={option.value} onPress={() => onSelect(option.value)} style={styles.dropdownItem}>
              <Text style={styles.dropdownItemTitle}>{option.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

function Input({ label, onChangeText, value }) {
  return <View style={styles.inputGroup}><Text style={styles.label}>{label}</Text><TextInput keyboardType="numeric" onChangeText={onChangeText} placeholder="100" placeholderTextColor={colors.textMuted} style={styles.input} value={value} /></View>;
}

function DateField({ label, onPress, value }) {
  return <View style={styles.inputGroup}><Text style={styles.label}>{label}</Text><Pressable onPress={onPress} style={styles.dateInput}><Text style={value ? styles.dateText : styles.dropdownPlaceholder}>{value || 'Select date'}</Text><Ionicons color={colors.textSecondary} name="calendar-outline" size={17} /></Pressable></View>;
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
  dropdownButton: { alignItems: 'center', backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', justifyContent: 'space-between', minHeight: 46, paddingHorizontal: 12 },
  dropdownTitle: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13), fontWeight: '900' },
  dropdownPlaceholder: { color: colors.textMuted, flex: 1, fontSize: scaleFont(13), fontWeight: '800' },
  dropdownList: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, maxHeight: 260 },
  dropdownItem: { borderBottomColor: colors.border, borderBottomWidth: 1, gap: 3, padding: 12 },
  dropdownItemActive: { backgroundColor: colors.primaryLight },
  dropdownItemTitle: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  metaText: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  twoColumn: { flexDirection: 'row', gap: 8 },
  dateInput: { alignItems: 'center', backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', justifyContent: 'space-between', minHeight: 44, paddingHorizontal: 12 },
  dateText: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(12), fontWeight: '800' },
  actions: { flexDirection: 'row', gap: 10 },
  actionButton: { flex: 1 },
});
