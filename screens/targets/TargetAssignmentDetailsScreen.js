import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { deleteTargetAssignment, getTargetAssignmentById, getTargetMonthlyBreakdown, updateTargetAssignmentStatus } from '../../store/targets/targetApi';
import { listTargetPhasing } from '../../store/targets/targetPhasingApi';
import { asList, basisLabels, formatDate, formatMoney, formatNumber, getAssignment, getChannelName, getCurrency, getId, getLineName, getPhasingList, getProductName, getProductNickname, getStatus, getTargetValueBasis, getTotalUnits, getTotalValue } from './targetUtils';

export default function TargetAssignmentDetailsScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const canManage = canManageStructure(userDetails?.user);
  const assignmentId = route?.params?.assignmentId || getId(route?.params?.assignment);
  const initialYear = route?.params?.assignment?.year || new Date().getFullYear();
  const [assignment, setAssignment] = useState(route?.params?.assignment || {});
  const [phasings, setPhasings] = useState([]);
  const [phasingId, setPhasingId] = useState('');
  const [breakdown, setBreakdown] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadDetails = useCallback(async () => {
    if (!token || !assignmentId) return;
    try {
      setLoading(true);
      const [assignmentResult, phasingResult] = await Promise.all([
        getTargetAssignmentById(token, assignmentId),
        listTargetPhasing(token, { year: initialYear }).catch(() => null),
      ]);
      const nextAssignment = getAssignment(assignmentResult);
      const nextPhasings = getPhasingList(phasingResult);
      setAssignment(nextAssignment);
      setPhasings(nextPhasings);
      setPhasingId((current) => current || getId(nextPhasings.find((item) => item.isDefault) || nextPhasings[0]));
    } catch (error) {
      Alert.alert('Target details failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [assignmentId, initialYear, token]);

  useEffect(() => { loadDetails(); }, [loadDetails]);

  const loadBreakdown = useCallback(async () => {
    if (!token || !assignmentId) return;
    try {
      const result = await getTargetMonthlyBreakdown(token, assignmentId, phasingId);
      setBreakdown(result?.data || result || null);
    } catch (error) {
      Alert.alert('Monthly breakdown failed', error.message);
    }
  }, [assignmentId, phasingId, token]);

  useEffect(() => { loadBreakdown(); }, [loadBreakdown]);

  const toggleStatus = async () => {
    const active = getStatus(assignment) === 'active';
    try {
      await updateTargetAssignmentStatus(token, assignmentId, { status: active ? 'inactive' : 'active' });
      await loadDetails();
    } catch (error) {
      Alert.alert('Status update failed', error.message);
    }
  };

  const deleteAssignment = () => {
    Alert.alert('Delete Target Assignment', 'Delete this target assignment?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteTargetAssignment(token, assignmentId);
            Alert.alert('Target deleted');
            navigation.navigate('TargetAssignments');
          } catch (error) {
            Alert.alert('Delete failed', error.message);
          }
        },
      },
    ]);
  };

  const rows = asList(breakdown?.months || breakdown, ['months']);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={loadDetails} />} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="chevron-back" size={27} /></Pressable>
          <Text style={styles.title}>Target Details</Text>
          <View style={styles.headerIcon} />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{getProductName(assignment)}</Text>
          <Info label="Product" value={`${getProductName(assignment)} (${getProductNickname(assignment)})`} />
          <Info label="Sales Channel" value={getChannelName(assignment)} />
          <Info label="Line" value={getLineName(assignment)} />
          <Info label="Year" value={assignment.year} />
          <Info label="Period" value={`${formatDate(assignment.startDate)} - ${formatDate(assignment.endDate)}`} />
          <Info label="Total Target Units" value={formatNumber(getTotalUnits(assignment))} />
          <Info label="Total Target Value" value={formatMoney(getTotalValue(assignment), getCurrency(assignment))} />
          <Info label="Target Value Basis" value={basisLabels[getTargetValueBasis(assignment)] || getTargetValueBasis(assignment)} />
          <Info label="Currency" value={getCurrency(assignment)} />
          <Info label="Status" value={getStatus(assignment)} />
          <Info label="Notes" value={assignment.notes || '-'} />
          <Info label="Created / Updated" value={`${formatDate(assignment.createdAt)} / ${formatDate(assignment.updatedAt)}`} />
        </View>

        {canManage ? (
          <View style={styles.actions}>
            <AppButton onPress={() => navigation.navigate('TargetAssignmentForm', { assignment })} title="Edit" variant="outline" style={styles.actionButton} />
            <AppButton onPress={() => navigation.navigate('TargetAssignmentForm', { duplicateFrom: assignment })} title="Duplicate" variant="outline" style={styles.actionButton} />
            <AppButton onPress={toggleStatus} title={getStatus(assignment) === 'active' ? 'Deactivate' : 'Activate'} style={styles.actionButton} />
            <AppButton onPress={deleteAssignment} title="Delete" variant="outline" style={styles.actionButton} />
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Monthly Breakdown</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choiceRow}>
            {phasings.map((item) => (
              <Pressable key={getId(item)} onPress={() => setPhasingId(getId(item))} style={[styles.choice, phasingId === getId(item) && styles.choiceActive]}>
                <Text style={[styles.choiceText, phasingId === getId(item) && styles.choiceTextActive]}>{item.name || item.year}</Text>
              </Pressable>
            ))}
          </ScrollView>
          {rows.map((row) => (
            <View key={row.month} style={styles.monthRow}>
              <Text style={styles.monthName}>{row.monthName || row.month}</Text>
              <Text style={styles.monthText}>{formatNumber(row.percentage)}%</Text>
              <Text style={styles.monthText}>{formatNumber(row.targetUnits)} units</Text>
              <Text style={styles.monthText}>{formatMoney(row.targetValue, breakdown?.currency || getCurrency(assignment))}</Text>
            </View>
          ))}
          {!rows.length ? <Text style={styles.emptyText}>No monthly breakdown loaded.</Text> : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Info({ label, value }) {
  return <View style={styles.infoRow}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value || '-'}</Text></View>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 10, padding: 14 },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  infoRow: { gap: 4 },
  infoLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  infoValue: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '800' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionButton: { flexBasis: '48%', flexGrow: 1 },
  choiceRow: { gap: 8 },
  choice: { borderColor: colors.border, borderRadius: 18, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7 },
  choiceActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  choiceText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800' },
  choiceTextActive: { color: colors.white },
  monthRow: { alignItems: 'center', borderTopColor: colors.border, borderTopWidth: 1, flexDirection: 'row', gap: 8, paddingTop: 10 },
  monthName: { color: colors.textPrimary, flex: 0.8, fontSize: scaleFont(12), fontWeight: '900' },
  monthText: { color: colors.textSecondary, flex: 1, fontSize: scaleFont(11), fontWeight: '800' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13) },
});
