import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { getStockAccountDetails } from '../../store/stockAccounts/stockApi';

const formatNumber = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
const formatSigned = (value) => {
  const n = Number(value) || 0;
  return `${n > 0 ? '+' : ''}${formatNumber(n)}`;
};
const formatDate = (value) => (value ? String(value).slice(0, 10) : '—');

const movementColor = (qty) => {
  const n = Number(qty) || 0;
  if (n < 0) return colors.danger;
  if (n > 0) return colors.success;
  return colors.textMuted;
};

export default function StockAccountDetailsScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const stockAccountId = route?.params?.stockAccountId;
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadDetails = useCallback(async () => {
    if (!token || !stockAccountId) return;
    try {
      setLoading(true);
      const result = await getStockAccountDetails(token, stockAccountId);
      setDetails(result?.data || null);
    } catch (error) {
      Alert.alert('Stock account failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [stockAccountId, token]);

  useFocusEffect(useCallback(() => { loadDetails(); }, [loadDetails]));

  const stockAccount = details?.stockAccount;
  const summary = details?.summary;
  const latest = details?.latest || [];
  const linkedAccounts = stockAccount?.linkedAccounts || [];

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={loadDetails} />} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.headerIcon}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
          </Pressable>
          <View style={styles.headerCopy}>
            <Text numberOfLines={1} style={styles.title}>{stockAccount?.accountName || 'Stock Account'}</Text>
            <Text numberOfLines={1} style={styles.subtitle}>
              {linkedAccounts.length
                ? `${linkedAccounts.length} linked: ${linkedAccounts.map((entry) => entry.accountName).join(', ')}`
                : 'No linked accounts yet'}
            </Text>
          </View>
          <View style={styles.headerIcon} />
        </View>

        <View style={styles.card}>
          <View style={styles.metricGrid}>
            <Metric label="Items" value={formatNumber(summary?.itemsCount)} />
            <Metric label="Last Updated" value={formatDate(summary?.lastUpdatedAt)} />
            <Metric label="Negative Movement" value={formatNumber(summary?.negativeMovementCount)} />
            <Metric label="Added from Sales" value={formatSigned(summary?.addedFromSalesTotal)} />
          </View>
          {summary?.lastUpdatedBy ? <Text style={styles.metaText}>Last updated by {summary.lastUpdatedBy}</Text> : null}
        </View>

        <AppButton
          onPress={() => navigation.navigate('UpdateStock', { stockAccountId, stockAccountName: stockAccount?.accountName })}
          title="Update Stock"
        />

        <Text style={styles.sectionTitle}>Latest Stock</Text>
        {latest.map((item) => (
          <View key={String(item.productId)} style={styles.productCard}>
            <View style={styles.productTop}>
              <Text numberOfLines={1} style={styles.productName}>{item.productNickname || item.productName}</Text>
              <Text style={[styles.movementText, { color: movementColor(item.movementQty) }]}>
                {formatSigned(item.movementQty)}
              </Text>
            </View>
            <View style={styles.metricGrid}>
              <Metric label="Current Stock" value={formatNumber(item.currentStock)} />
              <Metric label="Added from Sales" value={formatSigned(item.addedFromSales)} />
              <Metric label="Adjustment" value={item.adjustmentQuantity ? formatSigned(item.adjustmentQuantity) : '—'} />
              <Metric label="Expected" value={formatNumber(item.expectedStock)} />
            </View>
            {item.adjustmentNote ? <Text style={styles.adjNote}>Adjustment: {item.adjustmentNote}</Text> : null}
            {item.notes ? <Text style={styles.metaText}>{item.notes}</Text> : null}
            <Text style={styles.metaSub}>
              Last updated: {item.lastUpdatedBy || '—'} | {formatDate(item.lastUpdatedAt)}
            </Text>
          </View>
        ))}
        {!loading && !latest.length ? (
          <Text style={styles.emptyText}>No stock added yet. Tap “Update Stock” to enter the first counts.</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Metric({ label, value }) {
  return <View style={styles.metric}><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  headerCopy: { alignItems: 'center', flex: 1, gap: 2 },
  title: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  subtitle: { color: colors.textSecondary, fontSize: scaleFont(10), fontWeight: '800' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 10, padding: 14 },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { backgroundColor: colors.surfaceSoft, borderRadius: 8, flexBasis: '48%', flexGrow: 1, gap: 4, padding: 10 },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  metaText: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  metaSub: { color: colors.textMuted, fontSize: scaleFont(10), fontWeight: '700' },
  productCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 9, padding: 14 },
  productTop: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'space-between' },
  productName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(14), fontWeight: '900' },
  movementText: { fontSize: scaleFont(15), fontWeight: '900' },
  adjNote: { color: colors.warning, fontSize: scaleFont(11), fontWeight: '800' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center' },
});
