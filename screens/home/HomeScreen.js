import {
  Image,
  Pressable,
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

const planItems = [
  {
    name: "Dr. Sarah Clinic",
    area: "North Region  -  North Zone",
    time: "10:30 AM",
    status: "Scheduled",
  },
  {
    name: "City Medical Center",
    area: "East Zone  -  Central Area",
    time: "12:00 PM",
    status: "Planned",
  },
  {
    name: "Al Noor Pharmacy",
    area: "West Zone  -  West Area",
    time: "02:30 PM",
    status: "Planned",
  },
  {
    name: "Life Care Hospital",
    area: "North Region  -  South Area",
    time: "04:00 PM",
    status: "Planned",
  },
];

const getAchievementColor = (achievementPercent) => {
  if (achievementPercent <= 30) {
    return colors.danger;
  }

  if (achievementPercent <= 60) {
    return colors.warning;
  }

  if (achievementPercent <= 85) {
    return colors.primary;
  }

  return colors.success;
};

const mtdAchievement = 72;

const metrics = [
  {
    color: colors.primary,
    icon: "currency-usd",
    label: "MTD Sales",
    value: "$18,450",
    sub: "This Month",
  },
  {
    color: colors.success,
    icon: "chart-line",
    label: "Forecast",
    value: "$24,900",
    sub: "This Month",
  },
  {
    color: getAchievementColor(mtdAchievement),
    icon: "target",
    label: "MTD Achievement",
    value: `${mtdAchievement}%`,
    sub: "vs Target",
  },
];

const actions = [
  { color: colors.primary, icon: "cart-plus", label: "Add Order" },
  { color: colors.success, icon: "chart-bar", label: "Modify Forecast" },
  { color: colors.secondary, icon: "calendar-month", label: "New Daily Plan" },
  { color: "#ff7a1a", icon: "file-chart", label: "Check Sales Details" },
];

export default function HomeScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const user = userDetails?.user || {};
  const displayName = getDisplayName(user, "User");
  const firstName = displayName.split(" ")[0] || "User";
  const profilePicture = getProfilePicture(user);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView
        contentContainerStyle={styles.container}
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
              onPress={() => navigation.navigate("TeamInvitations")}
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
              8 activities planned for today
            </Text>
            <Text style={styles.heroText}>
              Start with North Zone.{"\n"}Maximize coverage.
            </Text>
            <View style={styles.heroButton}>
              <Text style={styles.heroButtonText}>View Plan</Text>
            </View>
          </View>
          <Image
            resizeMode="contain"
            source={require("../../assets/images/landing_image.png")}
            style={styles.heroImage}
          />
        </View>

        <View style={styles.metricRow}>
          {metrics.map((metric) => (
            <View key={metric.label} style={styles.metricCard}>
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
          <Text style={styles.link}>View All</Text>
        </View>

        {planItems.map((item, index) => (
          <View key={item.name} style={styles.planCard}>
            <View
              style={[
                styles.planIcon,
                index === 2 && styles.greenIcon,
                index === 3 && styles.orangeIcon,
              ]}
            >
              <Text style={styles.planIconText}>{index === 2 ? "+" : "B"}</Text>
            </View>
            <View style={styles.planMiddle}>
              <Text style={styles.planName}>{item.name}</Text>
              <Text style={styles.planArea}>{item.area}</Text>
              <Text style={styles.planTime}>Clock {item.time}</Text>
            </View>
            <View style={styles.planRight}>
              <Text style={styles.statusPill}>{item.status}</Text>
              <View style={styles.smallButton}>
                <Text style={styles.smallButtonText}>
                  {index === 0 ? "Start Plan" : "View Plan"}
                </Text>
              </View>
            </View>
          </View>
        ))}

        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionGrid}>
          {actions.map((action) => (
            <View key={action.label} style={styles.actionCard}>
              <MaterialCommunityIcons color={action.color} name={action.icon} size={28} />
              <Text style={styles.actionLabel}>{action.label}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={styles.tabBar}>
        <Pressable style={styles.tabItem}>
          <Ionicons color={colors.primary} name="home" size={24} />
          <Text style={styles.activeTab}>Home</Text>
        </Pressable>
        <Pressable style={styles.tabItem}>
          <Ionicons
            color={colors.textSecondary}
            name="people-outline"
            size={23}
          />
          <Text style={styles.tabText}>Customers</Text>
        </Pressable>
        <Pressable
          onPress={() => navigation.navigate("Teams")}
          style={styles.tabItem}
        >
          <Ionicons color={colors.textSecondary} name="people" size={23} />
          <Text style={styles.tabText}>Teams</Text>
        </Pressable>
        <Pressable
          onPress={() => navigation.navigate("Lines")}
          style={styles.tabItem}
        >
          <MaterialCommunityIcons color={colors.primary} name="layers-triple" size={23} />
          <Text style={styles.activeTab}>Lines</Text>
        </Pressable>
        <Pressable style={styles.tabItem}>
          <MaterialCommunityIcons
            color={colors.textSecondary}
            name="chart-bar"
            size={23}
          />
          <Text style={styles.tabText}>Reports</Text>
        </Pressable>
        <Pressable
          onPress={() => navigation.navigate("TeamInvitations")}
          style={styles.tabItem}
        >
          <Ionicons
            color={colors.textSecondary}
            name="notifications-outline"
            size={23}
          />
          <Text style={styles.tabText}>Notifications</Text>
          <Text style={styles.badge}>3</Text>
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
    backgroundColor: colors.white,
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
    backgroundColor: colors.white,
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
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderTopWidth: 1,
    bottom: 0,
    flexDirection: "row",
    height: 78,
    justifyContent: "space-around",
    left: 0,
    paddingBottom: 14,
    position: "absolute",
    right: 0,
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
    color: colors.textSecondary,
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
