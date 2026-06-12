import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { listMyTasks, listTeamTasks } from '../../store/tasks/taskApi';
import { dueLabel, priorityStyle, statusStyle, typeStyle } from './taskUtils';

const STATUS_FILTERS = ['all', 'active', 'completed', 'cancelled'];
const TYPE_FILTERS = ['all', 'checklist', 'recurring'];

export default function TasksScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const isManager = canManageStructure(userDetails?.user);
  const isTeam = route?.name === 'TeamTasks';

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const fn = isTeam ? listTeamTasks : listMyTasks;
      const result = await fn(token, {});
      setTasks(Array.isArray(result?.data) ? result.data : []);
    } catch (error) {
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, [isTeam, token]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', load);
    return unsub;
  }, [navigation, load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter !== 'all' && t.taskStatus !== statusFilter) return false;
      if (typeFilter !== 'all' && t.taskType !== typeFilter) return false;
      if (q && !String(t.title || '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tasks, search, statusFilter, typeFilter]);

  const summary = useMemo(() => {
    const total = tasks.length;
    const active = tasks.filter((t) => t.taskStatus === 'active').length;
    const completed = tasks.filter((t) => t.taskStatus === 'completed').length;
    const overdue = tasks.filter((t) => (t.overdueDays || 0) > 0 && t.taskStatus === 'active').length;
    return { total, active, completed, overdue };
  }, [tasks]);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable onPress={() => navigation.openDrawer()} style={styles.headerIcon}>
            <Ionicons color={colors.textPrimary} name="menu" size={26} />
          </Pressable>
          <Text style={styles.title}>{isTeam ? 'Team Tasks' : 'My Tasks'}</Text>
          {!isTeam ? (
            <Pressable onPress={() => navigation.navigate('CreateTask', { returnRoute: route?.name || 'MyTasks' })} style={styles.headerIcon}>
              <Ionicons color={colors.primary} name="add-circle" size={26} />
            </Pressable>
          ) : (isManager ? (
            <Pressable onPress={() => navigation.navigate('CreateTask', { returnRoute: route?.name || 'MyTasks' })} style={styles.headerIcon}>
              <Ionicons color={colors.primary} name="add-circle" size={26} />
            </Pressable>
          ) : <View style={styles.headerIcon} />)}
        </View>

        <View style={styles.statRow}>
          <Stat label="Total" value={summary.total} color={colors.primary} />
          <Stat label="Active" value={summary.active} color="#0e7490" />
          <Stat label="Done" value={summary.completed} color="#15803d" />
          <Stat label="Overdue" value={summary.overdue} color="#dc2626" />
        </View>

        <View style={styles.searchBox}>
          <Ionicons color={colors.textMuted} name="search-outline" size={16} />
          <TextInput
            onChangeText={setSearch}
            placeholder="Search tasks…"
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            value={search}
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
          {STATUS_FILTERS.map((s) => (
            <Pressable key={s} onPress={() => setStatusFilter(s)} style={[styles.filterChip, statusFilter === s && styles.filterChipActive]}>
              <Text style={[styles.filterChipText, statusFilter === s && styles.filterChipTextActive]}>{s}</Text>
            </Pressable>
          ))}
          <View style={styles.chipDivider} />
          {TYPE_FILTERS.map((t) => (
            <Pressable key={t} onPress={() => setTypeFilter(t)} style={[styles.filterChip, typeFilter === t && styles.filterChipActive]}>
              <Text style={[styles.filterChipText, typeFilter === t && styles.filterChipTextActive]}>{t}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {filtered.map((t) => {
          const ty = typeStyle(t.taskType);
          const pr = priorityStyle(t.priority);
          const st = statusStyle(t.taskStatus);
          const pct = t.overallProgressPercentage || 0;
          return (
            <Pressable key={String(t.taskId || t._id)} style={styles.card} onPress={() => navigation.navigate('TaskDashboard', { returnRoute: route?.name || 'MyTasks', taskId: t.taskId || t._id })}>
              <View style={styles.cardTop}>
                <Text numberOfLines={2} style={styles.cardTitle}>{t.title}</Text>
                <View style={[styles.badge, { backgroundColor: st.bg }]}><Text style={[styles.badgeText, { color: st.text }]}>{st.label}</Text></View>
              </View>
              {t.description ? <Text numberOfLines={2} style={styles.cardDesc}>{t.description}</Text> : null}
              <View style={styles.badgeRow}>
                <View style={[styles.badge, { backgroundColor: ty.bg }]}>
                  <Ionicons name={ty.icon} size={11} color={ty.text} />
                  <Text style={[styles.badgeText, { color: ty.text, marginLeft: 3 }]}>{ty.label}</Text>
                </View>
                <View style={[styles.badge, { backgroundColor: pr.bg }]}><Text style={[styles.badgeText, { color: pr.text }]}>{pr.label}</Text></View>
              </View>
              <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.min(pct, 100)}%`, backgroundColor: pct >= 100 ? colors.success : colors.primary }]} /></View>
              <View style={styles.metaRow}>
                <Text style={styles.metaText}><Ionicons name="people-outline" size={11} color={colors.textMuted} /> {t.assignedUsersCount || 0}</Text>
                <Text style={styles.metaText}><Ionicons name="chatbubble-outline" size={11} color={colors.textMuted} /> {t.totalComments || 0}</Text>
                <Text style={styles.metaText}>{pct}%</Text>
                <Text style={[styles.metaText, (t.overdueDays || 0) > 0 && { color: colors.danger }]}>{dueLabel(t.daysRemaining, t.overdueDays)}</Text>
              </View>
              <View style={styles.openRow}><Text style={styles.openText}>Open Task</Text><Ionicons name="arrow-forward" size={14} color={colors.primary} /></View>
            </Pressable>
          );
        })}
        {!loading && !filtered.length ? (
          <Text style={styles.emptyText}>{isTeam ? 'No team tasks yet.' : 'No tasks assigned to you yet.'}</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value, color }) {
  return (
    <View style={styles.statCard}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: 12, padding: 16, paddingBottom: 36 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },

  statRow: { flexDirection: 'row', gap: 8 },
  statCard: { flex: 1, backgroundColor: colors.white, borderColor: colors.border, borderRadius: 10, borderWidth: 1, paddingVertical: 12, alignItems: 'center' },
  statValue: { fontSize: scaleFont(18), fontWeight: '900' },
  statLabel: { color: colors.textMuted, fontSize: scaleFont(10), fontWeight: '800', marginTop: 2 },

  searchBox: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 10, borderWidth: 1, flexDirection: 'row', gap: 8, minHeight: 46, paddingHorizontal: 12 },
  searchInput: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13), paddingVertical: 10 },
  chipScroll: { alignItems: 'center', gap: 8, paddingVertical: 2 },
  chipDivider: { width: 1, height: 22, backgroundColor: colors.border, marginHorizontal: 2 },
  filterChip: { borderColor: colors.border, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.white },
  filterChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterChipText: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800', textTransform: 'capitalize' },
  filterChipTextActive: { color: colors.white },

  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 12, borderWidth: 1, gap: 8, padding: 14 },
  cardTop: { alignItems: 'flex-start', flexDirection: 'row', gap: 10, justifyContent: 'space-between' },
  cardTitle: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(15), fontWeight: '900' },
  cardDesc: { color: colors.textSecondary, fontSize: scaleFont(12), lineHeight: 17 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: { alignItems: 'center', flexDirection: 'row', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: scaleFont(10), fontWeight: '900' },
  progressTrack: { height: 7, backgroundColor: colors.border, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 7, borderRadius: 4 },
  metaRow: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  metaText: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  openRow: { alignItems: 'center', flexDirection: 'row', gap: 5, justifyContent: 'flex-end', borderTopColor: colors.border, borderTopWidth: 1, paddingTop: 8 },
  openText: { color: colors.primary, fontSize: scaleFont(12), fontWeight: '900' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center', marginTop: 20 },
});
