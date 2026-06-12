import { useCallback, useEffect, useState } from "react";
import {
  Image,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors } from "../../constants/colors";
import { scaleFont } from '../../constants/globalWidth';
import { getDisplayName, getProfileInitials, getProfilePicture } from "../../constants/profile";
import { canManageStructure } from "../../constants/roles";
import { getSalesOverview } from "../../store/sales/salesApi";
import { getMyForecast, getTeamForecasts } from "../../store/forecasts/forecastApi";
import { getMyAchievement, getTeamAchievement } from "../../store/achievements/achievementApi";
import { getManagerDashboard, getMyCalendar } from "../../store/planning/planningApi";
import { getNotifications } from "../../store/notifications/notificationActions";

const fmtMoney = (n) => "$" + Math.round(Number(n) || 0).toLocaleString("en-US");

const statusLabel = (status) => {
  const s = String(status || "").toLowerCase();
  if (s === "submitted") return "Submitted";
  if (s === "draft") return "Draft";
  return status || "Planned";
};

export default function HomeScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const user = userDetails?.user || {};
  const token = userDetails?.token;
  const displayName = getDisplayName(user, "User");
  const firstName = displayName.split(" ")[0] || "User";
  const profilePicture = getProfilePicture(user);
  const isManager = canManageStructure(user);

  const [loading, setLoading] = useState(true);
  const [salesValue, setSalesValue] = useState(null);
  const [forecastValue, setForecastValue] = useState(null);
  const [achievementPct, setAchievementPct] = useState(null);
  const [planVisits, setPlanVisits] = useState([]);
  const [visitsToday, setVisitsToday] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);

  const load = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const todayISO = `${year}-${String(month).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    const [salesRes, forecastRes, achievementRes, planRes, notifRes] =
      await Promise.allSettled([
        getSalesOverview(token, { year, month }),
        isManager
          ? getTeamForecasts(token, { year, month })
          : getMyForecast(token, { year, month }),
        isManager
          ? getTeamAchievement(token, { year, month })
          : getMyAchievement(token, { year, month }),
        isManager
          ? getManagerDashboard(token, { date: todayISO })
          : getMyCalendar(token, { startDate: todayISO, endDate: todayISO }),
        getNotifications(token),
      ]);

    // Sales — prefer the role-attributed achievement value (rep = own assigned share,
    // manager = their team); fall back to the raw sales-overview total.
    const achSales = achievementRes.status === "fulfilled"
      ? achievementRes.value?.data?.summaryCards?.monthlySalesValue
      : undefined;
    if (achSales != null) {
      setSalesValue(Number(achSales) || 0);
    } else if (salesRes.status === "fulfilled") {
      setSalesValue(Number(salesRes.value?.data?.totalCalculatedCifUsd) || 0);
    } else {
      setSalesValue(0);
    }

    // Forecast
    if (forecastRes.status === "fulfilled") {
      const d = forecastRes.value?.data || {};
      const fv =
        d.totalForecastValue ??
        d.totalMonthlyTargetValue ??
        d.summaryCards?.forecastValue ??
        0;
      setForecastValue(Number(fv) || 0);
    } else {
      setForecastValue(0);
    }

    // Achievement
    if (achievementRes.status === "fulfilled") {
      const sc = achievementRes.value?.data?.summaryCards || {};
      setAchievementPct(Math.round(Number(sc.monthlyAchievementPercentage) || 0));
    } else {
      setAchievementPct(0);
    }

    // Plan / visits
    if (planRes.status === "fulfilled") {
      const d = planRes.value?.data || {};
      if (isManager) {
        const reps = Array.isArray(d.reps) ? d.reps : [];
        const flattened = [];
        reps.forEach((rep) => {
          if ((rep?.visitsCount || 0) > 0 && Array.isArray(rep?.visits)) {
            rep.visits.forEach((v) => {
              flattened.push({
                key: String(v?.visitId || `${rep?.userId}-${flattened.length}`),
                accountName: v?.accountName || "Account",
                person: rep?.userName || "",
                status: v?.planStatus,
              });
            });
          }
        });
        setPlanVisits(flattened);
        setVisitsToday(Number(d.summaryCards?.totalVisits) || flattened.length);
      } else {
        const visits = Array.isArray(d.visits) ? d.visits : [];
        setPlanVisits(
          visits.map((v, i) => ({
            key: String(v?.visitId || i),
            accountName: v?.accountName || "Account",
            person: "",
            status: v?.planStatus,
          })),
        );
        setVisitsToday(visits.length);
      }
    } else {
      setPlanVisits([]);
      setVisitsToday(0);
    }

    // Notifications unread count
    if (notifRes.status === "fulfilled") {
      const arr = Array.isArray(notifRes.value?.data) ? notifRes.value.data : [];
      setUnreadCount(arr.filter((n) => !n?.isOpened).length);
    } else {
      setUnreadCount(0);
    }

    setLoading(false);
  }, [token, isManager]);

  useEffect(() => {
    load();
  }, [load]);

  const metrics = [
    {
      color: colors.primary,
      icon: "currency-usd",
      label: "MTD Sales",
      value: loading && salesValue == null ? "—" : fmtMoney(salesValue),
      sub: "This Month",
    },
    {
      color: colors.success,
      icon: "chart-line",
      label: "Forecast",
      value: loading && forecastValue == null ? "—" : fmtMoney(forecastValue),
      sub: "This Month",
    },
    {
      color: colors.secondary,
      icon: "speedometer",
      label: "MTD Achievement",
      value: loading && achievementPct == null ? "—" : `${achievementPct || 0}%`,
      sub: "vs Target",
    },
  ];

  const actions = [
    {
      color: colors.primary,
      icon: "cart-plus",
      label: "Add Order",
      route: "CreateOrder",
    },
    {
      color: colors.success,
      icon: "chart-bar",
      label: "Modify Forecast",
      route: isManager ? "ForecastTeam" : "Forecast",
    },
    {
      color: colors.secondary,
      icon: "calendar-month",
      label: "New Daily Plan",
      route: "PlanningCalendar",
    },
    {
      color: "#ff7a1a",
      icon: "file-chart",
      label: "Check Sales Details",
      route: "SalesOverview",
    },
  ];

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable
            onPress={() => navigation.openDrawer()}
            style={styles.menuButton}
          >
            <Ionicons color={colors.textPrimary} name="menu" size={28} />
          </Pressable>
          <View>
            <Text style={styles.greeting}>Good Morning, {firstName}</Text>
            <Text style={styles.subtle}>Ready to plan your sales day?</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => navigation.navigate("Notifications")}
              style={styles.bell}
            >
              <Ionicons
                color={colors.textPrimary}
                name="notifications-outline"
                size={25}
              />
            </Pressable>
            <View style={styles.avatar}>
              {profilePicture ? (
                <Image source={{ uri: profilePicture }} style={styles.avatarImage} />
              ) : (
                <Text style={styles.avatarText}>{getProfileInitials(user)}</Text>
              )}
              <View style={styles.avatarDot} />
            </View>
          </View>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroCopy}>
            <Text style={styles.heroTitle}>AI Sales Plan</Text>
            <Text style={styles.heroStrong}>
              {visitsToday || 0} {visitsToday === 1 ? "account" : "accounts"} to visit today
            </Text>
            <Text style={styles.heroText}>
              Start with North Zone.{"\n"}Maximize coverage.
            </Text>
            <Pressable
              onPress={() => navigation.navigate("PlanningCalendar")}
              style={styles.heroButton}
            >
              <Text style={styles.heroButtonText}>View Plan</Text>
            </Pressable>
          </View>
          <Image
            resizeMode="contain"
            source={require("../../assets/images/landing_image.png")}
            style={styles.heroImage}
          />
        </View>

        <View style={styles.metricRow}>
          {metrics.map((metric) => (
            <View
              key={metric.label}
              style={[styles.metricCard, styles.metricCardHalf]}
            >
              <View style={[styles.metricIcon, { backgroundColor: metric.color }]}>
                <MaterialCommunityIcons
                  color={colors.white}
                  name={metric.icon}
                  size={20}
                />
              </View>
              <Text style={styles.metricLabel}>{metric.label}</Text>
              <Text style={styles.metricValue}>{metric.value}</Text>
              <Text style={styles.metricSub}>{metric.sub}</Text>
            </View>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Today's Plan</Text>
          <Pressable onPress={() => navigation.navigate("PlanningCalendar")}>
            <Text style={styles.link}>View All</Text>
          </Pressable>
        </View>

        {planVisits.map((item, index) => (
          <Pressable
            key={item.key}
            onPress={() => navigation.navigate("PlanningCalendar")}
            style={styles.planCard}
          >
            <View
              style={[
                styles.planIcon,
                index % 3 === 1 && styles.greenIcon,
                index % 3 === 2 && styles.orangeIcon,
              ]}
            >
              <Text style={styles.planIconText}>
                {String(item.accountName || "?").trim().charAt(0).toUpperCase() || "?"}
              </Text>
            </View>
            <View style={styles.planMiddle}>
              <Text style={styles.planName}>{item.accountName}</Text>
              {isManager && item.person ? (
                <Text style={styles.planArea}>{item.person}</Text>
              ) : null}
              <Text style={styles.planTime}>Visit planned today</Text>
            </View>
            <View style={styles.planRight}>
              <Text style={styles.statusPill}>{statusLabel(item.status)}</Text>
              <View style={styles.planArrowBtn}>
                <Ionicons name="arrow-forward" size={16} color={colors.primary} />
              </View>
            </View>
          </Pressable>
        ))}
        {!loading && !planVisits.length ? (
          <Text style={styles.empty}>No visits planned for today.</Text>
        ) : null}

        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionGrid}>
          {actions.map((action) => (
            <Pressable
              key={action.label}
              onPress={() => navigation.navigate(action.route)}
              style={styles.actionCard}
            >
              <MaterialCommunityIcons color={action.color} name={action.icon} size={28} />
              <Text style={styles.actionLabel}>{action.label}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      <View style={styles.tabBar}>
        <Pressable
          onPress={() => navigation.navigate("Dashboard")}
          style={styles.tabItem}
        >
          <Ionicons color={colors.primary} name="home" size={24} />
          <Text style={styles.activeTab}>Home</Text>
        </Pressable>
        <Pressable
          onPress={() => navigation.navigate("PlanningCalendar")}
          style={styles.tabItem}
        >
          <Ionicons
            color={colors.textMuted}
            name="calendar-outline"
            size={23}
          />
          <Text style={styles.tabText}>Planning</Text>
        </Pressable>
        <Pressable
          onPress={() => navigation.navigate("MyTasks")}
          style={styles.tabItem}
        >
          <Ionicons
            color={colors.textMuted}
            name="checkbox-outline"
            size={23}
          />
          <Text style={styles.tabText}>Tasks</Text>
        </Pressable>
        <Pressable
          onPress={() => navigation.navigate("Orders")}
          style={styles.tabItem}
        >
          <Ionicons
            color={colors.textMuted}
            name="receipt-outline"
            size={23}
          />
          <Text style={styles.tabText}>Orders</Text>
        </Pressable>
        <Pressable
          onPress={() => navigation.navigate("Notifications")}
          style={styles.tabItem}
        >
          <Ionicons
            color={colors.textMuted}
            name="notifications-outline"
            size={23}
          />
          <Text style={styles.tabText}>Notifications</Text>
          {unreadCount > 0 ? (
            <Text style={styles.badge}>{unreadCount > 99 ? "99+" : unreadCount}</Text>
          ) : null}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: colors.backgroundColor,
    flex: 1,
  },
  container: {
    gap: 18,
    padding: 18,
    paddingBottom: 110,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
  },
  menuButton: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  greeting: {
    color: colors.textPrimary,
    fontSize: scaleFont(20),
    fontWeight: "900",
  },
  subtle: {
    color: colors.textSecondary,
    fontSize: scaleFont(13),
    marginTop: 6,
  },
  headerActions: {
    alignItems: "center",
    flexDirection: "row",
    gap: 14,
  },
  bell: {
    alignItems: "center",
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  avatar: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 24,
    borderWidth: 1,
    height: 48,
    justifyContent: "center",
    overflow: "hidden",
    width: 48,
  },
  avatarImage: {
    height: "100%",
    width: "100%",
  },
  avatarText: {
    color: colors.primary,
    fontWeight: "900",
  },
  avatarDot: {
    backgroundColor: colors.danger,
    borderColor: colors.white,
    borderRadius: 5,
    borderWidth: 2,
    height: 10,
    position: "absolute",
    right: 0,
    top: 0,
    width: 10,
  },
  hero: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    flexDirection: "row",
    minHeight: 164,
    overflow: "hidden",
    padding: 22,
  },
  heroCopy: {
    gap: 9,
    justifyContent: "center",
    maxWidth: "58%",
  },
  heroTitle: {
    color: colors.white,
    fontSize: scaleFont(20),
    fontWeight: "900",
  },
  heroStrong: {
    color: colors.white,
    fontSize: scaleFont(14),
    fontWeight: "800",
  },
  heroText: {
    color: colors.white,
    fontSize: scaleFont(13),
    lineHeight: 19,
  },
  heroButton: {
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: 8,
    marginTop: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    width: 96,
  },
  heroButtonText: {
    color: colors.primary,
    fontSize: scaleFont(13),
    fontWeight: "900",
  },
  heroImage: {
    bottom: -18,
    height: 170,
    opacity: 0.9,
    position: "absolute",
    right: 0,
    width: 190,
  },
  metricRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  metricCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    gap: 7,
    padding: 12,
  },
  metricCardHalf: {
    flexBasis: "30%",
    flexGrow: 1,
  },
  metricIcon: {
    alignItems: "center",
    borderRadius: 16,
    height: 32,
    justifyContent: "center",
    width: 32,
  },
  metricLabel: {
    color: colors.textSecondary,
    fontSize: scaleFont(11),
    fontWeight: "700",
  },
  metricValue: {
    color: colors.textPrimary,
    fontSize: scaleFont(19),
    fontWeight: "900",
  },
  metricSub: {
    color: colors.textSecondary,
    fontSize: scaleFont(11),
  },
  sectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(19),
    fontWeight: "900",
  },
  link: {
    color: colors.primary,
    fontSize: scaleFont(13),
    fontWeight: "900",
  },
  planCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    padding: 12,
  },
  planIcon: {
    alignItems: "center",
    backgroundColor: "#6d5dfc",
    borderRadius: 20,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  greenIcon: {
    backgroundColor: colors.success,
  },
  orangeIcon: {
    backgroundColor: "#ff9f2d",
  },
  planIconText: {
    color: colors.white,
    fontWeight: "900",
  },
  planMiddle: {
    flex: 1,
    gap: 4,
  },
  planName: {
    color: colors.textPrimary,
    fontSize: scaleFont(14),
    fontWeight: "900",
  },
  planArea: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
  },
  planTime: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: "700",
  },
  planRight: {
    alignItems: "flex-end",
    gap: 16,
  },
  statusPill: {
    backgroundColor: colors.primaryLight,
    borderRadius: 7,
    color: colors.primary,
    fontSize: scaleFont(11),
    fontWeight: "900",
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  planArrowBtn: {
    alignItems: "center",
    backgroundColor: colors.surfaceSoft,
    borderRadius: 15,
    height: 30,
    justifyContent: "center",
    width: 30,
  },
  smallButton: {
    borderColor: colors.primary,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  smallButtonText: {
    color: colors.primary,
    fontSize: scaleFont(11),
    fontWeight: "900",
  },
  empty: {
    color: colors.textSecondary,
    fontSize: scaleFont(13),
    paddingVertical: 14,
    textAlign: "center",
  },
  actionGrid: {
    flexDirection: "row",
    gap: 10,
  },
  actionCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    gap: 8,
    minHeight: 88,
    justifyContent: "center",
    padding: 8,
  },
  actionLabel: {
    color: colors.textPrimary,
    fontSize: scaleFont(11),
    fontWeight: "800",
    textAlign: "center",
  },
  tabBar: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 20,
    bottom: 16,
    flexDirection: "row",
    height: 64,
    justifyContent: "space-around",
    left: 14,
    paddingVertical: 8,
    position: "absolute",
    right: 14,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
  tabItem: {
    alignItems: "center",
    flex: 1,
    gap: 4,
  },
  activeTab: {
    color: colors.primary,
    fontSize: scaleFont(12),
    fontWeight: "900",
  },
  tabText: {
    color: colors.textMuted,
    fontSize: scaleFont(12),
    fontWeight: "800",
  },
  badge: {
    backgroundColor: colors.danger,
    borderRadius: 9,
    color: colors.white,
    fontSize: scaleFont(10),
    fontWeight: "900",
    minWidth: 18,
    overflow: "hidden",
    paddingHorizontal: 5,
    paddingVertical: 2,
    position: "absolute",
    right: 18,
    top: -8,
  },
});
