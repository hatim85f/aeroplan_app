import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';
import { getNotifications, markNotificationOpened } from '../../store/notifications/notificationActions';

// Drawer routes we are allowed to navigate to from a notification.
const KNOWN_ROUTES = new Set([
  'Dashboard', 'Account', 'Teams', 'Lines', 'Accounts', 'Products', 'FocOverrides',
  'FocLookup', 'SalesChannels', 'SalesTeam', 'Orders', 'SalesOverview', 'SalesRecords',
  'ManualSalesEntry', 'SalesUpload', 'SalesBatches', 'TargetDashboard', 'TargetAssignments',
  'TargetPhasing', 'MyTargetDashboard', 'MyProducts', 'Forecast', 'ForecastTeam',
  'ForecastMatching', 'Achievement', 'StockAccounts', 'PlanningCalendar', 'PlanningAccounts',
  'PlanningToday', 'PlanningReport', 'MyTasks', 'TeamTasks', 'TaskReports', 'TaskDashboard',
  'TeamInvitations', 'OrderDetails', 'Notifications',
]);

const timeAgo = (value) => {
  if (!value) return '';
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return '';
  const diff = Date.now() - then;
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'now';
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d`;
  return new Date(value).toLocaleDateString();
};

export default function NotificationsScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const result = await getNotifications(token);
      const arr = Array.isArray(result?.data) ? result.data : [];
      const sorted = [...arr].sort((a, b) => {
        const ta = new Date(a?.createdAt || a?.timeStamp || 0).getTime();
        const tb = new Date(b?.createdAt || b?.timeStamp || 0).getTime();
        return tb - ta;
      });
      setItems(sorted);
    } catch (error) {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const onPressRow = useCallback(async (item) => {
    if (!item?.isOpened && token && item?._id) {
      try {
        await markNotificationOpened(token, item._id);
        setItems((prev) =>
          prev.map((n) => (n._id === item._id ? { ...n, isOpened: true } : n)),
        );
      } catch (error) {
        // ignore — still allow navigation
      }
    }
    if (item?.routeName && KNOWN_ROUTES.has(item.routeName)) {
      navigation.navigate(item.routeName, item.payload || {});
    }
  }, [navigation, token]);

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
          <Text style={styles.title}>Notifications</Text>
          <Pressable onPress={load} style={styles.headerIcon}>
            <Ionicons color={colors.textPrimary} name="refresh" size={22} />
          </Pressable>
        </View>

        {loading && !items.length ? (
          <View style={styles.center}><ActivityIndicator color={colors.primary} size="large" /></View>
        ) : (
          <>
            {items.map((item) => {
              const unread = !item?.isOpened;
              return (
                <Pressable
                  key={String(item?._id)}
                  onPress={() => onPressRow(item)}
                  style={[styles.row, unread && styles.rowUnread]}
                >
                  <View style={[styles.iconWrap, unread && styles.iconWrapUnread]}>
                    <Ionicons
                      color={unread ? colors.primary : colors.textSecondary}
                      name="notifications"
                      size={20}
                    />
                  </View>
                  <View style={styles.rowMiddle}>
                    <Text numberOfLines={1} style={styles.rowTitle}>{item?.title || 'Notification'}</Text>
                    {item?.subtitle ? (
                      <Text numberOfLines={2} style={styles.rowSubtitle}>{item.subtitle}</Text>
                    ) : null}
                  </View>
                  <View style={styles.rowRight}>
                    <Text style={styles.rowTime}>{timeAgo(item?.createdAt || item?.timeStamp)}</Text>
                    {unread ? <View style={styles.dot} /> : null}
                  </View>
                </Pressable>
              );
            })}
            {!loading && !items.length ? <Text style={styles.empty}>No notifications yet.</Text> : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: 10, padding: 16, paddingBottom: 36 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  center: { padding: 50, alignItems: 'center' },
  row: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    padding: 14,
  },
  rowUnread: { backgroundColor: colors.surfaceSoft, borderColor: colors.primaryLight },
  iconWrap: {
    alignItems: 'center',
    backgroundColor: colors.backgroundColor,
    borderRadius: 20,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  iconWrapUnread: { backgroundColor: colors.primaryLight },
  rowMiddle: { flex: 1, gap: 3 },
  rowTitle: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  rowSubtitle: { color: colors.textSecondary, fontSize: scaleFont(12) },
  rowRight: { alignItems: 'flex-end', gap: 8 },
  rowTime: { color: colors.textMuted, fontSize: scaleFont(11), fontWeight: '800' },
  dot: { backgroundColor: colors.primary, borderRadius: 5, height: 10, width: 10 },
  empty: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center', marginTop: 30 },
});
