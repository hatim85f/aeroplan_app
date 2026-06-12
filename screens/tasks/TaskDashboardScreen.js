import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable,
  RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AudioModule, RecordingPresets, setAudioModeAsync, useAudioPlayer, useAudioRecorder,
} from 'expo-audio';

import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';
import { navigateBack } from '../../navigation/navigationUtils';
import { uploadVoiceNoteToCloudinary } from '../../store/cloudinary/cloudinaryActions';
import {
  addAssignees, addRecurringCompletion, completeStep, deleteMessage, getAssignableUsers, getTaskDashboard,
  listMessages, removeAssignee, sendMessage, uncompleteStep,
} from '../../store/tasks/taskApi';
import {
  fmtDate, fmtDateTime, fmtTime, initials, occStatusStyle, priorityStyle, statusStyle, typeStyle,
} from './taskUtils';

const TABS = [
  { k: 'overview', l: 'Overview', icon: 'grid-outline' },
  { k: 'progress', l: 'Progress', icon: 'checkmark-done-outline' },
  { k: 'chat', l: 'Chat', icon: 'chatbubbles-outline' },
  { k: 'activity', l: 'Activity', icon: 'time-outline' },
];

function Avatar({ name, image, size = 30 }) {
  if (image) return <Image source={{ uri: image }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.36, fontWeight: '900', color: colors.primary }}>{initials(name)}</Text>
    </View>
  );
}

export default function TaskDashboardScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const myId = String(userDetails?.user?._id || userDetails?.user?.id || '');
  const taskId = route?.params?.taskId;

  const [tab, setTab] = useState('overview');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);

  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const audioPlayer = useAudioPlayer(null);
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [uploadingVoice, setUploadingVoice] = useState(false);
  const recordStartRef = useRef(0);

  const [showAdd, setShowAdd] = useState(false);
  const [assignable, setAssignable] = useState([]);
  const [addPicked, setAddPicked] = useState([]);

  const loadDashboard = useCallback(async () => {
    if (!token || !taskId) return;
    try {
      setLoading(true);
      const result = await getTaskDashboard(token, taskId);
      setData(result?.data || null);
    } catch (error) {
      Alert.alert('Failed to load task', error.message);
    } finally {
      setLoading(false);
    }
  }, [taskId, token]);

  const loadMessages = useCallback(async () => {
    if (!token || !taskId) return;
    try {
      const result = await listMessages(token, taskId, { limit: 100 });
      setMessages(Array.isArray(result?.data) ? result.data : []);
    } catch (error) { setMessages([]); }
  }, [taskId, token]);

  useEffect(() => { loadDashboard(); loadMessages(); }, [loadDashboard, loadMessages]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadDashboard(), loadMessages()]);
    setRefreshing(false);
  }, [loadDashboard, loadMessages]);

  const sum = data?.taskSummary;
  const perms = data?.permissions || {};
  const activeUsers = useMemo(() => (data?.assignedUsers || []).filter((u) => u.status === 'active'), [data]);

  const toggleStep = async (step, completed) => {
    if (busy) return;
    try {
      setBusy(true);
      if (completed) await uncompleteStep(token, taskId, String(step.stepId));
      else await completeStep(token, taskId, String(step.stepId));
      await loadDashboard();
    } catch (error) { Alert.alert('Failed', error.message); }
    finally { setBusy(false); }
  };

  const addCompletion = async () => {
    try {
      setBusy(true);
      await addRecurringCompletion(token, taskId, { date: new Date().toISOString().slice(0, 10) });
      await loadDashboard();
    } catch (error) { Alert.alert('Failed', error.message); }
    finally { setBusy(false); }
  };

  const send = async () => {
    if (!draft.trim() || sending) return;
    try {
      setSending(true);
      await sendMessage(token, taskId, { messageType: 'text', text: draft.trim() });
      setDraft('');
      await loadMessages();
    } catch (error) { Alert.alert('Failed to send', error.message); }
    finally { setSending(false); }
  };

  const startRecording = async () => {
    if (recording || uploadingVoice) return;
    try {
      const perm = await AudioModule.requestRecordingPermissionsAsync();
      const allowed = perm?.granted || perm?.status === 'granted';
      if (!allowed) { Alert.alert('Microphone needed', 'Allow microphone access in settings to record voice notes.'); return; }
      try { await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true }); } catch (e) { /* non-fatal */ }
      try { await audioRecorder.prepareToRecordAsync(); } catch (e) { /* some versions auto-prepare */ }
      await audioRecorder.record();
      recordStartRef.current = Date.now();
      setPaused(false);
      setRecording(true);
    } catch (error) {
      Alert.alert('Recording failed', error?.message || 'Could not start recording.');
    }
  };

  const pauseRecording = async () => {
    try {
      if (paused) { audioRecorder.record(); setPaused(false); }
      else { await audioRecorder.pause(); setPaused(true); }
    } catch (error) { /* ignore pause errors */ }
  };

  const stopRecording = async () => {
    if (!recording) return;
    setRecording(false);
    setPaused(false);
    try {
      await audioRecorder.stop();
      const uri = audioRecorder.uri;
      if (!uri) return;
      const duration = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
      setUploadingVoice(true);
      const up = await uploadVoiceNoteToCloudinary(uri);
      await sendMessage(token, taskId, { messageType: 'voice', voiceNoteUrl: up.url, voiceNoteDuration: Math.round(up.duration || duration) });
      await loadMessages();
    } catch (error) {
      Alert.alert('Voice note failed', error.message || 'Could not send voice note.');
    } finally {
      setUploadingVoice(false);
    }
  };

  const playVoice = (url) => {
    if (!url) return;
    try {
      audioPlayer.replace({ uri: url });
      audioPlayer.play();
    } catch (error) {
      Linking.openURL(url).catch(() => {});
    }
  };

  const removeMessage = (m) => {
    Alert.alert('Delete message', 'Delete this message for everyone?', [
      { style: 'cancel', text: 'Cancel' },
      { style: 'destructive', text: 'Delete', onPress: async () => {
        try { await deleteMessage(token, taskId, String(m.messageId)); await loadMessages(); }
        catch (error) { Alert.alert('Failed', error.message || 'Could not delete message.'); }
      } },
    ]);
  };

  const openAdd = async () => {
    setAddPicked([]);
    try {
      const r = await getAssignableUsers(token);
      setAssignable(Array.isArray(r?.data) ? r.data : []);
    } catch (error) { setAssignable([]); }
    setShowAdd(true);
  };
  const confirmAdd = async () => {
    if (!addPicked.length) { setShowAdd(false); return; }
    try { await addAssignees(token, taskId, addPicked); setShowAdd(false); await loadDashboard(); }
    catch (error) { Alert.alert('Failed', error.message); }
  };
  const unassign = (u) => {
    Alert.alert('Remove assignee', `Remove ${u.userName} from this task?`, [
      { style: 'cancel', text: 'Cancel' },
      { style: 'destructive', text: 'Remove', onPress: async () => {
        try { await removeAssignee(token, taskId, String(u.userId)); await loadDashboard(); }
        catch (error) { Alert.alert('Failed', error.message); }
      } },
    ]);
  };

  if (loading) {
    return <SafeAreaView style={[styles.root, styles.center, { marginTop: Math.max(insets.top, 26) }]}><ActivityIndicator color={colors.primary} size="large" /></SafeAreaView>;
  }
  if (!sum) {
    return (
      <SafeAreaView style={[styles.root, styles.center, { marginTop: Math.max(insets.top, 26) }]}>
        <Text style={styles.emptyText}>Task not found.</Text>
        <Pressable onPress={loadDashboard} style={styles.retryBtn}><Text style={styles.retryText}>Retry</Text></Pressable>
      </SafeAreaView>
    );
  }

  const ty = typeStyle(sum.taskType);
  const pr = priorityStyle(sum.priority);
  const st = statusStyle(sum.taskStatus);
  const canEditProgress = !['cancelled', 'archived'].includes(sum.taskStatus);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigateBack(navigation, route?.params?.returnRoute || 'MyTasks', undefined, { preferFallback: true })} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="arrow-back" size={24} /></Pressable>
        <Text numberOfLines={1} style={styles.title}>{sum.title}</Text>
        <View style={styles.headerIcon} />
      </View>

      <View style={styles.tabBar}>
        {TABS.map((t) => {
          const active = tab === t.k;
          return (
            <Pressable key={t.k} onPress={() => setTab(t.k)} style={[styles.tab, active && styles.tabActive]}>
              <Ionicons name={t.icon} size={15} color={active ? colors.primary : colors.textMuted} />
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.l}</Text>
            </Pressable>
          );
        })}
      </View>

      {tab === 'chat' ? (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} keyboardVerticalOffset={Platform.OS === 'ios' ? Math.max(insets.top, 26) + 96 : 0}>
          <ScrollView contentContainerStyle={styles.chatBody} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {messages.length ? messages.map((m) => {
              const mine = String(m.senderId) === myId;
              const isMgr = ['admin', 'manager', 'senior_manager'].includes(String(m.senderRole || '').toLowerCase());
              return (
                <View key={String(m.messageId)} style={[styles.msgRow, mine && { flexDirection: 'row-reverse' }]}>
                  {!mine ? <Avatar name={m.senderName} image={m.senderProfileImage} size={28} /> : null}
                  <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleOther]}>
                    {!mine ? (
                      <View style={styles.bubbleHead}>
                        <Text style={styles.senderName}>{m.senderName}</Text>
                        {isMgr ? <View style={styles.mgrTag}><Text style={styles.mgrTagText}>Manager</Text></View> : null}
                      </View>
                    ) : null}
                    {m.messageType === 'voice' ? (
                      <Pressable style={styles.voicePlayRow} disabled={!m.voiceNoteUrl} onPress={() => playVoice(m.voiceNoteUrl)}>
                        <View style={[styles.voicePlayBtn, { backgroundColor: mine ? colors.white : colors.primary }]}>
                          <Ionicons color={mine ? colors.primary : colors.white} name="play" size={24} />
                        </View>
                        <View>
                          <Text style={[styles.voiceText, mine && { color: colors.white }]}>Voice note</Text>
                          <Text style={[styles.voiceSub, mine && { color: '#dbeafe' }]}>{m.voiceNoteDuration ? `${m.voiceNoteDuration}s · tap to play` : 'Tap to play'}</Text>
                        </View>
                      </Pressable>
                    ) : (
                      <Text style={[styles.msgText, mine && { color: colors.white }]}>{m.text}</Text>
                    )}
                    <View style={styles.msgFooter}>
                      <Text style={[styles.msgTime, mine && { color: '#dbeafe' }]}>{fmtTime(m.createdAt)}</Text>
                      {mine ? (
                        <Pressable hitSlop={8} onPress={() => removeMessage(m)}>
                          <Ionicons color="#dbeafe" name="trash-outline" size={14} />
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                </View>
              );
            }) : <Text style={styles.emptyText}>No comments yet. Start the conversation.</Text>}
          </ScrollView>
          <View style={styles.chatInputRow}>
            {recording ? (
              <>
                <View style={styles.recPill}>
                  <View style={[styles.recDot, paused && { backgroundColor: colors.warning }]} />
                  <Text style={styles.recPillText}>{paused ? 'Paused' : 'Recording…'}</Text>
                </View>
                <Pressable onPress={pauseRecording} style={styles.micBtn}>
                  <Ionicons color={colors.primary} name={paused ? 'play' : 'pause'} size={18} />
                </Pressable>
                <Pressable disabled={uploadingVoice} onPress={stopRecording} style={[styles.sendBtn, styles.stopBtn, uploadingVoice && { opacity: 0.5 }]}>
                  {uploadingVoice ? <ActivityIndicator color={colors.white} size="small" /> : <Ionicons color={colors.white} name="send" size={16} />}
                </Pressable>
              </>
            ) : (
              <>
                <TextInput onChangeText={setDraft} placeholder="Type a message…" placeholderTextColor={colors.textMuted} style={styles.chatInput} value={draft} onSubmitEditing={send} />
                <Pressable disabled={uploadingVoice} onPress={startRecording} style={[styles.micBtn, uploadingVoice && { opacity: 0.5 }]}>
                  {uploadingVoice ? <ActivityIndicator color={colors.primary} size="small" /> : <Ionicons color={colors.primary} name="mic" size={18} />}
                </Pressable>
                <Pressable disabled={!draft.trim() || sending} onPress={send} style={[styles.sendBtn, (!draft.trim() || sending) && { opacity: 0.5 }]}>
                  {sending ? <ActivityIndicator color={colors.white} size="small" /> : <Ionicons color={colors.white} name="send" size={16} />}
                </Pressable>
              </>
            )}
          </View>
          <Text style={styles.voiceHint}>{recording ? (paused ? 'Paused — tap play to resume or send.' : 'Recording… pause or tap send to finish.') : uploadingVoice ? 'Uploading voice note…' : 'Tap the mic to record a voice note, or a note to play it.'}</Text>
        </KeyboardAvoidingView>
      ) : (
        <ScrollView
          contentContainerStyle={styles.container}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          showsVerticalScrollIndicator={false}
        >
          {tab === 'overview' ? (
            <>
              <View style={styles.badgeRow}>
                <View style={[styles.badge, { backgroundColor: ty.bg }]}><Ionicons name={ty.icon} size={11} color={ty.text} /><Text style={[styles.badgeText, { color: ty.text, marginLeft: 3 }]}>{ty.label}</Text></View>
                <View style={[styles.badge, { backgroundColor: pr.bg }]}><Text style={[styles.badgeText, { color: pr.text }]}>{pr.label}</Text></View>
                <View style={[styles.badge, { backgroundColor: st.bg }]}><Text style={[styles.badgeText, { color: st.text }]}>{st.label}</Text></View>
              </View>
              {sum.description ? <Text style={styles.desc}>{sum.description}</Text> : null}

              <View style={styles.progressCard}>
                <View style={styles.progressHead}><Text style={styles.cardTitle}>Overall Progress</Text><Text style={styles.progressPct}>{sum.overallProgressPercentage}%</Text></View>
                <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.min(sum.overallProgressPercentage, 100)}%`, backgroundColor: sum.overallProgressPercentage >= 100 ? colors.success : colors.primary }]} /></View>
              </View>

              <View style={styles.statGrid}>
                <Metric icon="people-outline" label="Assigned" value={sum.assignedUsersCount} />
                <Metric icon="checkmark-circle-outline" label="Completed" value={sum.completedUsersCount} />
                <Metric icon="chatbubbles-outline" label="Comments" value={sum.totalComments} />
                <Metric icon={sum.overdueDays ? 'alert-circle-outline' : 'time-outline'} label={sum.overdueDays ? 'Overdue' : 'Days Left'} value={sum.overdueDays || sum.daysRemaining || 0} danger={!!sum.overdueDays} />
              </View>

              <View style={styles.card}>
                <Text style={styles.metaLine}><Text style={styles.metaKey}>Created by: </Text>{sum.createdByName}</Text>
                <Text style={styles.metaLine}><Text style={styles.metaKey}>Start: </Text>{fmtDate(sum.startDate)}</Text>
                <Text style={styles.metaLine}><Text style={styles.metaKey}>Due: </Text>{fmtDate(sum.dueDate)}</Text>
              </View>

              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>Assigned Users</Text>
                  {perms.canAddAssignees ? <Pressable onPress={openAdd} style={styles.smallBtn}><Ionicons color={colors.primary} name="person-add-outline" size={13} /><Text style={styles.smallBtnText}>Add</Text></Pressable> : null}
                </View>
                {(data.assignedUsers || []).map((u) => (
                  <View key={String(u.userId)} style={[styles.userRow, u.status === 'removed' && { opacity: 0.55 }]}>
                    <Avatar name={u.userName} image={u.profileImage} size={30} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.userName}>{u.userName}</Text>
                      <Text style={styles.userRole}>{u.userRole}{u.status === 'removed' ? ' · removed' : ''}</Text>
                    </View>
                    {perms.canRemoveAssignees && u.status === 'active' && activeUsers.length > 1 ? (
                      <Pressable onPress={() => unassign(u)}><Ionicons color={colors.danger} name="close-circle-outline" size={20} /></Pressable>
                    ) : null}
                  </View>
                ))}
              </View>
            </>
          ) : null}

          {tab === 'progress' ? (
            <>
              {sum.taskType === 'checklist' ? (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Checklist Steps</Text>
                  {(data.stepsProgress || []).map((step) => {
                    const mine = step.users.find((x) => String(x.userId) === myId);
                    return (
                      <View key={String(step.stepId)} style={styles.stepBlock}>
                        <View style={styles.stepHead}><Text style={styles.stepTitle}>{step.title}</Text><Text style={styles.stepCount}>{step.completedUsersCount}/{step.totalAssignedUsersCount}</Text></View>
                        <View style={styles.progressTrackSm}><View style={[styles.progressFillSm, { width: `${Math.min(step.stepCompletionPercentage, 100)}%`, backgroundColor: step.isStepCompleted ? colors.success : colors.primary }]} /></View>
                        <View style={styles.pillRow}>
                          {step.users.map((x) => (
                            <View key={String(x.userId)} style={styles.pill}>
                              <Ionicons color={x.isCompleted ? colors.success : colors.textMuted} name={x.isCompleted ? 'checkmark-circle' : 'ellipse-outline'} size={12} />
                              <Text style={styles.pillText}>{x.userName}</Text>
                            </View>
                          ))}
                        </View>
                        {mine && perms.canCompleteStep && canEditProgress ? (
                          <Pressable disabled={busy} onPress={() => toggleStep(step, mine.isCompleted)} style={[styles.stepBtn, mine.isCompleted && styles.stepBtnDone]}>
                            <Ionicons color={mine.isCompleted ? colors.textSecondary : colors.white} name={mine.isCompleted ? 'refresh-outline' : 'checkmark'} size={14} />
                            <Text style={[styles.stepBtnText, mine.isCompleted && { color: colors.textSecondary }]}>{mine.isCompleted ? 'Uncheck' : 'Complete Step'}</Text>
                          </Pressable>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              ) : (
                <View style={styles.card}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardTitle}>Recurring Progress</Text>
                    <Text style={styles.userRole}>{sum.recurrence?.requiredTimesPerPeriod}× / {sum.recurrence?.frequency}</Text>
                  </View>
                  {(data.recurringProgress || []).map((r) => {
                    const mine = String(r.userId) === myId;
                    const os = occStatusStyle(r.status);
                    return (
                      <View key={String(r.userId)} style={styles.recRow}>
                        <Avatar name={r.userName} image={r.profileImage} size={30} />
                        <View style={{ flex: 1 }}>
                          <View style={styles.recTop}><Text style={styles.userName}>{r.userName}{mine ? ' (You)' : ''}</Text><View style={[styles.badge, { backgroundColor: os.bg }]}><Text style={[styles.badgeText, { color: os.text }]}>{os.label}</Text></View></View>
                          <Text style={styles.userRole}>{r.completedTimes} of {r.requiredTimes} done</Text>
                          <View style={styles.progressTrackSm}><View style={[styles.progressFillSm, { width: `${Math.min(r.percentage, 100)}%`, backgroundColor: r.status === 'completed' ? colors.success : colors.primary }]} /></View>
                        </View>
                        {mine && perms.canCompleteRecurring && canEditProgress ? (
                          <Pressable disabled={busy} onPress={addCompletion} style={styles.addBtn}><Ionicons color={colors.white} name="add" size={14} /></Pressable>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              )}
            </>
          ) : null}

          {tab === 'activity' ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Activity Timeline</Text>
              {(data.timeline || []).length ? data.timeline.map((a, i) => (
                <View key={i} style={styles.timelineRow}>
                  <View style={styles.timelineDot} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.timelineText}>{a.message}</Text>
                    <Text style={styles.userRole}>{a.actorName} · {fmtDateTime(a.createdAt)}</Text>
                  </View>
                </View>
              )) : <Text style={styles.emptyText}>No activity yet.</Text>}
            </View>
          ) : null}
        </ScrollView>
      )}

      <Modal animationType="slide" onRequestClose={() => setShowAdd(false)} transparent visible={showAdd}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}><Text style={styles.modalTitle}>Add Assignees</Text><Pressable onPress={() => setShowAdd(false)}><Ionicons color={colors.textMuted} name="close" size={22} /></Pressable></View>
            <Text style={styles.pickedCount}>{addPicked.length} selected</Text>
            <ScrollView style={{ maxHeight: 320 }} nestedScrollEnabled>
              {assignable.filter((u) => !activeUsers.some((a) => String(a.userId) === String(u.userId))).map((u) => {
                const id = String(u.userId);
                const sel = addPicked.includes(id);
                return (
                  <Pressable key={id} onPress={() => setAddPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))} style={[styles.userOpt, sel && { backgroundColor: colors.surfaceSoft }]}>
                    <Ionicons color={sel ? colors.primary : colors.textMuted} name={sel ? 'checkbox' : 'square-outline'} size={17} />
                    <Text numberOfLines={1} style={styles.userOptText}>{u.userName}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Pressable disabled={!addPicked.length} onPress={confirmAdd} style={[styles.confirmBtn, !addPicked.length && { opacity: 0.5 }]}>
              <Text style={styles.confirmText}>Add ({addPicked.length})</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function Metric({ icon, label, value, danger }) {
  return (
    <View style={styles.metric}>
      <Ionicons color={danger ? colors.danger : colors.primary} name={icon} size={18} />
      <Text style={[styles.metricValue, danger && { color: colors.danger }]}>{value ?? '—'}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 8 },
  headerIcon: { alignItems: 'center', height: 40, justifyContent: 'center', width: 40 },
  title: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(16), fontWeight: '900', textAlign: 'center' },

  tabBar: { flexDirection: 'row', backgroundColor: colors.white, borderBottomColor: colors.border, borderBottomWidth: 1 },
  tab: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: 4, justifyContent: 'center', paddingVertical: 11, borderBottomColor: 'transparent', borderBottomWidth: 2 },
  tabActive: { borderBottomColor: colors.primary },
  tabText: { color: colors.textMuted, fontSize: scaleFont(11), fontWeight: '800' },
  tabTextActive: { color: colors.primary },

  container: { gap: 12, padding: 16, paddingBottom: 36 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: { alignItems: 'center', flexDirection: 'row', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: scaleFont(10), fontWeight: '900' },
  desc: { color: colors.textSecondary, fontSize: scaleFont(13), lineHeight: 19 },

  progressCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 12, borderWidth: 1, gap: 8, padding: 14 },
  progressHead: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  progressPct: { color: colors.primary, fontSize: scaleFont(16), fontWeight: '900' },
  progressTrack: { height: 9, backgroundColor: colors.border, borderRadius: 5, overflow: 'hidden' },
  progressFill: { height: 9, borderRadius: 5 },

  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metric: { flexGrow: 1, flexBasis: '46%', alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 12, borderWidth: 1, gap: 3, paddingVertical: 14 },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  metricLabel: { color: colors.textMuted, fontSize: scaleFont(10), fontWeight: '800' },

  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 12, borderWidth: 1, gap: 10, padding: 14 },
  cardHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  cardTitle: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  metaLine: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '700' },
  metaKey: { color: colors.textMuted, fontWeight: '800' },
  smallBtn: { alignItems: 'center', flexDirection: 'row', gap: 4, borderColor: colors.border, borderRadius: 8, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6 },
  smallBtnText: { color: colors.primary, fontSize: scaleFont(11), fontWeight: '900' },

  userRow: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  userName: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '800' },
  userRole: { color: colors.textMuted, fontSize: scaleFont(11), fontWeight: '700', textTransform: 'capitalize' },

  stepBlock: { borderBottomColor: colors.border, borderBottomWidth: 1, gap: 7, paddingBottom: 12 },
  stepHead: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  stepTitle: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13), fontWeight: '800' },
  stepCount: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '900' },
  progressTrackSm: { height: 6, backgroundColor: colors.border, borderRadius: 3, overflow: 'hidden' },
  progressFillSm: { height: 6, borderRadius: 3 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { alignItems: 'center', flexDirection: 'row', gap: 4, backgroundColor: colors.surfaceSoft, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  pillText: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '700' },
  stepBtn: { alignItems: 'center', alignSelf: 'flex-start', backgroundColor: colors.primary, borderRadius: 8, flexDirection: 'row', gap: 6, paddingHorizontal: 14, paddingVertical: 8 },
  stepBtnDone: { backgroundColor: colors.white, borderColor: colors.border, borderWidth: 1 },
  stepBtnText: { color: colors.white, fontSize: scaleFont(12), fontWeight: '900' },

  recRow: { alignItems: 'center', borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', gap: 10, paddingBottom: 11 },
  recTop: { alignItems: 'center', flexDirection: 'row', gap: 8, justifyContent: 'space-between' },
  addBtn: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: 18, height: 36, justifyContent: 'center', width: 36 },

  timelineRow: { flexDirection: 'row', gap: 10 },
  timelineDot: { backgroundColor: colors.primary, borderRadius: 4, height: 8, marginTop: 5, width: 8 },
  timelineText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '700' },

  chatBody: { gap: 10, padding: 14, paddingBottom: 18 },
  msgRow: { alignItems: 'flex-end', flexDirection: 'row', gap: 8, maxWidth: '100%' },
  bubble: { borderRadius: 12, flexShrink: 1, maxWidth: '94%', minWidth: 90, padding: 11 },
  bubbleMine: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 3 },
  bubbleOther: { backgroundColor: colors.white, borderColor: colors.border, borderWidth: 1, borderBottomLeftRadius: 3 },
  bubbleHead: { alignItems: 'center', flexDirection: 'row', gap: 6, marginBottom: 3 },
  senderName: { color: colors.primary, fontSize: scaleFont(11), fontWeight: '900' },
  mgrTag: { backgroundColor: '#f5f3ff', borderRadius: 5, paddingHorizontal: 5, paddingVertical: 1 },
  mgrTagText: { color: '#7c3aed', fontSize: scaleFont(8.5), fontWeight: '900' },
  msgText: { color: colors.textPrimary, fontSize: scaleFont(13), lineHeight: 18 },
  msgTime: { alignSelf: 'flex-end', color: colors.textMuted, fontSize: scaleFont(9), marginTop: 4 },
  voiceRow: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  voicePlayRow: { alignItems: 'center', flexDirection: 'row', gap: 10, paddingVertical: 2 },
  voicePlayBtn: { alignItems: 'center', borderRadius: 24, height: 48, justifyContent: 'center', width: 48 },
  voiceText: { color: colors.primary, fontSize: scaleFont(13), fontWeight: '800' },
  voiceSub: { color: colors.textMuted, fontSize: scaleFont(10.5), fontWeight: '700', marginTop: 1 },
  msgFooter: { alignItems: 'center', alignSelf: 'flex-end', flexDirection: 'row', gap: 8, marginTop: 4 },
  chatInputRow: { alignItems: 'center', backgroundColor: colors.white, borderTopColor: colors.border, borderTopWidth: 1, flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  chatInput: { backgroundColor: colors.backgroundColor, borderColor: colors.border, borderRadius: 22, borderWidth: 1, color: colors.textPrimary, flex: 1, fontSize: scaleFont(13), paddingHorizontal: 14, paddingVertical: 10 },
  sendBtn: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: 21, height: 42, justifyContent: 'center', width: 42 },
  micBtn: { alignItems: 'center', backgroundColor: colors.surfaceSoft, borderColor: colors.border, borderRadius: 21, borderWidth: 1, height: 42, justifyContent: 'center', width: 42 },
  micBtnActive: { backgroundColor: colors.danger, borderColor: colors.danger },
  stopBtn: { backgroundColor: colors.danger },
  recPill: { alignItems: 'center', backgroundColor: colors.surfaceSoft, borderColor: colors.border, borderRadius: 21, borderWidth: 1, flex: 1, flexDirection: 'row', gap: 8, height: 42, paddingHorizontal: 14 },
  recDot: { backgroundColor: colors.danger, borderRadius: 5, height: 10, width: 10 },
  recPillText: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '800' },
  voiceHint: { color: colors.textMuted, fontSize: scaleFont(10), paddingBottom: 8, textAlign: 'center' },

  modalBackdrop: { backgroundColor: 'rgba(7,18,47,0.42)', flex: 1, justifyContent: 'flex-end' },
  modalCard: { backgroundColor: colors.white, borderTopLeftRadius: 16, borderTopRightRadius: 16, gap: 10, maxHeight: '82%', padding: 18 },
  modalHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  modalTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  pickedCount: { color: colors.primary, fontSize: scaleFont(11), fontWeight: '900' },
  userOpt: { alignItems: 'center', borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', gap: 8, paddingVertical: 11 },
  userOptText: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13), fontWeight: '700' },
  confirmBtn: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: 10, paddingVertical: 13 },
  confirmText: { color: colors.white, fontSize: scaleFont(14), fontWeight: '900' },

  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center', marginTop: 20 },
  retryBtn: { borderColor: colors.border, borderRadius: 8, borderWidth: 1, paddingHorizontal: 18, paddingVertical: 9 },
  retryText: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '800' },
});
