import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Modal, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import {
  createPlanningAccount,
  deletePlanningAccount,
  getAccountSource,
  listPlanningAccounts,
} from '../../store/planning/planningApi';
import { fmtDisplayDate } from './planningUtils';

const ACCOUNT_TYPES = ['clinic', 'hospital', 'pharmacy', 'drugstore', 'other'];

export default function PlanningAccountsScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const [accounts, setAccounts] = useState([]);
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const [loading, setLoading] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [mode, setMode] = useState('main');
  const [source, setSource] = useState([]);
  const [sourceSearch, setSourceSearch] = useState('');
  const [picked, setPicked] = useState([]);
  const [custom, setCustom] = useState({ accountName: '', accountType: 'clinic', area: '', territory: '', notes: '' });
  const [saving, setSaving] = useState(false);

  const loadList = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const result = await listPlanningAccounts(token, applied ? { search: applied } : {});
      setAccounts(Array.isArray(result?.data) ? result.data : []);
    } catch (error) {
      Alert.alert('Planning accounts failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [applied, token]);

  useEffect(() => { loadList(); }, [loadList]);
  useEffect(() => {
    const t = setTimeout(() => setApplied(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!token || !showAdd || mode !== 'main') return;
    getAccountSource(token, sourceSearch ? { search: sourceSearch } : {})
      .then((result) => setSource(Array.isArray(result?.data) ? result.data : []))
      .catch(() => setSource([]));
  }, [mode, showAdd, sourceSearch, token]);

  const addAccount = async () => {
    try {
      setSaving(true);
      if (mode === 'main') {
        if (!picked.length) { Alert.alert('Account required', 'Select at least one account.'); setSaving(false); return; }
        await createPlanningAccount(token, { accountIds: picked });
      } else {
        if (!custom.accountName.trim()) { Alert.alert('Name required', 'Enter an account name.'); setSaving(false); return; }
        await createPlanningAccount(token, { ...custom, accountName: custom.accountName.trim(), isCustomAccount: true });
      }
      setShowAdd(false);
      setPicked([]); setSourceSearch(''); setCustom({ accountName: '', accountType: 'clinic', area: '', territory: '', notes: '' });
      await loadList();
    } catch (error) {
      Alert.alert('Failed', error.message);
    } finally {
      setSaving(false);
    }
  };

  const removeAccount = (entry) => {
    Alert.alert('Remove account', `Remove "${entry.accountName}" from planning?`, [
      { style: 'cancel', text: 'Cancel' },
      { style: 'destructive', text: 'Remove', onPress: async () => {
        try { await deletePlanningAccount(token, String(entry._id)); await loadList(); }
        catch (error) { Alert.alert('Failed', error.message); }
      } },
    ]);
  };

  const filteredSource = useMemo(() => source.slice(0, 60), [source]);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={loadList} />} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.openDrawer()} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="menu" size={26} /></Pressable>
          <Text style={styles.title}>Planning Accounts</Text>
          <Pressable onPress={() => navigation.navigate('PlanningCalendar')} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="calendar-outline" size={23} /></Pressable>
        </View>

        <View style={styles.searchBox}>
          <Ionicons color={colors.textMuted} name="search-outline" size={16} />
          <TextInput onChangeText={setSearch} placeholder="Search…" placeholderTextColor={colors.textMuted} style={styles.searchInput} value={search} />
        </View>

        <AppButton onPress={() => setShowAdd(true)} title="+  Add Planning Account" variant="outline" />

        {accounts.map((entry) => (
          <View key={String(entry._id)} style={styles.card}>
            <View style={styles.cardTop}>
              <Text numberOfLines={1} style={styles.accountName}>{entry.accountName}</Text>
              <Pressable onPress={() => removeAccount(entry)}><Ionicons color={colors.danger} name="trash-outline" size={18} /></Pressable>
            </View>
            <View style={styles.metaRow}>
              <View style={[styles.srcChip, { backgroundColor: entry.isCustomAccount ? '#fff4d6' : '#e8f1ff' }]}>
                <Text style={[styles.srcChipText, { color: entry.isCustomAccount ? '#a16207' : '#1d4ed8' }]}>{entry.isCustomAccount ? 'Custom' : 'Main'}</Text>
              </View>
              {entry.area ? <Text style={styles.metaText}>{entry.area}</Text> : null}
              <Text style={styles.metaText}>{entry.plannedVisitsCount} visits</Text>
            </View>
            <Text style={styles.metaSub}>Last planned: {fmtDisplayDate(entry.lastPlannedVisit?.date || entry.lastPlannedVisit)}</Text>
          </View>
        ))}
        {!loading && !accounts.length ? <Text style={styles.emptyText}>No planning accounts yet. Add one to start planning.</Text> : null}
      </ScrollView>

      <Modal animationType="slide" onRequestClose={() => setShowAdd(false)} transparent visible={showAdd}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Planning Account</Text>
              <Pressable onPress={() => setShowAdd(false)}><Ionicons color={colors.textMuted} name="close" size={22} /></Pressable>
            </View>
            <View style={styles.segment}>
              {[{ k: 'main', l: 'Main Account' }, { k: 'custom', l: 'Custom' }].map((opt) => {
                const active = mode === opt.k;
                return (
                  <Pressable key={opt.k} onPress={() => setMode(opt.k)} style={[styles.segmentBtn, active && styles.segmentBtnActive]}>
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{opt.l}</Text>
                  </Pressable>
                );
              })}
            </View>

            {mode === 'main' ? (
              <>
                <View style={styles.searchBox}>
                  <Ionicons color={colors.textMuted} name="search-outline" size={15} />
                  <TextInput onChangeText={setSourceSearch} placeholder="Search accounts…" placeholderTextColor={colors.textMuted} style={styles.searchInput} value={sourceSearch} />
                </View>
                <Text style={styles.pickedCount}>{picked.length} selected</Text>
                <ScrollView style={{ maxHeight: 260 }} nestedScrollEnabled>
                  {filteredSource.map((account) => {
                    const id = String(account.accountId);
                    const sel = picked.includes(id);
                    return (
                      <Pressable key={id} onPress={() => setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))} style={[styles.sourceOpt, sel && styles.sourceOptActive]}>
                        <Ionicons color={sel ? colors.primary : colors.textMuted} name={sel ? 'checkbox' : 'square-outline'} size={17} />
                        <Text numberOfLines={1} style={styles.sourceOptText}>{account.accountName}</Text>
                      </Pressable>
                    );
                  })}
                  {!filteredSource.length ? <Text style={styles.emptyText}>No accounts found.</Text> : null}
                </ScrollView>
              </>
            ) : (
              <ScrollView style={{ maxHeight: 320 }} nestedScrollEnabled>
                <Text style={styles.fieldLabel}>Account Name</Text>
                <TextInput onChangeText={(t) => setCustom((c) => ({ ...c, accountName: t }))} placeholder="e.g. New Clinic" placeholderTextColor={colors.textMuted} style={styles.input} value={custom.accountName} />
                <Text style={styles.fieldLabel}>Type</Text>
                <View style={styles.chipRow}>
                  {ACCOUNT_TYPES.map((type) => {
                    const active = custom.accountType === type;
                    return (
                      <Pressable key={type} onPress={() => setCustom((c) => ({ ...c, accountType: type }))} style={[styles.chip, active && styles.chipActive]}>
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{type}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={styles.fieldLabel}>Area</Text>
                <TextInput onChangeText={(t) => setCustom((c) => ({ ...c, area: t }))} placeholderTextColor={colors.textMuted} style={styles.input} value={custom.area} />
                <Text style={styles.fieldLabel}>Notes</Text>
                <TextInput onChangeText={(t) => setCustom((c) => ({ ...c, notes: t }))} placeholderTextColor={colors.textMuted} style={styles.input} value={custom.notes} />
              </ScrollView>
            )}

            <AppButton disabled={saving} onPress={addAccount} title={saving ? 'Adding…' : 'Add'} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  searchBox: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 10, borderWidth: 1, flexDirection: 'row', gap: 8, minHeight: 46, paddingHorizontal: 12 },
  searchInput: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13), paddingVertical: 10 },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 7, padding: 14 },
  cardTop: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'space-between' },
  accountName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(15), fontWeight: '900' },
  metaRow: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  srcChip: { borderRadius: 7, paddingHorizontal: 8, paddingVertical: 3 },
  srcChipText: { fontSize: scaleFont(10), fontWeight: '900' },
  metaText: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  metaSub: { color: colors.textMuted, fontSize: scaleFont(11), fontWeight: '700' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center' },
  modalBackdrop: { backgroundColor: 'rgba(7,18,47,0.42)', flex: 1, justifyContent: 'flex-end' },
  modalCard: { backgroundColor: colors.white, borderTopLeftRadius: 16, borderTopRightRadius: 16, gap: 12, maxHeight: '88%', padding: 18 },
  modalHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  modalTitle: { color: colors.textPrimary, fontSize: scaleFont(17), fontWeight: '900' },
  segment: { backgroundColor: colors.surfaceSoft, borderColor: colors.border, borderRadius: 10, borderWidth: 1, flexDirection: 'row', padding: 3 },
  segmentBtn: { alignItems: 'center', borderRadius: 8, flex: 1, paddingVertical: 9 },
  segmentBtnActive: { backgroundColor: colors.primary },
  segmentText: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '800' },
  segmentTextActive: { color: colors.white },
  pickedCount: { color: colors.primary, fontSize: scaleFont(11), fontWeight: '900' },
  sourceOpt: { alignItems: 'center', borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', gap: 8, paddingVertical: 11 },
  sourceOptActive: { backgroundColor: colors.surfaceSoft },
  sourceOptText: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13), fontWeight: '700' },
  fieldLabel: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800', marginBottom: 5, marginTop: 8 },
  input: { backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, color: colors.textPrimary, fontSize: scaleFont(14), minHeight: 44, paddingHorizontal: 12 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { borderColor: colors.border, borderRadius: 14, borderWidth: 1, paddingHorizontal: 11, paddingVertical: 6 },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.textPrimary, fontSize: scaleFont(11), fontWeight: '700', textTransform: 'capitalize' },
  chipTextActive: { color: colors.white },
});
