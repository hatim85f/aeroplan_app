import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import FormInput from '../../component/FormInput';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { navigateBack } from '../../navigation/navigationUtils';
import { getAccounts } from '../../store/accounts/accountActions';
import {
  createSalesTeamMember,
  getSalesTeamMemberById,
  listSalesTeamMembers,
  updateSalesTeamMember,
} from '../../store/salesTeam/salesTeamActions';
import { getAccountArea, getAccountId, getAccountName, getAccountTerritory } from '../accounts/accountUtils';
import {
  asSalesTeamList,
  emptySalesTeamForm,
  getSalesTeamMemberFromResult,
  getSalesTeamMemberId,
  getSalesTeamMemberName,
  salesTeamFormToPayload,
  salesTeamMemberToForm,
} from './salesTeamUtils';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SalesTeamFormScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const canManage = canManageStructure(userDetails?.user);
  const memberId = route?.params?.memberId || getSalesTeamMemberId(route?.params?.member);
  const isEditing = Boolean(memberId);
  const [form, setForm] = useState(emptySalesTeamForm());
  const [accounts, setAccounts] = useState([]);
  const [salesTeam, setSalesTeam] = useState([]);
  const [accountSearch, setAccountSearch] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [openAccountList, setOpenAccountList] = useState(false);
  const [openManagerList, setOpenManagerList] = useState(false);
  const [openTeamManagedList, setOpenTeamManagedList] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!token || !canManage) return;

    try {
      setLoading(true);
      const [accountsResult, salesTeamResult, memberResult] = await Promise.all([
        getAccounts(token, { limit: 500 }).catch(() => null),
        listSalesTeamMembers(token, { page: 1, limit: 500 }).catch(() => null),
        memberId ? getSalesTeamMemberById(token, memberId).catch(() => null) : null,
      ]);
      setAccounts(Array.isArray(accountsResult?.data) ? accountsResult.data : []);
      setSalesTeam(asSalesTeamList(salesTeamResult));
      if (memberResult) {
        setForm(salesTeamMemberToForm(getSalesTeamMemberFromResult(memberResult)));
      } else if (route?.params?.member) {
        setForm(salesTeamMemberToForm(route.params.member));
      }
    } catch (error) {
      Alert.alert('Sales team setup failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [canManage, memberId, route?.params?.member, token]);

  useEffect(() => {
    if (!canManage) {
      Alert.alert('Access denied', 'Only managers can create or edit sales team members.');
      navigation.navigate('SalesTeam');
      return;
    }
    loadData();
  }, [canManage, loadData, navigation]);

  const updateField = (field) => (value) => setForm((current) => ({ ...current, [field]: value }));

  const accountOptions = useMemo(() => {
    const normalized = accountSearch.trim().toLowerCase();
    return normalized
      ? accounts.filter((account) => getAccountName(account).toLowerCase().includes(normalized))
      : accounts;
  }, [accountSearch, accounts]);

  const memberOptions = useMemo(() => {
    const normalized = memberSearch.trim().toLowerCase();
    const filtered = normalized
      ? salesTeam.filter((member) => getSalesTeamMemberName(member).toLowerCase().includes(normalized))
      : salesTeam;
    return filtered.filter((member) => getSalesTeamMemberId(member) !== memberId);
  }, [memberId, memberSearch, salesTeam]);

  const toggleAccount = (accountId) => {
    setForm((current) => ({
      ...current,
      accountIds: current.accountIds.includes(accountId)
        ? current.accountIds.filter((id) => id !== accountId)
        : [...current.accountIds, accountId],
    }));
  };

  const toggleManagedMember = (selectedMemberId) => {
    if (selectedMemberId === memberId) return;
    setForm((current) => ({
      ...current,
      teamManaged: current.teamManaged.includes(selectedMemberId)
        ? current.teamManaged.filter((id) => id !== selectedMemberId)
        : [...current.teamManaged, selectedMemberId],
    }));
  };

  const validate = () => {
    if (!form.fullName.trim()) {
      Alert.alert('Missing name', 'Full name is required.');
      return false;
    }
    if (form.email.trim() && !emailPattern.test(form.email.trim())) {
      Alert.alert('Invalid email', 'Enter a valid email address.');
      return false;
    }
    if (isEditing && form.managerId === memberId) {
      Alert.alert('Invalid manager', 'A salesperson cannot be their own manager.');
      return false;
    }
    return true;
  };

  const handleSave = async () => {
    if (!validate()) return;

    const payload = salesTeamFormToPayload(form);
    try {
      setSaving(true);
      if (isEditing) {
        await updateSalesTeamMember(token, memberId, payload);
        Alert.alert('Salesperson updated');
        navigation.navigate('SalesTeamDetails', { memberId });
        return;
      }

      await createSalesTeamMember(token, payload);
      Alert.alert('Salesperson created');
      navigation.navigate('SalesTeam');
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
          <Pressable onPress={() => navigateBack(navigation, isEditing ? 'SalesTeamDetails' : 'SalesTeam', { memberId })} style={styles.backButton}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
          </Pressable>
          <Text style={styles.title}>{isEditing ? 'Edit Salesperson' : 'Add Salesperson'}</Text>
          <View style={styles.backButton} />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Basic Information</Text>
          <FormInput autoCapitalize="words" label="Full Name *" onChangeText={updateField('fullName')} placeholder="Ahmed Sales" value={form.fullName} />
          <FormInput keyboardType="phone-pad" label="Phone" onChangeText={updateField('phone')} placeholder="+971500000000" value={form.phone} />
          <FormInput autoCapitalize="none" keyboardType="email-address" label="Email" onChangeText={updateField('email')} placeholder="sales@example.com" value={form.email} />
          <FormInput autoCapitalize="words" label="Position" onChangeText={updateField('position')} placeholder="Sales Representative" value={form.position} />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Account Assignment</Text>
          <SearchSelector
            icon="search"
            onChangeText={setAccountSearch}
            onPress={() => setOpenAccountList((current) => !current)}
            placeholder="Search and select accounts"
            value={accountSearch}
          />
          {openAccountList ? (
            <View style={styles.dropdownList}>
              {accountOptions.slice(0, 12).map((account) => {
                const accountId = getAccountId(account);
                const selected = form.accountIds.includes(accountId);
                return (
                  <Pressable key={accountId} onPress={() => toggleAccount(accountId)} style={[styles.optionRow, selected && styles.optionRowActive]}>
                    <View style={styles.checkbox}>{selected ? <Ionicons color={colors.white} name="checkmark" size={14} /> : null}</View>
                    <View style={styles.optionCopy}>
                      <Text style={styles.optionTitle}>{getAccountName(account)}</Text>
                      <Text style={styles.optionMeta}>{[getAccountArea(account), getAccountTerritory(account)].filter(Boolean).join(' - ') || 'Account'}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          <ChipList ids={form.accountIds} items={accounts} getId={getAccountId} getLabel={getAccountName} onRemove={toggleAccount} />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Hierarchy</Text>
          <SearchSelector
            icon="person-outline"
            onChangeText={setMemberSearch}
            onPress={() => setOpenManagerList((current) => !current)}
            placeholder="Search and select manager"
            value={memberSearch}
          />
          {openManagerList ? (
            <View style={styles.dropdownList}>
              <Pressable onPress={() => { updateField('managerId')(''); setOpenManagerList(false); }} style={styles.optionRow}>
                <Text style={styles.optionTitle}>No manager</Text>
              </Pressable>
              {memberOptions.slice(0, 12).map((member) => {
                const id = getSalesTeamMemberId(member);
                const selected = form.managerId === id;
                return (
                  <Pressable key={id} onPress={() => { updateField('managerId')(id); setOpenManagerList(false); }} style={[styles.optionRow, selected && styles.optionRowActive]}>
                    <Ionicons color={selected ? colors.primary : colors.textMuted} name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={19} />
                    <Text style={styles.optionTitle}>{getSalesTeamMemberName(member)}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          <Pressable onPress={() => setOpenTeamManagedList((current) => !current)} style={styles.dropdownButton}>
            <Ionicons color={colors.primary} name="people-outline" size={19} />
            <Text style={styles.dropdownText}>{form.teamManaged.length ? `${form.teamManaged.length} team member(s)` : 'Select team managed'}</Text>
            <Ionicons color={colors.textPrimary} name={openTeamManagedList ? 'chevron-up' : 'chevron-down'} size={19} />
          </Pressable>
          {openTeamManagedList ? (
            <View style={styles.dropdownList}>
              {memberOptions.slice(0, 12).map((member) => {
                const id = getSalesTeamMemberId(member);
                const selected = form.teamManaged.includes(id);
                return (
                  <Pressable key={id} onPress={() => toggleManagedMember(id)} style={[styles.optionRow, selected && styles.optionRowActive]}>
                    <View style={styles.checkbox}>{selected ? <Ionicons color={colors.white} name="checkmark" size={14} /> : null}</View>
                    <Text style={styles.optionTitle}>{getSalesTeamMemberName(member)}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Status & Notes</Text>
          <View style={styles.switchRow}>
            <View>
              <Text style={styles.label}>Active Status</Text>
              <Text style={styles.helperText}>{form.isActive ? 'Salesperson is active' : 'Salesperson is inactive'}</Text>
            </View>
            <Switch
              onValueChange={(value) => setForm((current) => ({ ...current, isActive: value, status: value ? 'active' : 'inactive' }))}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={form.isActive ? colors.primary : colors.textMuted}
              value={form.isActive}
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Notes</Text>
            <TextInput multiline onChangeText={updateField('notes')} placeholder="Optional notes" placeholderTextColor={colors.textMuted} style={styles.notesArea} value={form.notes} />
          </View>
        </View>

        <View style={styles.actions}>
          <AppButton onPress={() => navigation.navigate('SalesTeam')} title="Cancel" variant="outline" style={styles.actionButton} />
          <AppButton disabled={loading || saving} onPress={handleSave} title={saving ? 'Saving...' : isEditing ? 'Update Salesperson' : 'Save Salesperson'} style={styles.actionButton} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function SearchSelector({ icon, onChangeText, onPress, placeholder, value }) {
  return (
    <Pressable onPress={onPress} style={styles.searchBox}>
      <Ionicons color={colors.textMuted} name={icon} size={19} />
      <TextInput onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.textMuted} style={styles.searchInput} value={value} />
      <Ionicons color={colors.textPrimary} name="chevron-down" size={19} />
    </Pressable>
  );
}

function ChipList({ getId, getLabel, ids, items, onRemove }) {
  if (!ids.length) return <Text style={styles.helperText}>No selections yet.</Text>;
  return (
    <View style={styles.chipWrap}>
      {ids.map((id) => {
        const item = items.find((entry) => getId(entry) === id);
        return (
          <Pressable key={id} onPress={() => onRemove(id)} style={styles.chip}>
            <Text numberOfLines={1} style={styles.chipText}>{item ? getLabel(item) : id}</Text>
            <Ionicons color={colors.textSecondary} name="close" size={15} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  backButton: { alignItems: 'center', height: globalWidth('10.8%'), justifyContent: 'center', width: globalWidth('10.8%') },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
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
  checkbox: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 6, borderWidth: 1.3, height: globalWidth('6%'), justifyContent: 'center', width: globalWidth('6%') },
  dropdownButton: { alignItems: 'center', backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('2%'), minHeight: globalWidth('12.3%'), paddingHorizontal: globalWidth('3%') },
  dropdownText: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13), fontWeight: '800' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: globalWidth('2%') },
  chip: { alignItems: 'center', backgroundColor: colors.primaryLight, borderRadius: 8, flexDirection: 'row', gap: globalWidth('1.5%'), maxWidth: '100%', paddingHorizontal: globalWidth('2.6%'), paddingVertical: globalWidth('2%') },
  chipText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800', maxWidth: globalWidth('62%') },
  switchRow: { alignItems: 'center', backgroundColor: colors.surfaceSoft, borderRadius: 8, flexDirection: 'row', justifyContent: 'space-between', padding: globalWidth('3%') },
  inputGroup: { gap: 7 },
  label: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '700' },
  helperText: { color: colors.textSecondary, fontSize: scaleFont(12) },
  notesArea: { backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 11, borderWidth: 1, color: colors.textPrimary, fontSize: scaleFont(14), minHeight: 74, padding: 12, textAlignVertical: 'top' },
  actions: { flexDirection: 'row', gap: globalWidth('3%'), marginTop: globalWidth('3%') },
  actionButton: { borderRadius: 8, flex: 1 },
});
