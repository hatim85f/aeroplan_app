import { useEffect, useMemo, useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { navigateBack } from '../../navigation/navigationUtils';
import { createTask, getAssignableUsers } from '../../store/tasks/taskApi';

const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const FREQUENCIES = ['daily', 'weekly', 'monthly'];

const todayISO = () => new Date().toISOString().slice(0, 10);
const plusDaysISO = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const toISO = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
const parseISO = (s) => {
  const d = s ? new Date(s) : new Date();
  return Number.isNaN(d.getTime()) ? new Date() : d;
};
const fmtPretty = (s) => {
  if (!s) return 'Select date';
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

export default function CreateTaskScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const isManager = canManageStructure(userDetails?.user);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [taskType, setTaskType] = useState('checklist');
  const [priority, setPriority] = useState('medium');
  const [startDate, setStartDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState(plusDaysISO(7));

  const [assignAll, setAssignAll] = useState(false);
  const [assignable, setAssignable] = useState([]);
  const [picked, setPicked] = useState([]);
  const [userSearch, setUserSearch] = useState('');

  const [steps, setSteps] = useState([{ title: '' }]);
  const [frequency, setFrequency] = useState('monthly');
  const [requiredTimes, setRequiredTimes] = useState('2');

  const [activeDateField, setActiveDateField] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleDateChange = (event, selectedDate) => {
    const field = activeDateField;
    setActiveDateField(null);
    if (!field || event?.type === 'dismissed' || !selectedDate) return;
    if (field === 'start') setStartDate(toISO(selectedDate));
    else setDueDate(toISO(selectedDate));
  };

  useEffect(() => {
    if (!token || !isManager) return;
    getAssignableUsers(token)
      .then((r) => setAssignable(Array.isArray(r?.data) ? r.data : []))
      .catch(() => setAssignable([]));
  }, [token, isManager]);

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setTaskType('checklist');
    setPriority('medium');
    setStartDate(todayISO());
    setDueDate(plusDaysISO(7));
    setAssignAll(false);
    setPicked([]);
    setUserSearch('');
    setSteps([{ title: '' }]);
    setFrequency('monthly');
    setRequiredTimes('2');
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return assignable.filter((u) => !q || String(u.userName || '').toLowerCase().includes(q));
  }, [assignable, userSearch]);

  const togglePick = (id) => setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const setStep = (i, v) => setSteps((cur) => cur.map((s, idx) => (idx === i ? { title: v } : s)));
  const addStep = () => setSteps((cur) => [...cur, { title: '' }]);
  const removeStep = (i) => setSteps((cur) => (cur.length > 1 ? cur.filter((_, idx) => idx !== i) : cur));

  const submit = async () => {
    if (!title.trim()) { Alert.alert('Title required', 'Enter a task title.'); return; }
    if (isManager && !assignAll && !picked.length) { Alert.alert('Assignees required', 'Select at least one team member or assign to all team.'); return; }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      taskType,
      priority,
      startDate,
      dueDate,
      // Reps create self-assigned tasks; the backend assigns them and loops in their manager.
      assignToAllTeam: isManager ? assignAll : false,
      assignedUserIds: isManager ? (assignAll ? [] : picked) : [],
    };

    if (taskType === 'checklist') {
      const cleanSteps = steps.map((s) => s.title.trim()).filter(Boolean);
      if (!cleanSteps.length) { Alert.alert('Steps required', 'Add at least one checklist step.'); return; }
      payload.steps = cleanSteps.map((t, i) => ({ title: t, order: i + 1 }));
    } else {
      const times = parseInt(requiredTimes, 10);
      if (!times || times < 1) { Alert.alert('Invalid', 'Required times per period must be at least 1.'); return; }
      payload.recurrence = { isRecurring: true, frequency, requiredTimesPerPeriod: times, startDate, endDate: dueDate };
    }

    try {
      setSaving(true);
      const result = await createTask(token, payload);
      const id = result?.data?.taskId || result?.data?._id;
      resetForm();
      navigation.navigate('TaskDashboard', { returnRoute: route?.params?.returnRoute || 'MyTasks', taskId: id });
    } catch (error) {
      Alert.alert('Failed to create task', error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }} keyboardVerticalOffset={40}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Pressable onPress={() => navigateBack(navigation, route?.params?.returnRoute || 'MyTasks', undefined, { preferFallback: true })} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="arrow-back" size={24} /></Pressable>
          <Text style={styles.title}>Create Task</Text>
          <View style={styles.headerIcon} />
        </View>

        <Text style={styles.label}>Title</Text>
        <TextInput onChangeText={setTitle} placeholder="Task title" placeholderTextColor={colors.textMuted} style={styles.input} value={title} />

        <Text style={styles.label}>Description</Text>
        <TextInput onChangeText={setDescription} placeholder="What needs to be done?" placeholderTextColor={colors.textMuted} style={[styles.input, styles.textarea]} multiline value={description} />

        <Text style={styles.label}>Task Type</Text>
        <View style={styles.segment}>
          {[{ k: 'checklist', l: 'Checklist' }, { k: 'recurring', l: 'Recurring' }].map((opt) => {
            const active = taskType === opt.k;
            return (
              <Pressable key={opt.k} onPress={() => setTaskType(opt.k)} style={[styles.segmentBtn, active && styles.segmentBtnActive]}>
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{opt.l}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Priority</Text>
        <View style={styles.chipRow}>
          {PRIORITIES.map((p) => {
            const active = priority === p;
            return (
              <Pressable key={p} onPress={() => setPriority(p)} style={[styles.chip, active && styles.chipActive]}>
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{p}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.dateRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Start Date</Text>
            <Pressable onPress={() => setActiveDateField('start')} style={styles.dateInput}>
              <Text style={[styles.dateText, !startDate && styles.datePlaceholder]}>{fmtPretty(startDate)}</Text>
              <Ionicons color={colors.textSecondary} name="calendar-outline" size={18} />
            </Pressable>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Due Date</Text>
            <Pressable onPress={() => setActiveDateField('due')} style={styles.dateInput}>
              <Text style={[styles.dateText, !dueDate && styles.datePlaceholder]}>{fmtPretty(dueDate)}</Text>
              <Ionicons color={colors.textSecondary} name="calendar-outline" size={18} />
            </Pressable>
          </View>
        </View>
        {activeDateField ? (
          <DateTimePicker
            mode="date"
            onChange={handleDateChange}
            value={parseISO(activeDateField === 'start' ? startDate : dueDate)}
          />
        ) : null}

        {isManager ? (
          <>
            <View style={styles.switchRow}>
              <Text style={styles.label}>Assign to entire team</Text>
              <Switch value={assignAll} onValueChange={setAssignAll} trackColor={{ true: colors.primary }} />
            </View>

            {!assignAll ? (
              <>
                <Text style={styles.label}>Select team members (medical reps)</Text>
                <View style={styles.searchBox}>
                  <Ionicons color={colors.textMuted} name="search-outline" size={15} />
                  <TextInput onChangeText={setUserSearch} placeholder="Search team members…" placeholderTextColor={colors.textMuted} style={styles.searchInput} value={userSearch} />
                </View>
                <Text style={styles.pickedCount}>{picked.length} of {assignable.length} selected</Text>
                <View style={styles.userList}>
                  {filteredUsers.map((u) => {
                    const id = String(u.userId);
                    const sel = picked.includes(id);
                    return (
                      <Pressable key={id} onPress={() => togglePick(id)} style={[styles.userOpt, sel && styles.userOptActive]}>
                        <Ionicons color={sel ? colors.primary : colors.textMuted} name={sel ? 'checkbox' : 'square-outline'} size={17} />
                        <Text numberOfLines={1} style={styles.userOptText}>{u.userName}</Text>
                        <Text style={styles.userOptRole}>{u.role}</Text>
                      </Pressable>
                    );
                  })}
                  {!filteredUsers.length ? <Text style={styles.emptyText}>No team members found in your team.</Text> : null}
                </View>
              </>
            ) : null}
          </>
        ) : (
          <View style={styles.selfNote}>
            <Ionicons color={colors.primary} name="person-circle-outline" size={18} />
            <Text style={styles.selfNoteText}>This task will be assigned to you. Your manager is automatically looped in.</Text>
          </View>
        )}

        {taskType === 'checklist' ? (
          <>
            <Text style={styles.label}>Checklist Steps</Text>
            {steps.map((s, i) => (
              <View key={i} style={styles.stepRow}>
                <Text style={styles.stepNum}>{i + 1}</Text>
                <TextInput onChangeText={(v) => setStep(i, v)} placeholder={`Step ${i + 1}`} placeholderTextColor={colors.textMuted} style={[styles.input, { flex: 1 }]} value={s.title} />
                <Pressable onPress={() => removeStep(i)} style={styles.stepDel}><Ionicons color={colors.danger} name="close" size={18} /></Pressable>
              </View>
            ))}
            <Pressable onPress={addStep} style={styles.addStepBtn}><Ionicons color={colors.primary} name="add" size={16} /><Text style={styles.addStepText}>Add Step</Text></Pressable>
          </>
        ) : (
          <>
            <Text style={styles.label}>Frequency</Text>
            <View style={styles.chipRow}>
              {FREQUENCIES.map((f) => {
                const active = frequency === f;
                return (
                  <Pressable key={f} onPress={() => setFrequency(f)} style={[styles.chip, active && styles.chipActive]}>
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{f}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.label}>Required times per {frequency.replace('ly', '')} period</Text>
            <TextInput onChangeText={setRequiredTimes} keyboardType="number-pad" placeholder="2" placeholderTextColor={colors.textMuted} style={styles.input} value={requiredTimes} />
          </>
        )}

        <View style={{ marginTop: 8 }}>
          <AppButton disabled={saving} onPress={submit} title={saving ? 'Creating…' : 'Create Task'} />
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: 8, padding: 16, paddingBottom: 40 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  label: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800', marginTop: 8, marginBottom: 5 },
  input: { backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, color: colors.textPrimary, fontSize: scaleFont(14), minHeight: 44, paddingHorizontal: 12 },
  textarea: { minHeight: 80, paddingTop: 10, textAlignVertical: 'top' },
  segment: { backgroundColor: colors.surfaceSoft, borderColor: colors.border, borderRadius: 10, borderWidth: 1, flexDirection: 'row', padding: 3 },
  segmentBtn: { alignItems: 'center', borderRadius: 8, flex: 1, paddingVertical: 9 },
  segmentBtnActive: { backgroundColor: colors.primary },
  segmentText: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '800' },
  segmentTextActive: { color: colors.white },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { borderColor: colors.border, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: colors.white },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.textPrimary, fontSize: scaleFont(11), fontWeight: '800', textTransform: 'capitalize' },
  chipTextActive: { color: colors.white },
  dateRow: { flexDirection: 'row', gap: 10 },
  dateInput: { alignItems: 'center', backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', justifyContent: 'space-between', minHeight: 44, paddingHorizontal: 12 },
  dateText: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '700' },
  datePlaceholder: { color: colors.textMuted, fontWeight: '400' },
  switchRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  selfNote: { alignItems: 'center', backgroundColor: colors.surfaceSoft, borderColor: colors.border, borderRadius: 10, borderWidth: 1, flexDirection: 'row', gap: 8, marginTop: 10, padding: 12 },
  selfNoteText: { color: colors.textSecondary, flex: 1, fontSize: scaleFont(12), fontWeight: '700' },
  searchBox: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 10, borderWidth: 1, flexDirection: 'row', gap: 8, minHeight: 44, paddingHorizontal: 12 },
  searchInput: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13), paddingVertical: 9 },
  pickedCount: { color: colors.primary, fontSize: scaleFont(11), fontWeight: '900', marginTop: 6 },
  userList: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 10, borderWidth: 1, marginTop: 4 },
  userOpt: { alignItems: 'center', borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingVertical: 11 },
  userOptActive: { backgroundColor: colors.surfaceSoft },
  userOptText: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13), fontWeight: '700' },
  userOptRole: { color: colors.textMuted, fontSize: scaleFont(10), fontWeight: '800', textTransform: 'capitalize' },
  stepRow: { alignItems: 'center', flexDirection: 'row', gap: 8, marginBottom: 6 },
  stepNum: { color: colors.primary, fontSize: scaleFont(13), fontWeight: '900', width: 18 },
  stepDel: { alignItems: 'center', height: 36, justifyContent: 'center', width: 30 },
  addStepBtn: { alignItems: 'center', flexDirection: 'row', gap: 5, justifyContent: 'center', borderColor: colors.primary, borderRadius: 8, borderStyle: 'dashed', borderWidth: 1, paddingVertical: 10, marginTop: 2 },
  addStepText: { color: colors.primary, fontSize: scaleFont(12), fontWeight: '900' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(12), padding: 14, textAlign: 'center' },
});
