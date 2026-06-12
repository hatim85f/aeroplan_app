import { useEffect, useState } from 'react';
import { Alert, Pressable, SafeAreaView, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { navigateBack } from '../../navigation/navigationUtils';
import { createTargetPhasing, updateTargetPhasing } from '../../store/targets/targetPhasingApi';
import { buildEqualMonths, formatNumber, getId, months } from './targetUtils';

export default function TargetPhasingFormScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const editing = route?.params?.phasing || null;
  const [form, setForm] = useState({ name: '', year: String(new Date().getFullYear()), isDefault: false, status: 'active', months: buildEqualMonths() });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editing) return;
    setForm({
      name: editing.name || '',
      year: String(editing.year || new Date().getFullYear()),
      isDefault: Boolean(editing.isDefault),
      status: editing.status || 'active',
      months: months.map((month) => {
        const found = (editing.months || []).find((row) => Number(row.month) === month.month);
        return { ...month, percentage: Number(found?.percentage || 0) };
      }),
    });
  }, [editing]);

  const total = form.months.reduce((sum, row) => sum + Number(row.percentage || 0), 0);
  const updateMonth = (month, value) => setForm((current) => ({ ...current, months: current.months.map((row) => row.month === month ? { ...row, percentage: value } : row) }));

  const validate = () => {
    if (!form.name.trim() || !form.year) {
      Alert.alert('Missing details', 'Name and year are required.');
      return false;
    }
    if (form.months.some((row) => Number(row.percentage) < 0 || Number(row.month) < 1 || Number(row.month) > 12)) {
      Alert.alert('Invalid phasing', 'Percentages cannot be negative and months must be 1-12.');
      return false;
    }
    if (Number(total.toFixed(2)) !== 100) {
      Alert.alert('Invalid phasing', 'Total phasing percentage must equal 100%.');
      return false;
    }
    return true;
  };

  const save = async () => {
    if (!validate()) return;
    const payload = {
      name: form.name.trim(),
      year: Number(form.year),
      isDefault: form.isDefault,
      status: form.status,
      months: form.months.map(({ month, percentage }) => ({ month, percentage: Number(percentage || 0) })),
    };
    try {
      setSaving(true);
      if (editing) await updateTargetPhasing(token, getId(editing), payload);
      else await createTargetPhasing(token, payload);
      Alert.alert(editing ? 'Phasing updated' : 'Phasing created');
      navigation.navigate('TargetPhasing');
    } catch (error) {
      Alert.alert('Phasing save failed', error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigateBack(navigation, 'TargetPhasing')} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="chevron-back" size={27} /></Pressable>
          <Text style={styles.title}>{editing ? 'Edit Target Phasing' : 'Add Target Phasing'}</Text>
          <View style={styles.headerIcon} />
        </View>
        <View style={styles.card}>
          <Input label="Name" onChangeText={(name) => setForm((current) => ({ ...current, name }))} value={form.name} />
          <Input label="Year" onChangeText={(year) => setForm((current) => ({ ...current, year }))} value={form.year} />
          <View style={styles.switchRow}><Text style={styles.label}>Default phasing</Text><Switch onValueChange={(isDefault) => setForm((current) => ({ ...current, isDefault }))} value={form.isDefault} /></View>
          <View style={styles.quickRow}>
            <SmallButton label="Equal distribution" onPress={() => setForm((current) => ({ ...current, months: buildEqualMonths() }))} />
            <SmallButton label="Clear phasing" onPress={() => setForm((current) => ({ ...current, months: months.map((month) => ({ ...month, percentage: 0 })) }))} />
          </View>
          <Text style={Number(total.toFixed(2)) === 100 ? styles.goodTotal : styles.badTotal}>Total: {formatNumber(total)}%</Text>
          {form.months.map((row) => (
            <View key={row.month} style={styles.monthRow}>
              <Text style={styles.monthName}>{row.monthName}</Text>
              <TextInput keyboardType="numeric" onChangeText={(value) => updateMonth(row.month, value)} style={styles.monthInput} value={String(row.percentage)} />
            </View>
          ))}
        </View>
        <View style={styles.actions}>
          <AppButton onPress={() => navigation.navigate('TargetPhasing')} title="Cancel" variant="outline" style={styles.actionButton} />
          <AppButton disabled={saving} onPress={save} title={saving ? 'Saving...' : 'Save Phasing'} style={styles.actionButton} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Input({ label, onChangeText, value }) {
  return <View style={styles.inputGroup}><Text style={styles.label}>{label}</Text><TextInput onChangeText={onChangeText} placeholder={label} placeholderTextColor={colors.textMuted} style={styles.input} value={value} /></View>;
}

function SmallButton({ label, onPress }) {
  return <Pressable onPress={onPress} style={styles.smallButton}><Text style={styles.smallButtonText}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(17), fontWeight: '900', textAlign: 'center' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 12, padding: 14 },
  inputGroup: { gap: 6 },
  label: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800' },
  input: { backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, color: colors.textPrimary, minHeight: 44, paddingHorizontal: 12 },
  switchRow: { alignItems: 'center', backgroundColor: colors.surfaceSoft, borderRadius: 8, flexDirection: 'row', justifyContent: 'space-between', padding: 12 },
  quickRow: { flexDirection: 'row', gap: 8 },
  smallButton: { alignItems: 'center', borderColor: colors.primary, borderRadius: 7, borderWidth: 1, flex: 1, minHeight: 38, justifyContent: 'center' },
  smallButtonText: { color: colors.primary, fontSize: scaleFont(11), fontWeight: '900' },
  goodTotal: { color: colors.success, fontSize: scaleFont(13), fontWeight: '900' },
  badTotal: { color: colors.danger, fontSize: scaleFont(13), fontWeight: '900' },
  monthRow: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  monthName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13), fontWeight: '900' },
  monthInput: { backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, color: colors.textPrimary, minHeight: 40, paddingHorizontal: 12, width: 110 },
  actions: { flexDirection: 'row', gap: 10 },
  actionButton: { flex: 1 },
});
