import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';
import { getTaskReport } from '../../store/tasks/taskApi';
import { fmtDate, priorityStyle, statusStyle, typeStyle } from './taskUtils';

function Stat({ label, value, color }) {
  return (
    <View style={styles.statCard}>
      <Text style={[styles.statValue, { color }]}>{value ?? '—'}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function TaskReportsScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const result = await getTaskReport(token, {});
      setReport(result?.data || null);
    } catch (error) {
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const summary = report?.summary || {};
  const rows = report?.tasks || [];

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable onPress={() => navigation.openDrawer()} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="menu" size={26} /></Pressable>
          <Text style={styles.title}>Task Reports</Text>
          <Pressable onPress={load} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="refresh" size={22} /></Pressable>
        </View>

        {loading && !report ? (
          <View style={styles.center}><ActivityIndicator color={colors.primary} size="large" /></View>
        ) : (
          <>
            <View style={styles.statRow}>
              <Stat label="Total" value={summary.totalTasks} color={colors.primary} />
              <Stat label="Active" value={summary.activeTasks} color="#0e7490" />
              <Stat label="Done" value={summary.completedTasks} color="#15803d" />
            </View>
            <View style={styles.statRow}>
              <Stat label="Overdue" value={summary.overdueTasks} color="#dc2626" />
              <Stat label="Avg Progress" value={summary.averageProgress != null ? `${summary.averageProgress}%` : '—'} color="#7c3aed" />
            </View>

            <Text style={styles.sectionTitle}>All Tasks</Text>
            {rows.map((t) => {
              const ty = typeStyle(t.taskType);
              const pr = priorityStyle(t.priority);
              const st = statusStyle(t.taskStatus);
              const pct = t.overallProgressPercentage || 0;
              return (
                <Pressable key={String(t.taskId)} style={styles.row} onPress={() => navigation.navigate('TaskDashboard', { returnRoute: 'TaskReports', taskId: t.taskId })}>
                  <View style={styles.rowTop}>
                    <Text numberOfLines={1} style={styles.rowTitle}>{t.title}</Text>
                    <View style={[styles.badge, { backgroundColor: st.bg }]}><Text style={[styles.badgeText, { color: st.text }]}>{st.label}</Text></View>
                  </View>
                  <View style={styles.badgeRow}>
                    <View style={[styles.badge, { backgroundColor: ty.bg }]}><Text style={[styles.badgeText, { color: ty.text }]}>{ty.label}</Text></View>
                    <View style={[styles.badge, { backgroundColor: pr.bg }]}><Text style={[styles.badgeText, { color: pr.text }]}>{pr.label}</Text></View>
                    <Text style={styles.metaText}>{t.assignedUsersCount} assignee{t.assignedUsersCount === 1 ? '' : 's'}</Text>
                  </View>
                  <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.min(pct, 100)}%`, backgroundColor: pct >= 100 ? colors.success : colors.primary }]} /></View>
                  <View style={styles.rowFoot}>
                    <Text style={styles.metaText}>{pct}% complete</Text>
                    <Text style={styles.metaText}>Due {fmtDate(t.dueDate)}</Text>
                  </View>
                </Pressable>
              );
            })}
            {!loading && !rows.length ? <Text style={styles.empty}>No tasks to report yet.</Text> : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: 12, padding: 16, paddingBottom: 36 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  center: { padding: 50, alignItems: 'center' },
  statRow: { flexDirection: 'row', gap: 8 },
  statCard: { flex: 1, backgroundColor: colors.white, borderColor: colors.border, borderRadius: 10, borderWidth: 1, paddingVertical: 12, alignItems: 'center' },
  statValue: { fontSize: scaleFont(17), fontWeight: '900' },
  statLabel: { color: colors.textMuted, fontSize: scaleFont(10), fontWeight: '800', marginTop: 2 },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900', marginTop: 6 },
  row: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 12, borderWidth: 1, gap: 8, padding: 14 },
  rowTop: { alignItems: 'center', flexDirection: 'row', gap: 8, justifyContent: 'space-between' },
  rowTitle: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(14), fontWeight: '900' },
  badgeRow: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: scaleFont(10), fontWeight: '900' },
  metaText: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  progressTrack: { height: 7, backgroundColor: colors.border, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 7, borderRadius: 4 },
  rowFoot: { flexDirection: 'row', justifyContent: 'space-between' },
  empty: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center', marginTop: 20 },
});
