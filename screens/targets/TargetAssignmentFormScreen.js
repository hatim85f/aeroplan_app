import { useCallback, useEffect, useMemo, useState } from 'react';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Alert, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { listProducts } from '../../store/products/productActions';
import { listSalesTeamMembers } from '../../store/salesTeam/salesTeamActions';
import { createTargetAssignment, updateTargetAssignment } from '../../store/targets/targetApi';
import { asProductList, getPricingChannelId, getPricingChannelName, getProductChannelPricing, getProductId as getRawProductId, getProductName, getProductNickname } from '../products/productUtils';
import { getAssignment, getChannelId, getId, getProductId, getRepId, parseDate, datePayload } from './targetUtils';

const emptyForm = {
  userId: '',
  productId: '',
  channelId: '',
  year: String(new Date().getFullYear()),
  startDate: datePayload(),
  endDate: datePayload(),
  totalTargetUnits: '',
  totalTargetValue: '',
  notes: '',
  status: 'active',
};

export default function TargetAssignmentFormScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const source = route?.params?.duplicateFrom || route?.params?.assignment || {};
  const editingId = route?.params?.duplicateFrom ? '' : getId(source);
  const [form, setForm] = useState(emptyForm);
  const [products, setProducts] = useState([]);
  const [reps, setReps] = useState([]);
  const [activePicker, setActivePicker] = useState('');
  const [saving, setSaving] = useState(false);

  const loadOptions = useCallback(async () => {
    if (!token) return;
    const [productsResult, repsResult] = await Promise.all([
      listProducts(token, { page: 1, limit: 500, status: 'active' }).catch(() => null),
      listSalesTeamMembers(token, { page: 1, limit: 500, status: 'active' }).catch(() => null),
    ]);
    setProducts(asProductList(productsResult));
    setReps(extractOptionsList(repsResult));
  }, [token]);

  useEffect(() => { loadOptions(); }, [loadOptions]);

  useEffect(() => {
    if (!Object.keys(source).length) return;
    const target = getAssignment(source);
    setForm({
      userId: getRepId(target),
      productId: getProductId(target),
      channelId: getChannelId(target),
      year: String(target.year || new Date().getFullYear()),
      startDate: String(target.startDate || '').slice(0, 10) || datePayload(),
      endDate: String(target.endDate || '').slice(0, 10) || datePayload(),
      totalTargetUnits: String(target.totalTargetUnits ?? ''),
      totalTargetValue: String(target.totalTargetValue ?? ''),
      notes: target.notes || '',
      status: target.status || 'active',
    });
  }, [source]);

  const selectedProduct = products.find((product) => getRawProductId(product) === form.productId);
  const availablePricing = useMemo(() => getProductChannelPricing(selectedProduct), [selectedProduct]);
  const selectedPricing = availablePricing.find((pricing) => getPricingChannelId(pricing) === form.channelId);

  const updateField = (field) => (value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
      ...(field === 'productId' ? { channelId: '' } : {}),
    }));
  };

  const handleDateChange = (event, selectedDate) => {
    const field = activePicker;
    setActivePicker('');
    if (!field || event.type === 'dismissed' || !selectedDate) return;
    updateField(field)(datePayload(selectedDate));
  };

  const validate = () => {
    if (!form.userId || !form.productId || !form.channelId || !form.year || !form.startDate || !form.endDate) {
      Alert.alert('Missing details', 'Rep, product, channel, year, start date, and end date are required.');
      return false;
    }
    if (new Date(form.endDate) <= new Date(form.startDate)) {
      Alert.alert('Invalid dates', 'End date must be after start date.');
      return false;
    }
    if (!form.totalTargetUnits && !form.totalTargetValue) {
      Alert.alert('Missing target', 'Enter total target units or total target value.');
      return false;
    }
    return true;
  };

  const save = async () => {
    if (!validate()) return;
    const payload = {
      userId: form.userId,
      productId: form.productId,
      channelId: form.channelId,
      year: Number(form.year),
      startDate: form.startDate,
      endDate: form.endDate,
      totalTargetUnits: Number(form.totalTargetUnits || 0),
      totalTargetValue: Number(form.totalTargetValue || 0),
      notes: form.notes.trim(),
      status: form.status,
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
          <Pressable onPress={() => navigation.navigate('TargetAssignments')} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="chevron-back" size={27} /></Pressable>
          <Text style={styles.title}>{editingId ? 'Edit Target Assignment' : 'Add Target Assignment'}</Text>
          <View style={styles.headerIcon} />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Assignment Details</Text>
          <Selector label="Medical Rep" onSelect={updateField('userId')} options={reps.map((rep) => ({ label: rep.fullName || rep.name || rep.userName || rep.appId, value: rep._id || rep.id || rep.userId }))} value={form.userId} />
          <Selector label="Product" onSelect={updateField('productId')} options={products.map((product) => ({ label: `${getProductName(product)} (${getProductNickname(product)})`, value: getRawProductId(product) }))} value={form.productId} />
          <Selector label="Sales Channel" onSelect={updateField('channelId')} options={availablePricing.map((pricing) => ({ label: getPricingChannelName(pricing), value: getPricingChannelId(pricing) }))} value={form.channelId} />
          {selectedPricing ? (
            <View style={styles.readOnlyBox}>
              <Text style={styles.metaText}>Target Value Basis: {selectedPricing.targetValueBasis || 'cifUsd'}</Text>
              <Text style={styles.metaText}>Target Currency: {selectedPricing.targetCurrency || 'USD'}</Text>
            </View>
          ) : null}
          <Input label="Year" onChangeText={updateField('year')} value={form.year} />
          <View style={styles.twoColumn}>
            <DateField label="Start Date" onPress={() => setActivePicker('startDate')} value={form.startDate} />
            <DateField label="End Date" onPress={() => setActivePicker('endDate')} value={form.endDate} />
          </View>
          <View style={styles.twoColumn}>
            <Input label="Total Target Units" onChangeText={updateField('totalTargetUnits')} value={form.totalTargetUnits} />
            <Input label="Total Target Value" onChangeText={updateField('totalTargetValue')} value={form.totalTargetValue} />
          </View>
          <Selector label="Status" onSelect={updateField('status')} options={['active', 'upcoming', 'inactive'].map((status) => ({ label: status, value: status }))} value={form.status} />
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Notes</Text>
            <TextInput multiline onChangeText={updateField('notes')} placeholder="Target notes" placeholderTextColor={colors.textMuted} style={styles.textArea} value={form.notes} />
          </View>
        </View>

        <View style={styles.actions}>
          <AppButton onPress={() => navigation.navigate('TargetAssignments')} title="Cancel" variant="outline" style={styles.actionButton} />
          <AppButton disabled={saving} onPress={save} title={saving ? 'Saving...' : 'Save Target Assignment'} style={styles.actionButton} />
        </View>
        {activePicker ? <DateTimePicker mode="date" onChange={handleDateChange} value={parseDate(form[activePicker])} /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Input({ label, onChangeText, value }) {
  return <View style={styles.inputGroup}><Text style={styles.label}>{label}</Text><TextInput keyboardType={label.includes('Target') || label === 'Year' ? 'numeric' : 'default'} onChangeText={onChangeText} placeholder={label} placeholderTextColor={colors.textMuted} style={styles.input} value={value} /></View>;
}

function DateField({ label, onPress, value }) {
  return <View style={styles.inputGroup}><Text style={styles.label}>{label}</Text><Pressable onPress={onPress} style={styles.dateInput}><Text style={styles.dateText}>{value}</Text><Ionicons color={colors.textSecondary} name="calendar-outline" size={17} /></Pressable></View>;
}

function Selector({ label, onSelect, options, value }) {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.optionRow}>
        {options.map((option) => (
          <Pressable key={option.value} onPress={() => onSelect(option.value)} style={[styles.optionChip, value === option.value && styles.optionChipActive]}>
            <Text style={[styles.optionText, value === option.value && styles.optionTextActive]}>{option.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

function extractOptionsList(result) {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.salesTeam)) return result.salesTeam;
  if (Array.isArray(result?.members)) return result.members;
  if (Array.isArray(result?.users)) return result.users;
  if (Array.isArray(result?.data?.salesTeam)) return result.data.salesTeam;
  if (Array.isArray(result?.data?.members)) return result.data.members;
  if (Array.isArray(result?.data?.users)) return result.data.users;
  return [];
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
  textArea: { backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, color: colors.textPrimary, minHeight: 80, padding: 12, textAlignVertical: 'top' },
  twoColumn: { flexDirection: 'row', gap: 8 },
  dateInput: { alignItems: 'center', backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', justifyContent: 'space-between', minHeight: 44, paddingHorizontal: 12 },
  dateText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800' },
  optionRow: { gap: 8 },
  optionChip: { backgroundColor: colors.surfaceSoft, borderColor: colors.border, borderRadius: 18, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  optionChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  optionText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800' },
  optionTextActive: { color: colors.white },
  readOnlyBox: { backgroundColor: colors.surfaceSoft, borderRadius: 8, gap: 4, padding: 10 },
  metaText: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  actions: { flexDirection: 'row', gap: 10 },
  actionButton: { flex: 1 },
});
