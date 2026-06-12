import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { navigateBack } from '../../navigation/navigationUtils';
import { getSalesRecordById } from '../../store/sales/salesApi';
import { compact, formatDate, formatDateTime, formatNumber, getAccountName, getChannelName, getCifUsd, getFocQuantity, getId, getInvoiceNumber, getMatchStatus, getProductName, getProductNickname, getQuantity, getRecord, getRetailAed, getShipToAccountName, getStatus, getTotalWithFoc, getUploadedValue, getWholesaleAed, money, monthLabel, stringifyRaw } from './salesUtils';

export default function SalesRecordDetailsScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const initialRecord = route?.params?.record || {};
  const recordId = route?.params?.recordId || getId(initialRecord);
  const [record, setRecord] = useState(initialRecord);
  const [loading, setLoading] = useState(false);
  const [rawOpen, setRawOpen] = useState(false);

  const loadRecord = useCallback(async () => {
    if (!token || !recordId) return;
    try {
      setLoading(true);
      const result = await getSalesRecordById(token, recordId);
      setRecord(getRecord(result));
    } catch (error) {
      Alert.alert('Sales record failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [recordId, token]);

  useEffect(() => {
    loadRecord();
  }, [loadRecord]);

  const matchStatus = getMatchStatus(record);
  const matched = String(matchStatus).toLowerCase().includes('matched') && !String(matchStatus).toLowerCase().includes('un');
  const matchedOrder = record.matchedOrder || record.order || record.orderMatch;
  const targetMatches = record.matchedTargetAssignments || record.targetAssignments || record.targetMatches || [];

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={loadRecord} />} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigateBack(navigation, 'SalesRecords')} style={styles.iconButton}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
          </Pressable>
          <Text numberOfLines={1} style={styles.title}>Sales Record Detail</Text>
          <View style={styles.iconButton} />
        </View>

        <View style={styles.statusRow}>
          <Text style={matched ? styles.matchedPill : styles.unmatchedPill}>{matched ? 'Matched' : matchStatus}</Text>
          <Text style={styles.reviewPill}>{getStatus(record)}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Invoice & Date</Text>
          <Info label="Invoice" value={getInvoiceNumber(record)} />
          <Info label="Sales Date" value={formatDate(record.salesDate || record.invoiceDate || record.date)} />
          <Info label="Month / Year" value={monthLabel(record.month, record.year)} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Account</Text>
          <Info label="Account" value={getAccountName(record)} />
          <Info label="Ship-to Account" value={getShipToAccountName(record)} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Product</Text>
          <Info label="Product" value={getProductName(record)} />
          <Info label="Nickname" value={getProductNickname(record) || '-'} />
          <Info label="Sales Channel" value={getChannelName(record)} />
          <Info label="Detection Method" value={compact(record.channelDetectionMethod, record.detectionMethod, record.channelMatchMethod, '-')} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Quantities</Text>
          <View style={styles.metricGrid}>
            <Metric label="Quantity" value={`${formatNumber(getQuantity(record))} Units`} />
            <Metric label="FOC Quantity" value={`${formatNumber(getFocQuantity(record))} Units`} />
            <Metric label="Qty + FOC" value={`${formatNumber(getTotalWithFoc(record))} Units`} />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Values</Text>
          <Info label="Uploaded Sales Value" value={money(getUploadedValue(record), record.uploadedCurrency || record.currency || 'USD')} />
          <Info label="Uploaded Currency" value={record.uploadedCurrency || record.currency || 'USD'} />
          <Info label="Calculated CIF (USD)" value={money(getCifUsd(record))} />
          <Info label="Calculated Wholesale (AED)" value={money(getWholesaleAed(record), 'AED')} />
          <Info label="Calculated Retail (AED)" value={money(getRetailAed(record), 'AED')} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Order Match</Text>
          <Info label="Match Status" value={matchStatus} />
          <Info label="Matched Order" value={compact(matchedOrder?.orderNumber, matchedOrder?.invoiceNumber, matchedOrder?._id, record.matchedOrderId, '-')} />
          <Info label="Confidence" value={compact(record.matchConfidence, record.confidence, record.matchScore, '-') === '-' ? '-' : `${compact(record.matchConfidence, record.confidence, record.matchScore)}%`} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Target Assignments</Text>
          {Array.isArray(targetMatches) && targetMatches.length ? targetMatches.map((item, index) => (
            <Info key={getId(item) || index} label={compact(item.name, item.targetName, `Target ${index + 1}`)} value={compact(item.status, item.matchStatus, item.year, '-')} />
          )) : <Text style={styles.emptyText}>No matched target assignments.</Text>}
        </View>

        <Pressable onPress={() => setRawOpen((current) => !current)} style={styles.card}>
          <View style={styles.rawHeader}>
            <Text style={styles.cardTitle}>Raw Row</Text>
            <Ionicons color={colors.textMuted} name={rawOpen ? 'chevron-up' : 'chevron-down'} size={18} />
          </View>
          {rawOpen ? <Text style={styles.rawText}>{stringifyRaw(record.rawRow || record.sourceRow || record.raw || {})}</Text> : null}
        </Pressable>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Audit</Text>
          <Info label="Created At" value={formatDateTime(record.createdAt)} />
          <Info label="Updated At" value={formatDateTime(record.updatedAt)} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Info({ label, value }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function Metric({ label, value }) {
  return <View style={styles.metric}><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  iconButton: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(18), fontWeight: '900', textAlign: 'center' },
  statusRow: { flexDirection: 'row', gap: 8 },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 9, padding: globalWidth('4%') },
  cardTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  infoRow: { alignItems: 'flex-start', flexDirection: 'row', gap: globalWidth('3%'), justifyContent: 'space-between' },
  infoLabel: { color: colors.textSecondary, flex: 1, fontSize: scaleFont(12), fontWeight: '800' },
  infoValue: { color: colors.textPrimary, flex: 1.35, fontSize: scaleFont(12), fontWeight: '900', textAlign: 'right', textTransform: 'capitalize' },
  metricGrid: { flexDirection: 'row', gap: globalWidth('2%') },
  metric: { backgroundColor: colors.surfaceSoft, borderRadius: 8, flex: 1, padding: globalWidth('2.5%') },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(10), fontWeight: '900' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '900', marginTop: 4 },
  matchedPill: { backgroundColor: '#dff8ec', borderRadius: 7, color: '#087a45', fontSize: scaleFont(12), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 6 },
  unmatchedPill: { backgroundColor: '#fff1df', borderRadius: 7, color: '#c45d00', fontSize: scaleFont(12), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 6, textTransform: 'capitalize' },
  reviewPill: { backgroundColor: colors.primaryLight, borderRadius: 7, color: colors.primary, fontSize: scaleFont(12), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 6, textTransform: 'capitalize' },
  rawHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  rawText: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '700' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(12) },
});
