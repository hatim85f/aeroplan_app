import {
  Alert,
  Animated,
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useEffect, useRef, useState } from "react";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import moment from "moment";

import AppButton from "../../component/AppButton";
import { colors } from "../../constants/colors";
import { scaleFont } from '../../constants/globalWidth';
import { getDisplayName, getProfileInitials, getProfilePicture } from "../../constants/profile";
import { canManageStructure } from "../../constants/roles";
import { getCurrentUser, saveUserDetails } from "../../store/auth/authActions";
import {
  acceptTeamInvitation,
  getTeamInvitations,
  rejectTeamInvitation,
} from "../../store/teamInvitations/teamInvitationActions";
import { getMyTeams } from "../../store/teams/teamActions";

const capitalizeFirst = (value) => {
  if (value === null || value === undefined || value === "") {
    return "-";
  }

  const text = String(value);
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const firstValue = (...values) =>
  values.find(
    (value) => value !== null && value !== undefined && value !== "",
  ) ?? null;

const formatProfileDate = (value) => {
  if (!value) {
    return null;
  }

  const date = moment(value);
  return date.isValid() ? date.format("DD/MM/YYYY hh:mm A") : null;
};

const formatManagerName = (manager) => {
  if (!manager) {
    return null;
  }

  if (typeof manager === "string") {
    return manager;
  }

  return firstValue(
    manager.fullName,
    manager.name,
    manager.userName,
    manager.appId,
    manager._id,
  );
};

const getInvitationList = (result) => {
  if (Array.isArray(result)) {
    return result;
  }

  if (Array.isArray(result?.data)) {
    return result.data;
  }

  if (Array.isArray(result?.invitations)) {
    return result.invitations;
  }

  return [];
};

export default function ProfileScreen({
  navigation,
  onEditProfile,
  onLogout,
  onUserDetailsChanged,
  userDetails,
}) {
  const insets = useSafeAreaInsets();
  const user = userDetails?.user || {};
  const token = userDetails?.token;
  const [teamPanel, setTeamPanel] = useState("teams");
  const [invitations, setInvitations] = useState([]);
  const [invitationsLoading, setInvitationsLoading] = useState(false);
  const teamPanelProgress = useRef(new Animated.Value(0)).current;
  const appId = user.appId || "-";
  const displayName = getDisplayName(user, "User");
  const fullName = capitalizeFirst(displayName);
  const role = capitalizeFirst(user.role);
  const profileImage = getProfilePicture(user);
  const managerName = firstValue(
    formatManagerName(user.manager),
    user.managerName,
    user.directManager,
    user.managerId,
  );
  const isManager = canManageStructure(user);
  const teamName = firstValue(user.teamName, user.team?.name, user.teamId);
  const teamsCount = Number(user.teamsCount ?? 0);
  const activeInvitations = firstValue(
    user.activeInvitationsCount,
    user.pendingInvitationsCount,
    user.invitationsCount,
  );

  const loadInvitations = async () => {
    if (!token) {
      return;
    }

    try {
      setInvitationsLoading(true);
      const result = await getTeamInvitations(token, { status: "pending" });
      setInvitations(
        getInvitationList(result).filter((invitation) => {
          const status = invitation.status || "pending";
          return status === "pending";
        }),
      );
    } catch (error) {
      Alert.alert("Invitations failed", error.message);
    } finally {
      setInvitationsLoading(false);
    }
  };

  const showTeamPanel = (nextPanel) => {
    setTeamPanel(nextPanel);

    Animated.timing(teamPanelProgress, {
      duration: 260,
      toValue: nextPanel === "invitations" ? 1 : 0,
      useNativeDriver: true,
    }).start();

    if (nextPanel === "invitations") {
      loadInvitations();
    }
  };

  const refreshUser = async () => {
    if (!token) {
      return;
    }

    const nextUser = await getCurrentUser(token);
    const nextUserDetails = {
      ...userDetails,
      user: nextUser,
    };

    await saveUserDetails(nextUserDetails);
    onUserDetailsChanged?.(nextUserDetails);
  };

  const handleAcceptInvitation = async (invitationId) => {
    try {
      await acceptTeamInvitation(token, invitationId);
      await refreshUser();
      await getMyTeams(token).catch(() => null);
      await loadInvitations();
      Alert.alert("Invitation accepted");
    } catch (error) {
      Alert.alert("Accept failed", error.message);
    }
  };

  const handleRejectInvitation = async (invitationId) => {
    try {
      await rejectTeamInvitation(token, invitationId);
      await loadInvitations();
      Alert.alert("Invitation rejected");
    } catch (error) {
      Alert.alert("Reject failed", error.message);
    }
  };

  useEffect(() => {
    if (teamPanel === "invitations") {
      loadInvitations();
    }
  }, [token]);

  const handleCopyAppId = async () => {
    if (appId === "-") {
      Alert.alert("Missing App ID", "No App ID is available for this user.");
      return;
    }

    await Clipboard.setStringAsync(appId);
    Alert.alert("Copied", "App ID copied.");
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { marginTop: Math.max(insets.top, 26) }]}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <Pressable
            onPress={() => navigation.openDrawer()}
            style={styles.iconButton}
          >
            <Ionicons color={colors.textPrimary} name="menu" size={28} />
          </Pressable>
          <Text style={styles.topTitle}>Profile</Text>
          <Pressable onPress={onEditProfile} style={styles.iconButton}>
            <Ionicons
              color={colors.textPrimary}
              name="settings-outline"
              size={23}
            />
          </Pressable>
        </View>

        <View style={styles.hero}>
          <View style={styles.avatar}>
            {profileImage ? (
              <Image source={{ uri: profileImage }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>{getProfileInitials(user)}</Text>
            )}
          </View>
          <View style={styles.heroInfo}>
            <Text style={styles.name}>{fullName}</Text>
            <Text style={styles.role}>{role}</Text>
            <View style={styles.pillRow}>
              <Text style={styles.pill}>{role}</Text>
              <Text style={styles.pillGreen}>
                {capitalizeFirst(user.status)}
              </Text>
            </View>
            <View style={styles.appIdRow}>
              <Text style={styles.appId}>App ID: {appId}</Text>
              <Pressable onPress={handleCopyAppId} style={styles.copyButton}>
                <Text style={styles.copyText}>Copy</Text>
              </Pressable>
            </View>
          </View>
        </View>

        <AppButton onPress={onEditProfile} title="Edit Profile" />

        <View style={styles.grid}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Contact Information</Text>
            <Info label="Username" value={user.userName} />
            <Info label="Email" value={user.email} />
            <Info label="Phone" value={user.phone} />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Work Information</Text>
            <Info label="Designation" value={user.role} />
            <Info label="Position" value={user.position} />
            <Info label="Employee Code" value={user.employeeCode} />
            <Info label="Join Date" value={user.joinDate ? moment(user.joinDate).format("DD/MM/YYYY") : null} />
            <Info label="Territory" value={user.territory} />
            <Info label="Area" value={user.area} />
            {isManager
              ? <Info label="Teams Managed" value={String(teamsCount)} />
              : <Info label="Current Team" value={teamName} />
            }
            <Info label="Direct Manager" value={managerName} />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Teams & Invitations</Text>
            <View style={styles.segmentRow}>
              <Pressable
                onPress={() => showTeamPanel("teams")}
                style={[
                  styles.segmentButton,
                  teamPanel === "teams" && styles.segmentButtonActive,
                ]}
              >
                <Text
                  style={[
                    styles.segment,
                    teamPanel === "teams" && styles.segmentActiveText,
                  ]}
                >
                  My Teams
                </Text>
              </Pressable>
              <Pressable
                onPress={() => showTeamPanel("invitations")}
                style={[
                  styles.segmentButton,
                  teamPanel === "invitations" && styles.segmentButtonActive,
                ]}
              >
                <Text
                  style={[
                    styles.segment,
                    teamPanel === "invitations" && styles.segmentActiveText,
                  ]}
                >
                  Invitations
                </Text>
                <Text style={styles.invitationBadge}>
                  {invitations.length || capitalizeFirst(activeInvitations)}
                </Text>
              </Pressable>
            </View>
            <View style={styles.teamPanelFrame}>
              {teamPanel === "teams" ? (
                <Animated.View
                  style={[
                    styles.teamPanel,
                    {
                      opacity: teamPanelProgress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [1, 0],
                      }),
                      transform: [
                        {
                          translateX: teamPanelProgress.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, -28],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  <Text style={styles.teamName}>
                    {capitalizeFirst(teamName)}
                  </Text>
                  <Text style={styles.muted}>
                    {capitalizeFirst(
                      user.team?.region || user.teamRegion || user.region,
                    )}
                  </Text>
                  <Text style={styles.muted}>
                    Members:{" "}
                    {capitalizeFirst(
                      user.team?.membersCount || user.teamMembersCount,
                    )}
                  </Text>
                  <Text style={styles.muted}>
                    Manager: {capitalizeFirst(managerName)}
                  </Text>
                </Animated.View>
              ) : (
                <Animated.View
                  style={[
                    styles.teamPanel,
                    {
                      opacity: teamPanelProgress,
                      transform: [
                        {
                          translateX: teamPanelProgress.interpolate({
                            inputRange: [0, 1],
                            outputRange: [28, 0],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  <AppButton
                    disabled={invitationsLoading}
                    onPress={loadInvitations}
                    title={
                      invitationsLoading ? "Loading..." : "Refresh Invitations"
                    }
                    variant="outline"
                  />
                  <ScrollView
                    contentContainerStyle={styles.invitationListContent}
                    nestedScrollEnabled
                    showsVerticalScrollIndicator={false}
                    style={styles.invitationList}
                  >
                    {invitations.map((invitation) => (
                      <View key={invitation._id} style={styles.invitationCard}>
                        <Text style={styles.infoLabel}>Team</Text>
                        <Text style={styles.teamName}>
                          {capitalizeFirst(
                            invitation.team?.name || invitation.teamId,
                          )}
                        </Text>
                        <Text style={styles.infoLabel}>Message</Text>
                        <Text style={styles.muted}>
                          {capitalizeFirst(invitation.message || "No message")}
                        </Text>
                        <View style={styles.invitationActions}>
                          <AppButton
                            onPress={() =>
                              handleAcceptInvitation(invitation._id)
                            }
                            title="Accept"
                          />
                          <AppButton
                            onPress={() =>
                              handleRejectInvitation(invitation._id)
                            }
                            title="Reject"
                            variant="outline"
                          />
                        </View>
                      </View>
                    ))}
                    {!invitations.length && !invitationsLoading ? (
                      <Text style={styles.muted}>No pending invitations.</Text>
                    ) : null}
                  </ScrollView>
                </Animated.View>
              )}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Security & Session</Text>
            <Info
              label="Last Login"
              value={formatProfileDate(user.lastLoginAt || user.lastLogin)}
            />
            <Info
              label="Last Activity"
              value={formatProfileDate(
                user.lastActivityAt || user.lastActivity,
              )}
            />
          </View>
        </View>

        <AppButton onPress={onLogout} title="Log Out" variant="outline" />
        <View style={styles.deleteButton}>
          <Text style={styles.deleteText}>Delete Account</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Info({ label, value }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{capitalizeFirst(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.backgroundColor,
    flex: 1,
  },
  container: {
    backgroundColor: colors.backgroundColor,
    gap: 14,
    padding: 18,
  },
  topBar: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  topTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(18),
    fontWeight: "900",
  },
  iconButton: {
    alignItems: "center",
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  hero: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    flexDirection: "row",
    gap: 14,
    minHeight: 150,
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
  heroInfo: {
    flex: 1,
    gap: 7,
  },
  name: {
    color: colors.white,
    fontSize: scaleFont(22),
    fontWeight: "900",
  },
  role: {
    color: colors.white,
    fontSize: scaleFont(14),
    fontWeight: "700",
  },
  pillRow: {
    flexDirection: "row",
    gap: 8,
  },
  pill: {
    backgroundColor: "#7da6ff",
    borderRadius: 12,
    color: colors.white,
    fontSize: scaleFont(11),
    fontWeight: "900",
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pillGreen: {
    backgroundColor: colors.success,
    borderRadius: 12,
    color: colors.white,
    fontSize: scaleFont(11),
    fontWeight: "900",
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  appIdRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  appId: {
    color: colors.white,
    fontSize: scaleFont(12),
    fontWeight: "900",
  },
  copyButton: {
    backgroundColor: "#ffffff25",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  copyText: {
    color: colors.white,
    fontSize: scaleFont(11),
    fontWeight: "900",
  },
  grid: {
    gap: 12,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
    padding: 16,
  },
  cardTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(14),
    fontWeight: "900",
  },
  infoRow: {
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
  },
  infoLabel: {
    color: colors.textSecondary,
    flex: 1,
    fontSize: scaleFont(12),
    fontWeight: "700",
  },
  infoValue: {
    color: colors.textPrimary,
    flex: 1.4,
    fontSize: scaleFont(12),
    fontWeight: "800",
    textAlign: "right",
  },
  segmentRow: {
    backgroundColor: colors.surfaceSoft,
    borderRadius: 8,
    flexDirection: "row",
    padding: 4,
  },
  segmentButtonActive: {
    backgroundColor: colors.primary,
    borderRadius: 7,
  },
  segmentActiveText: {
    color: colors.white,
  },
  segment: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: "900",
    textAlign: "center",
  },
  segmentButton: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    paddingVertical: 9,
  },
  invitationBadge: {
    backgroundColor: colors.danger,
    borderRadius: 9,
    color: colors.white,
    fontSize: scaleFont(10),
    fontWeight: "900",
    minWidth: 18,
    overflow: "hidden",
    textAlign: "center",
  },
  teamName: {
    color: colors.textPrimary,
    fontSize: scaleFont(15),
    fontWeight: "900",
  },
  muted: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
  },
  teamPanelFrame: {
    height: 300,
    overflow: "hidden",
  },
  teamPanel: {
    gap: 10,
    height: "100%",
  },
  invitationList: {
    flex: 1,
  },
  invitationListContent: {
    gap: 10,
    paddingBottom: 2,
  },
  invitationCard: {
    backgroundColor: colors.surfaceSoft,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8,
    padding: 12,
  },
  invitationActions: {
    gap: 8,
    marginTop: 4,
  },
  deleteButton: {
    alignItems: "center",
    borderColor: colors.danger,
    borderRadius: 12,
    borderWidth: 1,
    minHeight: 52,
    justifyContent: "center",
  },
  deleteText: {
    color: colors.danger,
    fontSize: scaleFont(15),
    fontWeight: "900",
  },
});
