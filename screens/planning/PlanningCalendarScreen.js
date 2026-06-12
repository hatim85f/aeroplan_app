import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Modal, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import {
  createVisits,
  deleteVisit,
  getMyCalendar,
  listPlanningAccounts,
  submitPlan,
  updateVisit,
} from '../../store/planning/planningApi';
import { addDays, isoDate, planStatusTheme, weekDays, weekStartOf } from './planningUtils';

export default function PlanningCalendarScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const [weekStart, setWeekStart] = useState(() => weekStartOf(new Date()));
  const [accounts, setAccounts] = useState([]);
  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [pickerDay, setPickerDay] = useState(null); // iso date to add to
  const [pickedIds, setPickedIds] = useState([]); // accounts selected in picker
  const [moving, setMoving] = useState(null); // visit being moved

  const days = useMemo(() => weekDays(weekStart), [weekStart]);
  const rangeStart = isoDate(days[0].date);
  const rangeEnd = isoDate(days[6].date);

  const loadAccounts = useCallback(async () => {
    if (!token) return;
    const result = await listPlanningAccounts(token).catch(() => null);
    setAccounts(Array.isArray(result?.data) ? result.data : []);
  }, [token]);

  const loadVisits = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const result = await getMyCalendar(token, { startDate: rangeStart, endDate: rangeEnd });
      setVisits(result?.data?.visits || []);
    } catch { setVisits([]); } finally { setLoading(false); }
  }, [rangeEnd, rangeStart, token]);

  useFocusEffect(useCallback(() => { loadAccounts(); }, [loadAccounts]));
  useEffect(() => { loadVisits(); }, [loadVisits]);

  const visitsByDay = useMemo(() => {
    const map = {};
    visits.forEach((v) => { const k = isoDate(v.visitDate); (map[k] = map[k] || []).push(v); });
    return map;
  }, [visits]);

  const openPicker = (dayIso) => { setPickedIds([]); setPickerDay(dayIso); };

  const togglePicked = (id) => {
    setPickedIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  };

  const addSelectedToDay = async () => {
    const day = pickerDay;
    if (!pickedIds.length) { setPickerDay(null); return; }
    setPickerDay(null);
    try {
      await createVisits(token, pickedIds.map((id) => ({ planningAccountId: id, visitDate: day })));
      setPickedIds([]);
      await loadVisits();
    } catch (error) { Alert.alert('Failed', error.message); }
  };

  const moveToDay = async (dayIso) => {
    const m = moving;
    setMoving(null);
    if (!m || isoDate(m.visitDate) === dayIso) return;
    try { await updateVisit(token, String(m.visitId), { visitDate: dayIso }); await loadVisits(); }
    catch (error) { Alert.alert('Failed', error.message); }
  };

  const removeVisit = (visit) => {
    Alert.alert('Remove visit', `Remove ${visit.accountName}?`, [
      { style: 'cancel', text: 'Cancel' },
      { style: 'destructive', text: 'Remove', onPress: async () => {
        try { await deleteVisit(token, String(visit.visitId)); await loadVisits(); }
        catch (error) { Alert.alert('Failed', error.message); }
      } },
    ]);
  };

  const submit = () => {
    Alert.alert('Submit plan', `Submit your plan for ${rangeStart} → ${rangeEnd}?`, [
      { style: 'cancel', text: 'Cancel' },
      { text: 'Submit', onPress: async () => {
        try {
          setSaving(true);
          const result = await submitPlan(token, { startDate: rangeStart, endDate: rangeEnd });
          await loadVisits();
          Alert.alert('Plan submitted', `${result?.data?.submittedCount ?? 0} visit(s) submitted.`);
        } catch (error) { Alert.alert('Submit failed', error.message); }
        finally { setSaving(false); }
      } },
    ]);
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={loadVisits} />} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.openDrawer()} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="menu" size={26} /></Pressable>
          <Text style={styles.title}>Planning Calendar</Text>
          <Pressable onPress={() => navigation.navigate('PlanningAccounts')} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="business-outline" size={22} /></Pressable>
        </View>

        <View style={styles.weekNav}>
          <Pressable onPress={() => setWeekStart(addDays(weekStart, -7))} style={styles.navBtn}><Ionicons color={colors.textPrimary} name="chevron-back" size={18} /></Pressable>
          <Text style={styles.weekLabel}>{rangeStart} → {rangeEnd}</Text>
          <Pressable onPress={() => setWeekStart(addDays(weekStart, 7))} style={styles.navBtn}><Ionicons color={colors.textPrimary} name="chevron-forward" size={18} /></Pressable>
        </View>
        {moving ? <Text style={styles.movingHint}>Moving “{moving.accountName}” — tap a day’s Move target</Text> : null}

        {days.map((day) => {
          const dayVisits = visitsByDay[day.iso] || [];
          const isToday = day.iso === isoDate(new Date());
          return (
            <View key={day.iso} style={[styles.dayCard, isToday && styles.dayCardToday]}>
              <View style={styles.dayHead}>
                <Text style={styles.dayName}>{day.dayName} {day.dayNum}</Text>
                <View style={styles.dayHeadActions}>
                  {moving ? (
                    <Pressable onPress={() => moveToDay(day.iso)} style={styles.moveHereBtn}>
                      <Text style={styles.moveHereText}>Move here</Text>
                    </Pressable>
                  ) : null}
                  <Pressable onPress={() => openPicker(day.iso)} style={styles.addDayBtn}>
                    <Ionicons color={colors.primary} name="add" size={16} />
                  </Pressable>
                </View>
              </View>
              {dayVisits.map((visit) => {
                const theme = planStatusTheme(visit.planStatus);
                return (
                  <View key={String(visit.visitId)} style={[styles.visitRow, { borderLeftColor: theme.fg }]}>
                    <Text numberOfLines={1} style={styles.visitName}>{visit.accountName}</Text>
                    <View style={[styles.statusPill, { backgroundColor: theme.bg }]}>
                      <Text style={[styles.statusPillText, { color: theme.fg }]}>{theme.label}</Text>
                    </View>
                    <Pressable hitSlop={8} onPress={() => setMoving(visit)}><Ionicons color={colors.textMuted} name="swap-horizontal-outline" size={16} /></Pressable>
                    <Pressable hitSlop={8} onPress={() => removeVisit(visit)}><Ionicons color={colors.danger} name="close" size={16} /></Pressable>
                  </View>
                );
              })}
              {!dayVisits.length ? <Text style={styles.dayEmpty}>No visits planned</Text> : null}
            </View>
          );
        })}

        <AppButton disabled={saving} onPress={submit} title={saving ? 'Submitting…' : 'Submit Plan'} />
      </ScrollView>

      {/* Account picker */}
      <Modal animationType="slide" onRequestClose={() => setPickerDay(null)} transparent visible={Boolean(pickerDay)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add accounts · {pickerDay}</Text>
              <Pressable onPress={() => setPickerDay(null)}><Ionicons color={colors.textMuted} name="close" size={22} /></Pressable>
            </View>
            <ScrollView style={{ maxHeight: 360 }} nestedScrollEnabled>
              {accounts.map((account) => {
                const sel = pickedIds.includes(String(account._id));
                return (
                  <Pressable key={String(account._id)} onPress={() => togglePicked(String(account._id))} style={[styles.pickRow, sel && styles.pickRowActive]}>
                    <Ionicons color={sel ? colors.primary : colors.textMuted} name={sel ? 'checkbox' : 'square-outline'} size={18} />
                    <Text numberOfLines={1} style={styles.pickText}>{account.accountName}</Text>
                  </Pressable>
                );
              })}
              {!accounts.length ? (
                <View style={{ gap: 10, padding: 12 }}>
                  <Text style={styles.dayEmpty}>No planning accounts yet.</Text>
                  <AppButton onPress={() => { setPickerDay(null); navigation.navigate('PlanningAccounts'); }} title="Add accounts" variant="outline" />
                </View>
              ) : null}
            </ScrollView>
            {accounts.length ? (
              <AppButton onPress={addSelectedToDay} title={pickedIds.length ? `Add ${pickedIds.length} to this day` : 'Select accounts'} />
            ) : null}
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
  weekNav: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'center' },
  navBtn: { alignItems: 'center', borderColor: colors.border, borderRadius: 8, borderWidth: 1, height: 36, justifyContent: 'center', width: 36, backgroundColor: colors.white },
  weekLabel: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '900' },
  movingHint: { color: colors.primary, fontSize: scaleFont(12), fontWeight: '800', textAlign: 'center' },
  dayCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 7, padding: 12 },
  dayCardToday: { borderColor: colors.primary },
  dayHead: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  dayName: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  dayHeadActions: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  addDayBtn: { alignItems: 'center', borderColor: colors.primary, borderRadius: 8, borderWidth: 1, height: 30, justifyContent: 'center', width: 30 },
  moveHereBtn: { backgroundColor: colors.primary, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  moveHereText: { color: colors.white, fontSize: scaleFont(11), fontWeight: '900' },
  visitRow: { alignItems: 'center', backgroundColor: colors.backgroundColor, borderColor: colors.border, borderLeftWidth: 3, borderRadius: 7, borderWidth: 1, flexDirection: 'row', gap: 8, paddingHorizontal: 10, paddingVertical: 9 },
  visitName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(12), fontWeight: '700' },
  statusPill: { borderRadius: 7, paddingHorizontal: 7, paddingVertical: 3 },
  statusPillText: { fontSize: scaleFont(9), fontWeight: '900' },
  dayEmpty: { color: colors.textMuted, fontSize: scaleFont(11), fontWeight: '700' },
  modalBackdrop: { backgroundColor: 'rgba(7,18,47,0.42)', flex: 1, justifyContent: 'flex-end' },
  modalCard: { backgroundColor: colors.white, borderTopLeftRadius: 16, borderTopRightRadius: 16, gap: 12, maxHeight: '80%', padding: 18 },
  modalHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  modalTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  pickRow: { alignItems: 'center', borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', gap: 10, paddingVertical: 12 },
  pickRowActive: { backgroundColor: colors.surfaceSoft },
  pickText: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13), fontWeight: '700' },
});
