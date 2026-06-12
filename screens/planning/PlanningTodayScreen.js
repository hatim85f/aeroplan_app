import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { getManagerDashboard, getTeamWeek } from '../../store/planning/planningApi';
import { addDays, isoDate, weekStartOf } from './planningUtils';

export default function PlanningTodayScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const manager = canManageStructure(userDetails?.user);
  const [date, setDate] = useState(() => isoDate(new Date()));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const [weekRep, setWeekRep] = useState(null);
  const [week, setWeek] = useState(null);
  const [weekLoading, setWeekLoading] = useState(false);

  const load = useCallback(async () => {
    if (!token || !manager) return;
    try {
      setLoading(true);
      const result = await getManagerDashboard(token, { date });
      setData(result?.data || null);
    } catch { setData(null); } finally { setLoading(false); }
  }, [date, manager, token]);

  useEffect(() => { load(); }, [load]);

  const openWeek = async (rep) => {
    setWeekRep(rep);
    try {
      setWeekLoading(true);
      const result = await getTeamWeek(token, { userId: String(rep.userId), weekStartDate: isoDate(weekStartOf(new Date(date))) });
      setWeek(result?.data || null);
    } catch { setWeek(null); } finally { setWeekLoading(false); }
  };

  if (!manager) {
    return (
      <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
        <View style={styles.centered}><Text style={styles.emptyText}>Only managers can view the team plan.</Text></View>
      </SafeAreaView>
    );
  }

  const cards = data?.summaryCards || {};
  const reps = data?.reps || [];

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.openDrawer()} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="menu" size={26} /></Pressable>
          <Text style={styles.title}>Today Team Plan</Text>
          <View style={styles.headerIcon} />
        </View>

        <View style={styles.dateNav}>
          <Pressable onPress={() => setDate(isoDate(addDays(new Date(date), -1)))} style={styles.navBtn}><Ionicons color={colors.textPrimary} name="chevron-back" size={18} /></Pressable>
          <Text style={styles.dateLabel}>{date}</Text>
          <Pressable onPress={() => setDate(isoDate(addDays(new Date(date), 1)))} style={styles.navBtn}><Ionicons color={colors.textPrimary} name="chevron-forward" size={18} /></Pressable>
          <Pressable onPress={() => setDate(isoDate(new Date()))} style={styles.todayBtn}><Text style={styles.todayBtnText}>Today</Text></Pressable>
        </View>

        <View style={styles.card}>
          <View style={styles.metricGrid}>
            <Metric label="Total Reps" value={cards.totalReps ?? '—'} />
            <Metric label="With Visits" value={cards.repsWithVisits ?? '—'} />
            <Metric label="Without Visits" value={cards.repsWithoutVisits ?? '—'} />
            <Metric label="Total Visits" value={cards.totalVisits ?? '—'} />
          </View>
        </View>

        {reps.map((rep) => (
          <Pressable key={String(rep.userId)} onPress={() => openWeek(rep)} style={styles.repCard}>
            <View style={styles.repTop}>
              <Text numberOfLines={1} style={styles.repName}>{rep.userName}</Text>
              <View style={[styles.countPill, rep.visitsCount ? styles.countPillActive : null]}>
                <Text style={[styles.countPillText, rep.visitsCount ? { color: colors.white } : null]}>{rep.visitsCount}</Text>
              </View>
            </View>
            {rep.visits.length ? rep.visits.map((visit) => (
              <Text key={String(visit.visitId)} numberOfLines={1} style={styles.visitText}>• {visit.accountName}</Text>
            )) : <Text style={styles.repEmpty}>No visits planned</Text>}
            <Text style={styles.weekLink}>View weekly plan ›</Text>
          </Pressable>
        ))}
        {!loading && !reps.length ? <Text style={styles.emptyText}>No reps in your team yet.</Text> : null}
      </ScrollView>

      <Modal animationType="slide" onRequestClose={() => { setWeekRep(null); setWeek(null); }} transparent visible={Boolean(weekRep)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{weekRep?.userName} · weekly</Text>
              <Pressable onPress={() => { setWeekRep(null); setWeek(null); }}><Ionicons color={colors.textMuted} name="close" size={22} /></Pressable>
            </View>
            {weekLoading ? (
              <View style={styles.centered}><ActivityIndicator color={colors.primary} /></View>
            ) : (
              <ScrollView style={{ maxHeight: '85%' }} showsVerticalScrollIndicator={false}>
                {(week?.days || []).map((day) => (
                  <View key={day.date} style={styles.weekDay}>
                    <Text style={styles.weekDayName}>{day.dayName} · {day.date.slice(5)}</Text>
                    {day.visits.length ? day.visits.map((visit) => (
                      <Text key={String(visit.visitId)} numberOfLines={1} style={styles.weekVisit}>• {visit.accountName}</Text>
                    )) : <Text style={styles.repEmpty}>No visits planned</Text>}
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function Metric({ label, value }) {
  return <View style={styles.metric}><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  dateNav: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'center' },
  navBtn: { alignItems: 'center', borderColor: colors.border, borderRadius: 8, borderWidth: 1, height: 36, justifyContent: 'center', width: 36, backgroundColor: colors.white },
  dateLabel: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900', minWidth: 96, textAlign: 'center' },
  todayBtn: { borderColor: colors.border, borderRadius: 8, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 7, backgroundColor: colors.white },
  todayBtnText: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '900' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, padding: 14 },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { backgroundColor: colors.surfaceSoft, borderRadius: 8, flexBasis: '48%', flexGrow: 1, gap: 4, padding: 10 },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  repCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 5, padding: 14 },
  repTop: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  repName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(14), fontWeight: '900' },
  countPill: { alignItems: 'center', backgroundColor: colors.surfaceSoft, borderRadius: 10, minWidth: 24, paddingHorizontal: 8, paddingVertical: 2 },
  countPillActive: { backgroundColor: colors.primary },
  countPillText: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '900' },
  visitText: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '700' },
  repEmpty: { color: colors.textMuted, fontSize: scaleFont(12), fontWeight: '700' },
  weekLink: { color: colors.primary, fontSize: scaleFont(12), fontWeight: '800', marginTop: 3 },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center' },
  centered: { alignItems: 'center', justifyContent: 'center', padding: 40 },
  modalBackdrop: { backgroundColor: 'rgba(7,18,47,0.42)', flex: 1, justifyContent: 'flex-end' },
  modalCard: { backgroundColor: colors.white, borderTopLeftRadius: 16, borderTopRightRadius: 16, gap: 12, maxHeight: '85%', padding: 18 },
  modalHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  modalTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  weekDay: { borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 4, marginBottom: 8, padding: 10 },
  weekDayName: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '900' },
  weekVisit: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '700' },
});
