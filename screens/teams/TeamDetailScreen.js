import { useCallback, useEffect, useState } from "react";
import {
  Alert,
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
import { scaleFont } from "../../constants/globalWidth";
import { getDisplayName, getProfilePicture } from "../../constants/profile";
import { canManageStructure } from "../../constants/roles";
import { navigateBack } from "../../navigation/navigationUtils";
import {
  deleteTeam,
  getTeam,
  getTeamHierarchy,
  getTeamMembers,
  getTeamPermissions,
  getTeamReports,
  removeTeamMember,
} from "../../store/teams/teamActions";
import {
  asList,
  formatDate,
  getInitials,
  getMemberCount,
  getTeamLineName,
  getTeamLogo,
  getTeamName,
  getTeamFromResult,
} from "./teamUtils";

const tabs = ["Overview", "Members", "Reports"];

export default function TeamDetailScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const canEditTeams = canManageStructure(userDetails?.user);
  const teamId = route.params?.teamId;
  const [team, setTeam] = useState({});
  const [activeTab, setActiveTab] = useState("Overview");
  const [loading, setLoading] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const [extraData, setExtraData] = useState({
    members: [],
    reports: [],
    hierarchy: null,
    permissions: [],
  });

  const loadTeam = useCallback(async () => {
    if (!token || !teamId) {
      return;
    }

    try {
      setLoading(true);
      const [
        teamResult,
        membersResult,
        reportsResult,
        hierarchyResult,
        permissionsResult,
      ] = await Promise.all([
        getTeam(token, teamId),
        getTeamMembers(token, teamId).catch(() => null),
        getTeamReports(token, teamId).catch(() => null),
        getTeamHierarchy(token, teamId).catch(() => null),
        getTeamPermissions(token, teamId).catch(() => null),
      ]);

      setTeam(getTeamFromResult(teamResult));
      setExtraData({
        members: asList(membersResult, ["members"]),
        reports: asList(reportsResult, ["reports"]),
        hierarchy: hierarchyResult?.data || hierarchyResult?.hierarchy || null,
        permissions: asList(permissionsResult, ["permissions"]),
      });
    } catch (error) {
      Alert.alert("Team failed", error.message);
    } finally {
      setLoading(false);
    }
  }, [teamId, token]);

  useEffect(() => {
    loadTeam();
  }, [loadTeam]);

  const handleDeleteTeam = () => {
    Alert.alert(
      "Delete Team",
      `Are you sure you want to delete "${getTeamName(team)}"?\n\nThis will remove all pending invitations and clear team assignments from all members.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteTeam(token, teamId);
              navigation.navigate("Teams");
            } catch (error) {
              Alert.alert("Cannot delete team", error.message);
            }
          },
        },
      ],
    );
  };

  const handleRemoveMember = (member) => {
    const name = member.fullName || member.displayName || member.name || "this member";
    Alert.alert(
      "Remove Member",
      `Remove ${name} from "${getTeamName(team)}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            const userId = member._id || member.id;
            try {
              setRemovingId(userId);
              await removeTeamMember(token, teamId, userId);
              setExtraData((prev) => ({
                ...prev,
                members: prev.members.filter((m) => (m._id || m.id) !== userId),
              }));
            } catch (error) {
              Alert.alert("Remove failed", error.message);
            } finally {
              setRemovingId(null);
            }
          },
        },
      ],
    );
  };

  const members = (extraData.members.length
    ? extraData.members
    : Array.isArray(team.members)
      ? team.members
      : []
  ).slice().sort((a, b) => {
    const activeA = isMemberActive(a) ? 0 : 1;
    const activeB = isMemberActive(b) ? 0 : 1;
    if (activeA !== activeB) {
      return activeA - activeB;
    }
    return getMemberJoinedTime(a) - getMemberJoinedTime(b);
  });

  const renderTabContent = () => {
    if (activeTab === "Overview") {
      return (
        <View style={styles.panel}>
          <InfoLine
            label="Description"
            value={team.description || team.teamDescription || "No description"}
          />
          <InfoLine
            label="Territory"
            value={team.territory || "No territory"}
          />
          <InfoLine label="Area" value={team.area || "No area"} />
          <InfoLine label="Lines" value={getTeamLineName(team)} />
          <InfoLine
            label="Hierarchy"
            value={extraData.hierarchy ? "Available" : "No hierarchy loaded"}
          />
        </View>
      );
    }

    if (activeTab === "Members") {
      return (
        <View style={styles.panel}>
          {members.map((member) => {
            const userId = member._id || member.id;
            return (
              <PersonRow
                key={userId || member.appId}
                canRemove={canEditTeams}
                onPress={() => navigation.navigate("TeamMemberDetail", {
                  managerName: getTeamManagerName(team),
                  member,
                  teamId,
                  teamName: getTeamName(team),
                })}
                onRemove={() => handleRemoveMember(member)}
                person={member}
                removing={removingId === userId}
              />
            );
          })}
          {!members.length && (
            <Text style={styles.emptyText}>No members yet.</Text>
          )}
        </View>
      );
    }

    if (activeTab === "Reports") {
      return (
        <View style={styles.panel}>
          {extraData.reports.map((report) => (
            <InfoLine
              key={report._id || report.id || report.name}
              label={report.name || report.title || "Report"}
              value={report.status || formatDate(report.createdAt)}
            />
          ))}
          {!extraData.reports.length && (
            <Text style={styles.emptyText}>No reports loaded.</Text>
          )}
        </View>
      );
    }

    return null;
  };

  return (
    <SafeAreaView
      style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadTeam} />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable
            onPress={() => navigateBack(navigation, "Teams")}
            style={styles.headerIcon}
          >
            <Ionicons
              color={colors.textPrimary}
              name="chevron-back"
              size={27}
            />
          </Pressable>
          <Text style={styles.title}>{getTeamName(team) || "Team Detail"}</Text>
          {canEditTeams ? (
            <Pressable
              onPress={() => navigation.navigate("CreateTeam", { teamId })}
              style={styles.headerIcon}
            >
              <Ionicons
                color={colors.textPrimary}
                name="ellipsis-horizontal"
                size={24}
              />
            </Pressable>
          ) : (
            <View style={styles.headerIcon} />
          )}
        </View>

        <View style={styles.teamSummary}>
          {getTeamLogo(team) ? (
            <Image
              source={{ uri: getTeamLogo(team) }}
              style={styles.summaryLogo}
            />
          ) : (
            <View style={styles.summaryLogo}>
              <Text style={styles.summaryLogoText}>
                {getInitials(getTeamName(team))}
              </Text>
            </View>
          )}
          <View style={styles.summaryBody}>
            <View style={styles.summaryTop}>
              <Text style={styles.teamName}>{getTeamName(team)}</Text>
              <View style={styles.pills}>
                <Text style={styles.activePill}>
                  {team.isActive === false ? "Inactive" : "Active"}
                </Text>
                <Text style={styles.privatePill}>
                  {team.visibility || "Private"}
                </Text>
              </View>
            </View>
            <Text style={styles.summaryMeta} numberOfLines={2}>
              {team.description || team.teamDescription || "No description"}
            </Text>
            <Text style={[styles.summaryMeta, styles.memberSummary]}>
              {getMemberCount(team)} Members
            </Text>
          </View>
          <View style={styles.ownerRow}>
            {team.managerId?.profilePicture ? (
              <Image
                source={{ uri: team.managerId.profilePicture }}
                style={styles.managerAvatar}
              />
            ) : (
              <View style={styles.managerAvatar}>
                <Text style={styles.managerAvatarText}>
                  {getInitials(team.managerId?.fullName || "M")}
                </Text>
              </View>
            )}
            <View style={styles.ownerBox}>
              <Text style={styles.smallLabel}>Owner (Manager)</Text>
              <Text style={styles.ownerName}>
                {team.managerId?.fullName || "Manager"}
              </Text>
              <Text style={styles.ownerEmail}>
                {team.managerId?.email || "No email"}
              </Text>
              {team.managerId?.appId ? (
                <Text style={styles.ownerAppId}>{team.managerId.appId}</Text>
              ) : null}
            </View>
          </View>
        </View>

        {canEditTeams ? (
          <View style={styles.actionRow}>
            <Pressable
              onPress={() => navigation.navigate("CreateTeam", { teamId })}
              style={styles.editButton}
            >
              <Ionicons color={colors.primary} name="create-outline" size={18} />
              <Text style={styles.editButtonText}>Edit Team</Text>
            </Pressable>
            <Pressable onPress={handleDeleteTeam} style={styles.dangerButton}>
              <Ionicons color={colors.danger} name="trash-outline" size={18} />
              <Text style={styles.dangerButtonText}>Delete Team</Text>
            </Pressable>
          </View>
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabs}
        >
          {tabs.map((tab) => (
            <Pressable
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={styles.tab}
            >
              <Text
                style={
                  activeTab === tab ? styles.activeTabText : styles.tabText
                }
              >
                {tab}
              </Text>
              {activeTab === tab && <View style={styles.tabUnderline} />}
            </Pressable>
          ))}
        </ScrollView>

        {renderTabContent()}

        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Permissions</Text>
          {extraData.permissions.map((permission) => (
            <Text
              key={permission._id || permission.id || permission.name}
              style={styles.metaText}
            >
              {permission.name || permission.key || String(permission)}
            </Text>
          ))}
          {!extraData.permissions.length && (
            <Text style={styles.emptyText}>No permissions loaded.</Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function InfoLine({ label, value }) {
  return (
    <View style={styles.infoLine}>
      <Text style={styles.smallLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function PersonRow({ canRemove, onPress, onRemove, person, removing }) {
  const name = getDisplayName(person, "Representative");
  const appId = person.appId || person.repAppId || person.code || "No App ID";
  const avatar = getProfilePicture(person);
  const active = isMemberActive(person);
  const joinedDate = person.joinedAt || person.joinDate || person.createdAt || person.employmentStartDate;

  return (
    <Pressable onPress={onPress} style={styles.personRow}>
      {avatar ? (
        <Image source={{ uri: avatar }} style={styles.personAvatar} />
      ) : (
        <View style={styles.personAvatar}>
          <Text style={styles.personAvatarText}>{getInitials(name)}</Text>
        </View>
      )}
      <View style={styles.personText}>
        <Text style={styles.personName}>{name}</Text>
        <Text style={styles.personSub}>{appId}</Text>
        <Text style={styles.personJoined}>Joined {formatDate(joinedDate)}</Text>
      </View>
      <Text style={active ? styles.memberActivePill : styles.memberInactivePill}>
        {active ? "Active" : "Inactive"}
      </Text>
      {canRemove ? (
        <Pressable
          disabled={removing}
          onPress={onRemove}
          style={[styles.removeButton, removing && styles.removeButtonDisabled]}
        >
          <Text style={styles.removeButtonText}>{removing ? "…" : "Remove"}</Text>
        </Pressable>
      ) : null}
      <Ionicons color={colors.textMuted} name="chevron-forward" size={18} />
    </Pressable>
  );
}

function getMemberJoinedTime(member) {
  const value = member.joinedAt || member.joinDate || member.createdAt || member.employmentStartDate;
  const time = value ? new Date(value).getTime() : 0;
  return Number.isNaN(time) ? 0 : time;
}

function isMemberActive(member) {
  const status = String(member.status || member.employmentStatus || "").toLowerCase();
  if (member.isActive === false || member.active === false || member.disabled === true) return false;
  if (member.resignedAt || member.deactivatedAt || member.leftAt) return false;
  if (["inactive", "not active", "resigned", "terminated", "disabled"].includes(status)) return false;
  return true;
}

function getTeamManagerName(team = {}) {
  const manager = team.managerId || team.manager || team.owner;
  if (typeof manager === "string") {
    return team.managerName || manager;
  }

  return team.managerName || manager?.fullName || manager?.displayName || manager?.name || "Manager";
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: colors.backgroundColor,
    flex: 1,
  },
  container: {
    gap: 14,
    padding: 16,
    paddingBottom: 34,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  headerIcon: {
    alignItems: "center",
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  title: {
    color: colors.textPrimary,
    fontSize: scaleFont(18),
    fontWeight: "900",
  },
  teamSummary: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 12,
    padding: 12,
  },
  summaryLogo: {
    alignItems: "center",
    backgroundColor: colors.primaryDark,
    borderRadius: 28,
    height: 58,
    justifyContent: "center",
    width: 58,
  },
  summaryLogoText: {
    color: colors.white,
    fontSize: scaleFont(20),
    fontWeight: "900",
  },
  summaryBody: {
    position: "absolute",
    left: 84,
    right: 12,
    top: 14,
  },
  summaryTop: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  teamName: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(16),
    fontWeight: "900",
  },
  pills: {
    gap: 6,
  },
  activePill: {
    backgroundColor: "#dff8ec",
    borderRadius: 6,
    color: "#087a45",
    fontSize: scaleFont(11),
    fontWeight: "900",
    overflow: "hidden",
    paddingHorizontal: 8,
    paddingVertical: 5,
    textAlign: "center",
  },
  privatePill: {
    backgroundColor: "#eee8ff",
    borderRadius: 6,
    color: colors.secondary,
    fontSize: scaleFont(11),
    fontWeight: "900",
    overflow: "hidden",
    paddingHorizontal: 8,
    paddingVertical: 5,
    textAlign: "center",
    textTransform: "capitalize",
  },
  summaryMeta: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
    marginTop: 4,
  },
  memberSummary: {
    marginBottom: 12,
  },
  ownerRow: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: "row",
    gap: 12,
    marginTop: 30,
    paddingTop: 12,
  },
  ownerBox: {
    flex: 1,
    gap: 4,
  },
  smallLabel: {
    color: colors.textSecondary,
    fontSize: scaleFont(11),
    fontWeight: "800",
  },
  ownerName: {
    color: colors.textPrimary,
    fontSize: scaleFont(13),
    fontWeight: "900",
  },
  ownerEmail: {
    color: colors.textSecondary,
    fontSize: scaleFont(11),
  },
  ownerAppId: {
    color: colors.textMuted,
    fontSize: scaleFont(11),
    fontWeight: "700",
    marginTop: 2,
  },
  managerAvatar: {
    alignItems: "center",
    backgroundColor: colors.primaryDark,
    borderRadius: 22,
    height: 44,
    justifyContent: "center",
    overflow: "hidden",
    width: 44,
  },
  managerAvatarText: {
    color: colors.white,
    fontSize: scaleFont(14),
    fontWeight: "900",
  },
  tabs: {
    gap: 16,
  },
  tab: {
    alignItems: "center",
    flexDirection: "row",
    gap: 5,
    minHeight: 32,
  },
  tabText: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: "800",
  },
  activeTabText: {
    color: colors.primary,
    fontSize: scaleFont(12),
    fontWeight: "900",
  },
  tabUnderline: {
    backgroundColor: colors.primary,
    bottom: -5,
    height: 2,
    left: 0,
    position: "absolute",
    right: 0,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(16),
    fontWeight: "900",
  },
  metaText: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: "700",
  },
  panel: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 12,
    padding: 14,
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: scaleFont(13),
  },
  actionRow: {
    flexDirection: "row",
    gap: 12,
  },
  editButton: {
    alignItems: "center",
    borderColor: colors.primary,
    borderRadius: 8,
    borderWidth: 1.5,
    flex: 1,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    paddingVertical: 12,
  },
  editButtonText: {
    color: colors.primary,
    fontSize: scaleFont(14),
    fontWeight: "900",
  },
  dangerButton: {
    alignItems: "center",
    borderColor: colors.danger,
    borderRadius: 8,
    borderWidth: 1.5,
    flex: 1,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    paddingVertical: 12,
  },
  dangerButtonText: {
    color: colors.danger,
    fontSize: scaleFont(14),
    fontWeight: "900",
  },
  infoLine: {
    gap: 5,
  },
  infoValue: {
    color: colors.textPrimary,
    fontSize: scaleFont(13),
    fontWeight: "800",
  },
  personRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
  },
  personAvatar: {
    alignItems: "center",
    backgroundColor: colors.primaryDark,
    borderRadius: 22,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  personAvatarText: {
    color: colors.white,
    fontSize: scaleFont(13),
    fontWeight: "900",
  },
  personText: {
    flex: 1,
    gap: 3,
  },
  personName: {
    color: colors.textPrimary,
    fontSize: scaleFont(13),
    fontWeight: "900",
  },
  personSub: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
  },
  personJoined: {
    color: colors.textMuted,
    fontSize: scaleFont(11),
    fontWeight: "700",
  },
  memberActivePill: {
    backgroundColor: "#dff8ec",
    borderRadius: 6,
    color: "#087a45",
    fontSize: scaleFont(11),
    fontWeight: "900",
    overflow: "hidden",
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  memberInactivePill: {
    backgroundColor: "#fee2e2",
    borderRadius: 6,
    color: colors.danger,
    fontSize: scaleFont(11),
    fontWeight: "900",
    overflow: "hidden",
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  removeButton: {
    borderColor: colors.danger,
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  removeButtonDisabled: {
    opacity: 0.4,
  },
  removeButtonText: {
    color: colors.danger,
    fontSize: scaleFont(12),
    fontWeight: "900",
  },
});
