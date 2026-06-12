import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { getMedicalRepProductAssignments } from '../../store/medicalRepProductAssignments/medicalRepProductAssignmentActions';
import { formatDate } from '../teams/teamUtils';

export default function MyProductsScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const user = userDetails?.user || {};
  const medicalRepId = user._id || user.id || user.userId || '';
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [year, setYear] = useState(String(new Date().getFullYear()));

  const loadAssignments = useCallback(async () => {
    if (!token || !medicalRepId) return;

    try {
      setLoading(true);
      const result = await getMedicalRepProductAssignments(token, medicalRepId, { year });
      setAssignments(asAssignmentList(result));
    } catch (error) {
      Alert.alert('My products failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [medicalRepId, token, year]);

  useEffect(() => { loadAssignments(); }, [loadAssignments]);

  const sortedAssignments = useMemo(() => sortAssignmentsByProductName(assignments), [assignments]);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAssignments} />} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.openDrawer()} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="menu" size={26} /></Pressable>
          <Text style={styles.title}>My Products</Text>
          <View style={styles.headerIcon} />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Product Accountability</Text>
          <View style={styles.yearRow}>
            {[String(new Date().getFullYear() - 1), String(new Date().getFullYear()), String(new Date().getFullYear() + 1)].map((item) => (
              <Pressable key={item} onPress={() => setYear(item)} style={[styles.yearChip, year === item && styles.yearChipActive]}>
                <Text style={[styles.yearText, year === item && styles.yearTextActive]}>{item}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {sortedAssignments.map((assignment) => <ProductCard assignment={assignment} key={getAssignmentId(assignment)} />)}
        {!loading && !sortedAssignments.length ? <Text style={styles.emptyText}>No assigned products found.</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function ProductCard({ assignment }) {
  const active = isAssignmentActive(assignment);
  return (
    <View style={styles.productCard}>
      <View style={styles.cardTop}>
        <View style={styles.productIcon}>
          <MaterialCommunityIcons color={colors.primary} name="package-variant-closed" size={19} />
        </View>
        <View style={styles.cardCopy}>
          <Text style={styles.productName}>{getAssignmentProductName(assignment)}</Text>
          <Text style={styles.productMeta}>{getAssignmentProductNickname(assignment)}</Text>
        </View>
        <Text style={active ? styles.activePill : styles.inactivePill}>{active ? 'Active' : 'Inactive'}</Text>
      </View>
      <View style={styles.infoGrid}>
        <Info label="Accountability" value={`${getAssignmentPercentage(assignment)}%`} />
        <Info label="Start Date" value={formatDate(getAssignmentStartDate(assignment))} />
        <Info label="End Date" value={formatDate(getAssignmentEndDate(assignment))} />
      </View>
      {assignment.notes ? <Info label="Notes" value={assignment.notes} /> : null}
    </View>
  );
}

function Info({ label, value }) {
  return <View style={styles.info}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value || '-'}</Text></View>;
}

function asAssignmentList(result) {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.assignments)) return result.assignments;
  if (Array.isArray(result?.data?.assignments)) return result.data.assignments;
  if (Array.isArray(result?.medicalRepProductAssignments)) return result.medicalRepProductAssignments;
  return [];
}

function sortAssignmentsByProductName(items = []) {
  return [...items].sort((left, right) =>
    getAssignmentProductName(left).localeCompare(getAssignmentProductName(right), undefined, { sensitivity: 'base' }),
  );
}

function getAssignmentId(assignment = {}) {
  return assignment._id || assignment.id || assignment.assignmentId || `${getAssignmentProductName(assignment)}-${getAssignmentStartDate(assignment)}`;
}

function getAssignmentProductName(assignment = {}) {
  const product = assignment.productId && typeof assignment.productId === 'object' ? assignment.productId : assignment.product;
  return assignment.productName || product?.productName || product?.name || assignment.productSnapshot?.productName || 'Product';
}

function getAssignmentProductNickname(assignment = {}) {
  const product = assignment.productId && typeof assignment.productId === 'object' ? assignment.productId : assignment.product;
  return assignment.productNickname || product?.productNickname || product?.nickname || assignment.productSnapshot?.productNickname || '-';
}

function getAssignmentPercentage(assignment = {}) {
  const percentage = Number(assignment.accountabilityPercentage ?? assignment.percentage ?? 100);
  return Number.isFinite(percentage) ? percentage : 100;
}

function getAssignmentStartDate(assignment = {}) {
  return String(assignment.startDate || assignment.effectiveFrom || '').slice(0, 10);
}

function getAssignmentEndDate(assignment = {}) {
  return String(assignment.endDate || assignment.effectiveTo || '').slice(0, 10);
}

function isAssignmentActive(assignment = {}) {
  const status = String(assignment.status || '').toLowerCase();
  if (status === 'inactive' || assignment.isActive === false) return false;
  return true;
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 12, padding: 14 },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  yearRow: { flexDirection: 'row', gap: 8 },
  yearChip: { alignItems: 'center', borderColor: colors.border, borderRadius: 8, borderWidth: 1, flex: 1, minHeight: 38, justifyContent: 'center' },
  yearChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  yearText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '900' },
  yearTextActive: { color: colors.white },
  productCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 12, padding: 14 },
  cardTop: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  productIcon: { alignItems: 'center', backgroundColor: colors.primaryLight, borderRadius: 18, height: 36, justifyContent: 'center', width: 36 },
  cardCopy: { flex: 1, gap: 2 },
  productName: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  productMeta: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  activePill: { backgroundColor: '#dff8ec', borderRadius: 6, color: '#087a45', fontSize: scaleFont(11), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 5 },
  inactivePill: { backgroundColor: '#fee2e2', borderRadius: 6, color: colors.danger, fontSize: scaleFont(11), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 5 },
  infoGrid: { flexDirection: 'row', gap: 8 },
  info: { flex: 1, gap: 4 },
  infoLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  infoValue: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center' },
});
