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
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { navigateBack } from '../../navigation/navigationUtils';
import { getCurrentUser } from '../../store/auth/authActions';
import {
  deleteOrder,
  getOrderById,
  markOrderEmailSent,
  updateOrderStatus,
} from '../../store/orders/orderActions';
import {
  buildOrderEmail,
  copyEmailToClipboard,
  formatDate,
  formatNumber,
  getItems,
  getOrderAccountName,
  getOrderChannelName,
  getOrderFromResult,
  getOrderId,
  getOrderRepName,
  getSalesTeamSnapshot,
  getTotal,
  money,
  openApprovalEmail,
} from './orderUtils';

export default function OrderDetailsScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const user = userDetails?.user || {};
  const canManage = canManageStructure(user);
  const initialOrder = route?.params?.order || {};
  const orderId = route?.params?.orderId || getOrderId(initialOrder);
  const [order, setOrder] = useState(initialOrder);
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [emailFallback, setEmailFallback] = useState(null);

  const loadOrder = useCallback(async () => {
    if (!token || !orderId) return;

    try {
      setLoading(true);
      const result = await getOrderById(token, orderId);
      setOrder(getOrderFromResult(result));
    } catch (error) {
      Alert.alert('Order failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [orderId, token]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleOpenEmail = async () => {
    const latestUser = await getCurrentUser(token).catch(() => user);
    const email = buildOrderEmail({
      order,
      user: latestUser || user,
      ccSalesTeam: order.ccSalesTeam !== false,
      fallbackSalesTeam: getSalesTeamSnapshot(order),
    });
    const opened = await openApprovalEmail(email);

    if (opened.opened) {
      await markOrderEmailSent(token, orderId).catch(() => {});
      Alert.alert('Email draft opened', 'Review it in your email app and press Send manually.');
      return;
    }

    setEmailFallback(email);
    Alert.alert(
      'Email not opened',
      'Email app could not be opened. Use the fallback copy action.',
    );
  };

  const handleMatched = async () => {
    try {
      setUpdating(true);
      await updateOrderStatus(token, orderId, { status: 'matched_in_sales' });
      setOrder((current) => ({ ...current, status: 'matched_in_sales' }));
      Alert.alert('Order updated', 'Order marked as matched in sales.');
    } catch (error) {
      Alert.alert('Status update failed', error.message);
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = () => {
    Alert.alert('Delete Order', `Delete ${order.orderNumber || 'this order'}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            setUpdating(true);
            await deleteOrder(token, orderId);
            Alert.alert('Order deleted');
            navigation.navigate('Orders');
          } catch (error) {
            Alert.alert('Delete failed', error.message);
          } finally {
            setUpdating(false);
          }
        },
      },
    ]);
  };

  const status = order.status || 'created';
  const items = getItems(order);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadOrder} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable onPress={() => navigateBack(navigation, 'Orders')} style={styles.iconButton}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
          </Pressable>
          <Text style={styles.title}>Order Details</Text>
          <View style={styles.iconButton} />
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.cardTop}>
            <Text style={styles.orderNumber}>{order.orderNumber || 'Order'}</Text>
            <Text style={status === 'matched_in_sales' ? styles.matchedPill : styles.createdPill}>
              {status === 'matched_in_sales' ? 'matched_in_sales' : 'created'}
            </Text>
          </View>
          <Text style={styles.accountName}>{getOrderAccountName(order)}</Text>
          <Info label="Medical Rep" value={getOrderRepName(order)} />
          <Info label="Order Date" value={formatDate(order.orderDate)} />
          <Info label="Channel" value={getOrderChannelName(order)} />
          <Info label="CC Sales Team" value={order.ccSalesTeam === false ? 'No' : 'Yes'} />
          <Info label="Notes" value={order.notes || '-'} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Order Summary</Text>
          {items.map((item, index) => (
            <View key={item._id || item.productId || index} style={styles.itemCard}>
              <Text style={styles.itemName}>{item.productName || item.product?.productName || item.productSnapshot?.productName || 'Product'}</Text>
              <Text style={styles.itemNick}>{item.productNickname || item.product?.productNickname || item.productSnapshot?.productNickname || '-'}</Text>
              <View style={styles.qtyRow}>
                <Metric label="QTY" value={formatNumber(item.quantity ?? 0)} />
                <Metric label="FOC QTY" value={formatNumber(item.focQuantity ?? 0)} />
              </View>
              <Info label="Total CIF VAL" value={money(item.totalCifUsd)} />
              <Info label="Total WS price Value" value={money(item.totalWholesaleAed)} />
            </View>
          ))}
          <View style={styles.totalPanel}>
            <View style={styles.qtyRow}>
              <Metric label="QTY" value={formatNumber(getTotal(order, 'totalQuantity'))} />
              <Metric label="FOC QTY" value={formatNumber(getTotal(order, 'totalFocQuantity'))} />
            </View>
            <Info label="Total CIF VAL" value={money(getTotal(order, 'totalCifUsd'))} />
            <Info label="Total WS price Value" value={money(getTotal(order, 'totalWholesaleAed'))} />
          </View>
        </View>

        {emailFallback ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Email fallback</Text>
            <Info label="Manager email" value={emailFallback.to || 'Missing'} />
            <Info label="CC" value={emailFallback.cc.join(', ') || '-'} />
            <AppButton onPress={() => copyEmailToClipboard(emailFallback)} title="Copy Email Draft" variant="outline" style={styles.actionButton} />
          </View>
        ) : null}

        <View style={styles.actions}>
          <AppButton onPress={handleOpenEmail} title="Open Approval Email Again" style={styles.actionButton} />
          {canManage && status !== 'matched_in_sales' ? (
            <AppButton disabled={updating} onPress={handleMatched} title="Mark Matched" variant="outline" style={styles.actionButton} />
          ) : null}
          {canManage ? (
            <Pressable disabled={updating} onPress={handleDelete} style={styles.deleteButton}>
              <Ionicons color={colors.danger} name="trash-outline" size={18} />
              <Text style={styles.deleteText}>Delete Order</Text>
            </Pressable>
          ) : null}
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
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text numberOfLines={1} style={styles.metricValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  iconButton: { alignItems: 'center', height: globalWidth('10.8%'), justifyContent: 'center', width: globalWidth('10.8%') },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  summaryCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 8, padding: globalWidth('4%') },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: globalWidth('2.4%'), padding: globalWidth('4%') },
  cardTop: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  orderNumber: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(15), fontWeight: '900' },
  accountName: { color: colors.textPrimary, fontSize: scaleFont(20), fontWeight: '900' },
  cardTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  infoRow: { alignItems: 'flex-start', flexDirection: 'row', justifyContent: 'space-between', gap: globalWidth('3%') },
  infoLabel: { color: colors.textSecondary, flex: 1, fontSize: scaleFont(12), fontWeight: '800' },
  infoValue: { color: colors.textPrimary, flex: 1.3, fontSize: scaleFont(12), fontWeight: '900', textAlign: 'right' },
  itemCard: { backgroundColor: colors.surfaceSoft, borderRadius: 8, gap: 8, padding: globalWidth('3%') },
  itemName: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  itemNick: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  qtyRow: { flexDirection: 'row', gap: globalWidth('2%') },
  metric: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flex: 1, padding: globalWidth('2%') },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(10), fontWeight: '900' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(11), fontWeight: '900', marginTop: 4 },
  totalPanel: { backgroundColor: colors.primaryLight, borderRadius: 8, gap: globalWidth('2.4%'), padding: globalWidth('3%') },
  createdPill: { backgroundColor: colors.primaryLight, borderRadius: 7, color: colors.primary, fontSize: scaleFont(11), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 4 },
  matchedPill: { backgroundColor: '#dff8ec', borderRadius: 7, color: '#087a45', fontSize: scaleFont(11), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 4 },
  actions: { gap: globalWidth('2.4%') },
  actionButton: { borderRadius: 8 },
  deleteButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.danger, borderRadius: 8, borderWidth: 1.3, flexDirection: 'row', gap: 8, justifyContent: 'center', minHeight: globalWidth('11.5%') },
  deleteText: { color: colors.danger, fontSize: scaleFont(13), fontWeight: '900' },
});
