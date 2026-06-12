import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { navigateBack } from '../../navigation/navigationUtils';
import { getFocOverrideByAccount } from '../../store/focOverrides/focOverrideActions';
import {
  formatFocDate,
  getFocAccountId,
  getFocAccountMeta,
  getFocAccountName,
  getFocEndDate,
  getFocOverrideFromResult,
  getFocPercentage,
  getFocProductName,
  getFocRows,
  getFocStartDate,
  getFocNotes,
  isFocOverrideActive,
} from './focOverrideUtils';

export default function FocOverrideDetailsScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const canManage = canManageStructure(userDetails?.user);
  const initialDocument = route?.params?.override || {};
  const accountId = route?.params?.accountId || getFocAccountId(initialDocument);
  const returnRoute = route?.params?.returnRoute || 'FocOverrides';
  const [document, setDocument] = useState(initialDocument);
  const [loading, setLoading] = useState(false);

  const loadDocument = useCallback(async () => {
    if (!token || !accountId) return;

    try {
      setLoading(true);
      const result = await getFocOverrideByAccount(token, accountId);
      setDocument(getFocOverrideFromResult(result));
    } catch (error) {
      Alert.alert('FOC override failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [accountId, token]);

  useEffect(() => {
    loadDocument();
  }, [loadDocument]);

  const active = isFocOverrideActive(document);
  const rows = getFocRows(document);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadDocument} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable onPress={() => navigateBack(navigation, returnRoute)} style={styles.headerIcon}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={28} />
          </Pressable>
          <Text style={styles.title}>FOC Override Details</Text>
          <View style={styles.headerIcon} />
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.heroIcon}>
            <MaterialCommunityIcons color={colors.primary} name="hospital-building" size={30} />
          </View>
          <View style={styles.heroCopy}>
            <View style={styles.titleRow}>
              <Text numberOfLines={2} style={styles.accountName}>{getFocAccountName(document)}</Text>
              <Text style={active ? styles.activePill : styles.expiredPill}>{active ? 'Active' : 'Expired'}</Text>
            </View>
            <Text style={styles.accountMeta}>{getFocAccountMeta(document) || 'Account-specific FOC'}</Text>
            <Text style={styles.accountMeta}>
              {formatFocDate(getFocStartDate(document))} - {formatFocDate(getFocEndDate(document))}
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Products</Text>
          {rows.map((row, index) => (
            <View key={row._id || index} style={styles.productRow}>
              <Text numberOfLines={1} style={styles.productName}>{getFocProductName(row)}</Text>
              <Text style={styles.percentage}>{getFocPercentage(row)}%</Text>
              {getFocNotes(row) ? <Text style={styles.notesText}>{getFocNotes(row)}</Text> : null}
            </View>
          ))}
          {!rows.length ? <Text style={styles.bodyText}>No product overrides found.</Text> : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Audit Trail</Text>
          <DetailRow label="Created At" value={formatFocDate(document.createdAt)} />
          <DetailRow label="Updated At" value={formatFocDate(document.updatedAt)} />
        </View>

        {canManage ? (
          <View style={styles.actionRow}>
            <Pressable
              onPress={() => navigation.navigate('FocOverrideForm', { override: document })}
              style={styles.outlineAction}
            >
              <Ionicons color={colors.primary} name="create-outline" size={18} />
              <Text style={styles.outlineActionText}>Edit</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function DetailRow({ label, value }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value || '-'}</Text>
    </View>
  );
}

const pillBase = {
  borderRadius: 7,
  fontSize: scaleFont(11),
  fontWeight: '900',
  overflow: 'hidden',
  paddingHorizontal: globalWidth('2.2%'),
  paddingVertical: globalWidth('1.3%'),
};

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  headerIcon: { alignItems: 'center', height: globalWidth('10.8%'), justifyContent: 'center', width: globalWidth('10.8%') },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  summaryCard: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('3%'), padding: globalWidth('4%') },
  heroIcon: { alignItems: 'center', backgroundColor: colors.primaryLight, borderRadius: 24, height: globalWidth('13%'), justifyContent: 'center', width: globalWidth('13%') },
  heroCopy: { flex: 1, gap: 5 },
  titleRow: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  accountName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(18), fontWeight: '900' },
  accountMeta: { color: colors.textSecondary, fontSize: scaleFont(12) },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: globalWidth('3%'), padding: globalWidth('3.6%') },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(15), fontWeight: '900' },
  productRow: { borderBottomColor: colors.border, borderBottomWidth: 1, gap: 4, paddingBottom: globalWidth('2.5%') },
  productName: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  percentage: { color: colors.primary, fontSize: scaleFont(13), fontWeight: '900' },
  notesText: { color: colors.textSecondary, fontSize: scaleFont(12), lineHeight: 18 },
  bodyText: { color: colors.textSecondary, fontSize: scaleFont(13), lineHeight: 19 },
  detailRow: { flexDirection: 'row', gap: globalWidth('3%'), justifyContent: 'space-between' },
  detailLabel: { color: colors.textSecondary, flex: 1, fontSize: scaleFont(12), fontWeight: '800' },
  detailValue: { color: colors.textPrimary, flex: 1.2, fontSize: scaleFont(12), fontWeight: '900', textAlign: 'right' },
  actionRow: { flexDirection: 'row', gap: globalWidth('3%') },
  outlineAction: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.primary, borderRadius: 8, borderWidth: 1.4, flex: 1, flexDirection: 'row', gap: 8, justifyContent: 'center', minHeight: globalWidth('11.5%') },
  outlineActionText: { color: colors.primary, fontSize: scaleFont(13), fontWeight: '900' },
  activePill: { ...pillBase, backgroundColor: '#dff8ec', color: '#087a45' },
  expiredPill: { ...pillBase, backgroundColor: '#fee2e2', color: colors.danger },
});
