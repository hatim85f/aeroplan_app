import { Image, StyleSheet, Text, View } from "react-native";
import {
  createDrawerNavigator,
  DrawerContentScrollView,
  DrawerItem,
} from "@react-navigation/drawer";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import HomeScreen from "../screens/home/HomeScreen";
import AccountDetailScreen from "../screens/accounts/AccountDetailScreen";
import AccountFormScreen from "../screens/accounts/AccountFormScreen";
import AccountsScreen from "../screens/accounts/AccountsScreen";
import LineDetailScreen from "../screens/lines/LineDetailScreen";
import LineFormScreen from "../screens/lines/LineFormScreen";
import LinesScreen from "../screens/lines/LinesScreen";
import ProductDetailsScreen from "../screens/products/ProductDetailsScreen";
import ProductFormScreen from "../screens/products/ProductFormScreen";
import ProductsListScreen from "../screens/products/ProductsListScreen";
import FocOverrideDetailsScreen from "../screens/focOverrides/FocOverrideDetailsScreen";
import FocOverrideFormScreen from "../screens/focOverrides/FocOverrideFormScreen";
import FocOverridesListScreen from "../screens/focOverrides/FocOverridesListScreen";
import FocLookupScreen from "../screens/focOverrides/FocLookupScreen";
import CreateOrderScreen from "../screens/orders/CreateOrderScreen";
import OrderDetailsScreen from "../screens/orders/OrderDetailsScreen";
import OrdersHistoryScreen from "../screens/orders/OrdersHistoryScreen";
import OrdersListScreen from "../screens/orders/OrdersListScreen";
import EditProfileScreen from "../screens/profile/EditProfileScreen";
import ProfileScreen from "../screens/profile/ProfileScreen";
import SalesChannelDetailsScreen from "../screens/salesChannels/SalesChannelDetailsScreen";
import SalesChannelFormScreen from "../screens/salesChannels/SalesChannelFormScreen";
import SalesChannelsListScreen from "../screens/salesChannels/SalesChannelsListScreen";
import ManualSalesEntryScreen from "../screens/sales/ManualSalesEntryScreen";
import SalesBatchDetailsScreen from "../screens/sales/SalesBatchDetailsScreen";
import SalesOverviewScreen from "../screens/sales/SalesOverviewScreen";
import SalesRecordDetailsScreen from "../screens/sales/SalesRecordDetailsScreen";
import SalesRecordsScreen from "../screens/sales/SalesRecordsScreen";
import ProductSalesRecordsScreen from "../screens/sales/ProductSalesRecordsScreen";
import SalesUploadScreen from "../screens/sales/SalesUploadScreen";
import SalesUploadBatchesScreen from "../screens/sales/SalesUploadBatchesScreen";
import SalesTeamDetailsScreen from "../screens/salesTeam/SalesTeamDetailsScreen";
import SalesTeamFormScreen from "../screens/salesTeam/SalesTeamFormScreen";
import SalesTeamListScreen from "../screens/salesTeam/SalesTeamListScreen";
import MyProductsScreen from "../screens/targets/MyProductsScreen";
import MyTargetDashboardScreen from "../screens/targets/MyTargetDashboardScreen";
import MonthTargetScreen from "../screens/targets/MonthTargetScreen";
import TargetAssignmentDetailsScreen from "../screens/targets/TargetAssignmentDetailsScreen";
import TargetAssignmentFormScreen from "../screens/targets/TargetAssignmentFormScreen";
import TargetAssignmentsListScreen from "../screens/targets/TargetAssignmentsListScreen";
import TargetDashboardScreen from "../screens/targets/TargetDashboardScreen";
import TargetPhasingFormScreen from "../screens/targets/TargetPhasingFormScreen";
import TargetPhasingListScreen from "../screens/targets/TargetPhasingListScreen";
import ProductAccountabilityFormScreen from "../screens/targets/ProductAccountabilityFormScreen";
import ForecastHomeScreen from "../screens/forecasts/ForecastHomeScreen";
import ForecastProductDetailsScreen from "../screens/forecasts/ForecastProductDetailsScreen";
import ForecastTeamScreen from "../screens/forecasts/ForecastTeamScreen";
import ForecastMatchingScreen from "../screens/forecasts/ForecastMatchingScreen";
import AchievementScreen from "../screens/achievements/AchievementScreen";
import AchievementProductDetailsScreen from "../screens/achievements/AchievementProductDetailsScreen";
import StockAccountsScreen from "../screens/stockAccounts/StockAccountsScreen";
import StockAccountDetailsScreen from "../screens/stockAccounts/StockAccountDetailsScreen";
import UpdateStockScreen from "../screens/stockAccounts/UpdateStockScreen";
import PlanningAccountsScreen from "../screens/planning/PlanningAccountsScreen";
import PlanningCalendarScreen from "../screens/planning/PlanningCalendarScreen";
import PlanningTodayScreen from "../screens/planning/PlanningTodayScreen";
import PlanningReportScreen from "../screens/planning/PlanningReportScreen";
import TasksScreen from "../screens/tasks/TasksScreen";
import CreateTaskScreen from "../screens/tasks/CreateTaskScreen";
import TaskDashboardScreen from "../screens/tasks/TaskDashboardScreen";
import TaskReportsScreen from "../screens/tasks/TaskReportsScreen";
import NotificationsScreen from "../screens/notifications/NotificationsScreen";
import TeamInvitationsScreen from "../screens/teamInvitations/TeamInvitationsScreen";
import TeamDetailScreen from "../screens/teams/TeamDetailScreen";
import TeamFormScreen from "../screens/teams/TeamFormScreen";
import TeamMemberDetailScreen from "../screens/teams/TeamMemberDetailScreen";
import TeamsDashboardScreen from "../screens/teams/TeamsDashboardScreen";
import SettingsScreen from "../screens/settings/SettingsScreen";
import ChangePasswordScreen from "../screens/settings/ChangePasswordScreen";
import FeedbackScreen from "../screens/settings/FeedbackScreen";
import PrivacyPolicyScreen from "../screens/settings/PrivacyPolicyScreen";
import TermsScreen from "../screens/settings/TermsScreen";
import { colors } from "../constants/colors";
import { scaleFont } from '../constants/globalWidth';
import { APP_VERSION } from "../constants/legal";
import { getDisplayName, getProfileInitials, getProfilePicture } from "../constants/profile";
import { canManageStructure } from "../constants/roles";

const Drawer = createDrawerNavigator();

export default function MainDrawerNavigator({
  appMetadata,
  highlightedInvitationId,
  onLogout,
  onUserDetailsChanged,
  userDetails,
}) {
  const canManage = canManageStructure(userDetails?.user);

  return (
    <Drawer.Navigator
      drawerContent={(props) => (
        <AccountDrawerContent
          {...props}
          onLogout={onLogout}
          userDetails={userDetails}
        />
      )}
      screenOptions={{
        drawerType: "front",
        headerShown: false,
        overlayColor: "rgba(7,18,47,0.25)",
      }}
    >
      <Drawer.Screen name="Dashboard">
        {(props) => <HomeScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen name="Account">
        {(props) => (
          <ProfileScreen
            {...props}
            onEditProfile={() => props.navigation.navigate("EditProfile")}
            onLogout={onLogout}
            onUserDetailsChanged={onUserDetailsChanged}
            userDetails={userDetails}
          />
        )}
      </Drawer.Screen>
      <Drawer.Screen name="Teams">
        {(props) => <TeamsDashboardScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen name="Lines">
        {(props) => <LinesScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen name="Accounts">
        {(props) => (
          <AccountsScreen
            {...props}
            appMetadata={appMetadata}
            userDetails={userDetails}
          />
        )}
      </Drawer.Screen>
      <Drawer.Screen name="Products">
        {(props) => <ProductsListScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      {canManage ? (
        <Drawer.Screen name="FocOverrides">
          {(props) => <FocOverridesListScreen {...props} userDetails={userDetails} />}
        </Drawer.Screen>
      ) : null}
      <Drawer.Screen name="FocLookup">
        {(props) => <FocLookupScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      {canManage ? (
        <Drawer.Screen name="SalesChannels">
          {(props) => <SalesChannelsListScreen {...props} userDetails={userDetails} />}
        </Drawer.Screen>
      ) : null}
      <Drawer.Screen name="SalesTeam">
        {(props) => <SalesTeamListScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen name="Orders">
        {(props) => <OrdersListScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen name="SalesOverview">
        {(props) => <SalesOverviewScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen name="SalesRecords">
        {(props) => <SalesRecordsScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="ProductSalesRecords"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <ProductSalesRecordsScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      {canManage ? (
        <Drawer.Screen name="ManualSalesEntry">
          {(props) => <ManualSalesEntryScreen {...props} userDetails={userDetails} />}
        </Drawer.Screen>
      ) : null}
      {canManage ? (
        <Drawer.Screen name="SalesUpload">
          {(props) => <SalesUploadScreen {...props} userDetails={userDetails} />}
        </Drawer.Screen>
      ) : null}
      <Drawer.Screen name="SalesBatches">
        {(props) => <SalesUploadBatchesScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      {canManage ? (
        <Drawer.Screen name="TargetDashboard">
          {(props) => <TargetDashboardScreen {...props} userDetails={userDetails} />}
        </Drawer.Screen>
      ) : null}
      {canManage ? (
        <Drawer.Screen name="TargetAssignments">
          {(props) => <TargetAssignmentsListScreen {...props} userDetails={userDetails} />}
        </Drawer.Screen>
      ) : null}
      {canManage ? (
        <Drawer.Screen name="TargetPhasing">
          {(props) => <TargetPhasingListScreen {...props} userDetails={userDetails} />}
        </Drawer.Screen>
      ) : null}
      {!canManage ? (
        <Drawer.Screen name="MyTargetDashboard">
          {(props) => <MyTargetDashboardScreen {...props} userDetails={userDetails} />}
        </Drawer.Screen>
      ) : null}
      {!canManage ? (
        <Drawer.Screen name="MyProducts">
          {(props) => <MyProductsScreen {...props} userDetails={userDetails} />}
        </Drawer.Screen>
      ) : null}
      {!canManage ? (
        <Drawer.Screen name="Forecast">
          {(props) => <ForecastHomeScreen {...props} userDetails={userDetails} />}
        </Drawer.Screen>
      ) : null}
      {canManage ? (
        <Drawer.Screen name="ForecastTeam">
          {(props) => <ForecastTeamScreen {...props} userDetails={userDetails} />}
        </Drawer.Screen>
      ) : null}
      <Drawer.Screen name="ForecastMatching">
        {(props) => <ForecastMatchingScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen name="Achievement">
        {(props) => <AchievementScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen name="StockAccounts">
        {(props) => <StockAccountsScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="StockAccountDetails"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <StockAccountDetailsScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="UpdateStock"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <UpdateStockScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen name="PlanningCalendar">
        {(props) => <PlanningCalendarScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen name="PlanningAccounts">
        {(props) => <PlanningAccountsScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      {canManage ? (
        <Drawer.Screen name="PlanningToday">
          {(props) => <PlanningTodayScreen {...props} userDetails={userDetails} />}
        </Drawer.Screen>
      ) : null}
      <Drawer.Screen name="PlanningReport">
        {(props) => <PlanningReportScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen name="MyTasks">
        {(props) => <TasksScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      {canManage ? (
        <Drawer.Screen name="TeamTasks">
          {(props) => <TasksScreen {...props} userDetails={userDetails} />}
        </Drawer.Screen>
      ) : null}
      <Drawer.Screen
        name="CreateTask"
        options={{ drawerItemStyle: { display: "none" } }}
      >
        {(props) => <CreateTaskScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen name="TaskReports">
        {(props) => <TaskReportsScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="TaskDashboard"
        options={{ drawerItemStyle: { display: "none" } }}
      >
        {(props) => <TaskDashboardScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="AchievementProductDetails"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <AchievementProductDetailsScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="ForecastProductDetails"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <ForecastProductDetailsScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="EditProfile"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => (
          <EditProfileScreen
            {...props}
            onUserDetailsChanged={onUserDetailsChanged}
            userDetails={userDetails}
          />
        )}
      </Drawer.Screen>
      <Drawer.Screen
        name="CreateTeam"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <TeamFormScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="TeamDetail"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <TeamDetailScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="TeamMemberDetail"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <TeamMemberDetailScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="Notifications"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <NotificationsScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="TeamInvitations"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => (
          <TeamInvitationsScreen
            {...props}
            highlightedInvitationId={
              props.route.params?.invitationId || highlightedInvitationId
            }
            onUserDetailsChanged={onUserDetailsChanged}
            userDetails={userDetails}
          />
        )}
      </Drawer.Screen>
      <Drawer.Screen
        name="CreateLine"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <LineFormScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="LineDetail"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <LineDetailScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="CreateAccount"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <AccountFormScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="AccountDetail"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <AccountDetailScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="CreateProduct"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <ProductFormScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="FocOverrideForm"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <FocOverrideFormScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="FocOverrideDetails"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <FocOverrideDetailsScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="ProductDetail"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <ProductDetailsScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="CreateSalesChannel"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <SalesChannelFormScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="SalesChannelDetail"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <SalesChannelDetailsScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="SalesTeamForm"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <SalesTeamFormScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="SalesTeamDetails"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <SalesTeamDetailsScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="OrdersHistory"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <OrdersHistoryScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      {canManage ? (
        <Drawer.Screen
          name="TargetAssignmentForm"
          options={{
            drawerItemStyle: { display: "none" },
          }}
        >
          {(props) => <TargetAssignmentFormScreen {...props} userDetails={userDetails} />}
        </Drawer.Screen>
      ) : null}
      {canManage ? (
        <Drawer.Screen
          name="ProductAccountabilityForm"
          options={{
            drawerItemStyle: { display: "none" },
          }}
        >
          {(props) => <ProductAccountabilityFormScreen {...props} userDetails={userDetails} />}
        </Drawer.Screen>
      ) : null}
      <Drawer.Screen
        name="MonthTarget"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <MonthTargetScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="TargetAssignmentDetails"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <TargetAssignmentDetailsScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      {canManage ? (
        <Drawer.Screen
          name="TargetPhasingForm"
          options={{
            drawerItemStyle: { display: "none" },
          }}
        >
          {(props) => <TargetPhasingFormScreen {...props} userDetails={userDetails} />}
        </Drawer.Screen>
      ) : null}
      <Drawer.Screen
        name="CreateOrder"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <CreateOrderScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="OrderDetails"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <OrderDetailsScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="SalesRecordDetails"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <SalesRecordDetailsScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="SalesBatchDetails"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <SalesBatchDetailsScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen name="Settings">
        {(props) => (
          <SettingsScreen {...props} onLogout={onLogout} userDetails={userDetails} />
        )}
      </Drawer.Screen>
      <Drawer.Screen
        name="ChangePassword"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <ChangePasswordScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="Feedback"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <FeedbackScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="PrivacyPolicy"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <PrivacyPolicyScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
      <Drawer.Screen
        name="Terms"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      >
        {(props) => <TermsScreen {...props} userDetails={userDetails} />}
      </Drawer.Screen>
    </Drawer.Navigator>
  );
}

function AccountDrawerContent({ navigation, onLogout, state, userDetails }) {
  const user = userDetails?.user || {};
  const name = getDisplayName(user, "User");
  const profilePicture = getProfilePicture(user);
  const role = user.role || "Medical Representative";
  const area = user.area || "North Region";
  const currentRoute = state.routeNames[state.index];
  const canManage = canManageStructure(user);
  // Tasks are hidden from senior managers (manager-of-manager).
  const isSenior = String(user.role || "").toLowerCase() === "senior_manager";

  const drawerItem = ({ icon, label, routeName }) => (
    <DrawerItem
      icon={({ color, size }) => (
        <MaterialCommunityIcons color={color} name={icon} size={size} />
      )}
      label={() => (
        <View style={styles.itemLabelRow}>
          <Text
            style={[
              styles.itemLabel,
              currentRoute === routeName && styles.activeLabel,
            ]}
          >
            {label}
          </Text>
        </View>
      )}
      focused={currentRoute === routeName}
      activeBackgroundColor={colors.surfaceSoft}
      activeTintColor={colors.primary}
      inactiveTintColor={colors.textPrimary}
      onPress={() => navigation.navigate(routeName)}
    />
  );

  return (
    <View style={styles.drawerRoot}>
      <DrawerContentScrollView contentContainerStyle={styles.drawerContent}>
        <View style={styles.drawerTop}>
          <View style={styles.logoRow}>
            <Image
              resizeMode="contain"
              source={require("../assets/images/logo_white.png")}
              style={styles.logo}
            />
            <Text style={styles.logoText}>AeroPlan</Text>
          </View>
          <Ionicons
            color={colors.white}
            name="close"
            size={24}
            onPress={() => navigation.closeDrawer()}
          />
        </View>

        <View style={styles.userRow}>
          <View style={styles.avatar}>
            {profilePicture ? (
              <Image source={{ uri: profilePicture }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>{getProfileInitials(user)}</Text>
            )}
          </View>
          <View style={styles.userText}>
            <Text style={styles.userName}>{name}</Text>
            <Text style={styles.userRole}>{role}</Text>
            <Text style={styles.userArea}>{area}</Text>
            <Text style={styles.status}>Active</Text>
          </View>
        </View>

        <View style={styles.panel}>
          <Text style={styles.groupLabel}>Main</Text>
          {drawerItem({
            icon: "home",
            label: "Dashboard",
            routeName: "Dashboard",
          })}
          {drawerItem({
            icon: "account-circle",
            label: "Profile",
            routeName: "Account",
          })}
          {drawerItem({
            icon: "cog",
            label: "Settings",
            routeName: "Settings",
          })}
          <Text style={styles.groupLabel}>Visit Planning</Text>
          {canManage
            ? drawerItem({
                icon: "calendar-today",
                label: "Today Team Plan",
                routeName: "PlanningToday",
              })
            : null}
          {drawerItem({
            icon: "calendar-month",
            label: "Planning Calendar",
            routeName: "PlanningCalendar",
          })}
          {drawerItem({
            icon: "map-marker-radius",
            label: "Planning Accounts",
            routeName: "PlanningAccounts",
          })}
          {drawerItem({
            icon: "chart-box-outline",
            label: "Planning Report",
            routeName: "PlanningReport",
          })}
          {!isSenior ? (
            <>
              <Text style={styles.groupLabel}>Tasks</Text>
              {drawerItem({
                icon: "format-list-checks",
                label: "My Tasks",
                routeName: "MyTasks",
              })}
              {canManage
                ? drawerItem({
                    icon: "account-group-outline",
                    label: "Team Tasks",
                    routeName: "TeamTasks",
                  })
                : null}
              {drawerItem({
                icon: "chart-bar",
                label: "Task Reports",
                routeName: "TaskReports",
              })}
            </>
          ) : null}
          <Text style={styles.groupLabel}>Teams & Lines</Text>
          {drawerItem({
            icon: "account-group",
            label: "Teams",
            routeName: "Teams",
          })}
          {drawerItem({
            icon: "layers-triple",
            label: "Lines",
            routeName: "Lines",
          })}
          <Text style={styles.groupLabel}>Planning</Text>
          {drawerItem({
            icon: "hospital-building",
            label: "Accounts",
            routeName: "Accounts",
          })}
          {drawerItem({
            icon: "package-variant",
            label: "Accounts Stocks",
            routeName: "StockAccounts",
          })}
          {drawerItem({
            icon: "package-variant-closed",
            label: "Products",
            routeName: "Products",
          })}
          {canManage
            ? drawerItem({
                icon: "tag-multiple",
                label: "Sales Channels",
                routeName: "SalesChannels",
              })
            : null}
          <Text style={styles.groupLabel}>Business Data</Text>
          {drawerItem({
            icon: "account-tie",
            label: "Sales Team",
            routeName: "SalesTeam",
          })}
          <Text style={styles.groupLabel}>Orders</Text>
          {drawerItem({
            icon: "cart",
            label: "Orders",
            routeName: "Orders",
          })}
          {drawerItem({
            icon: "chart-donut",
            label: "Sales Overview",
            routeName: "SalesOverview",
          })}
          {drawerItem({
            icon: "file-search",
            label: "Sales Table",
            routeName: "SalesRecords",
          })}
          {drawerItem({
            icon: "cloud-upload",
            label: "Uploaded Batches",
            routeName: "SalesBatches",
          })}
          {canManage
            ? drawerItem({
                icon: "upload",
                label: "Upload Sales",
                routeName: "SalesUpload",
              })
            : null}
          {canManage
            ? drawerItem({
                icon: "pencil-plus",
                label: "Manual Sales Entry",
                routeName: "ManualSalesEntry",
              })
            : null}
          <Text style={styles.groupLabel}>Targeting and Forecast</Text>
          {canManage
            ? drawerItem({
                icon: "view-dashboard-outline",
                label: "Target Dashboard",
                routeName: "TargetDashboard",
              })
            : drawerItem({
                icon: "view-dashboard-outline",
                label: "My Target Dashboard",
                routeName: "MyTargetDashboard",
              })}
          {!canManage
            ? drawerItem({
                icon: "package-variant-closed",
                label: "My Products",
                routeName: "MyProducts",
              })
            : null}
          {canManage
            ? drawerItem({
                icon: "chart-line",
                label: "Team Forecasts",
                routeName: "ForecastTeam",
              })
            : drawerItem({
                icon: "chart-line",
                label: "My Forecast",
                routeName: "Forecast",
              })}
          {drawerItem({
            icon: "swap-horizontal",
            label: "Forecast vs Sales",
            routeName: "ForecastMatching",
          })}
          {drawerItem({
            icon: "trophy-outline",
            label: canManage ? "Team Achievement" : "My Achievement",
            routeName: "Achievement",
          })}
          {canManage
            ? drawerItem({
                icon: "target",
                label: "Target Assignments",
                routeName: "TargetAssignments",
              })
            : null}
          {canManage
            ? drawerItem({
                icon: "chart-timeline-variant",
                label: "Target Phasing",
                routeName: "TargetPhasing",
              })
            : null}
          {canManage
            ? drawerItem({
                icon: "ticket-percent",
                label: "FOC Overrides",
                routeName: "FocOverrides",
              })
            : null}
          {drawerItem({
            icon: "magnify",
            label: "FOC Lookup",
            routeName: "FocLookup",
          })}
          <View style={styles.separator} />
          <DrawerItem
            icon={({ size }) => (
              <MaterialCommunityIcons
                color={colors.danger}
                name="logout"
                size={size}
              />
            )}
            label={() => <Text style={styles.logoutText}>Log Out</Text>}
            onPress={onLogout}
          />
        </View>
        <Text style={styles.versionText}>v{APP_VERSION}</Text>
      </DrawerContentScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  drawerRoot: {
    backgroundColor: colors.primary,
    flex: 1,
  },
  drawerContent: {
    paddingBottom: 22,
  },
  drawerTop: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: 16,
  },
  logoRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  logo: {
    height: 46,
    width: 48,
  },
  logoText: {
    color: colors.white,
    fontSize: scaleFont(20),
    fontWeight: "900",
  },
  userRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 16,
    padding: 18,
  },
  avatar: {
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: 44,
    height: 88,
    justifyContent: "center",
    overflow: "hidden",
    width: 88,
  },
  avatarImage: {
    height: "100%",
    width: "100%",
  },
  avatarText: {
    color: colors.primary,
    fontSize: scaleFont(22),
    fontWeight: "900",
  },
  userText: {
    flex: 1,
    gap: 4,
  },
  userName: {
    color: colors.white,
    fontSize: scaleFont(17),
    fontWeight: "900",
  },
  userRole: {
    color: colors.white,
    fontSize: scaleFont(13),
    fontWeight: "700",
    textTransform: "capitalize",
  },
  userArea: {
    color: colors.white,
    fontSize: scaleFont(13),
  },
  status: {
    alignSelf: "flex-start",
    backgroundColor: colors.success,
    borderRadius: 12,
    color: colors.white,
    fontSize: scaleFont(11),
    fontWeight: "900",
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  panel: {
    backgroundColor: colors.white,
    borderRadius: 14,
    marginHorizontal: 10,
    paddingVertical: 10,
  },
  itemLabelRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  itemLabel: {
    color: colors.textPrimary,
    fontSize: scaleFont(15),
    fontWeight: "800",
  },
  activeLabel: {
    color: colors.primary,
  },
  groupLabel: {
    color: colors.textMuted,
    fontSize: scaleFont(11),
    fontWeight: "900",
    marginTop: 12,
    paddingHorizontal: 18,
    textTransform: "uppercase",
  },
  separator: {
    backgroundColor: colors.border,
    height: 1,
    marginHorizontal: 18,
    marginVertical: 12,
  },
  logoutText: {
    color: colors.danger,
    fontSize: scaleFont(15),
    fontWeight: "900",
  },
  versionText: {
    color: "rgba(255,255,255,0.55)",
    fontSize: scaleFont(11),
    fontWeight: "800",
    marginTop: 14,
    textAlign: "center",
  },
});
