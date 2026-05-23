import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { getTeamInvitations } from '../../store/teamInvitations/teamInvitationActions';
import { getLine, getLines } from '../../store/teams/teamActions';
import { asList, getInitials, getLineLogo, getLineName } from '../teams/teamUtils';

const getInvitationLineLabel = (invitation) =>
  invitation.lineName ||
  invitation.line?.lineName ||
  invitation.line?.name ||
  invitation.lineId ||
  'Assigned line';


export default function LinesScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const user = userDetails?.user || {};
  const canCreateLines = canManageStructure(userDetails?.user);
  const [lines, setLines] = useState([]);
  const [pendingInvitations, setPendingInvitations] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);

  const loadLines = useCallback(async () => {
    if (!token) {
      return;
    }

    try {
      setLoading(true);
      if (canCreateLines) {
        const result = await getLines(token);
        setLines(asList(result, ['lines']));
        setPendingInvitations([]);
        return;
      }

      const invitationsResult = await getTeamInvitations(token, { status: 'pending' }).catch(() => null);
      const nextInvitations = asList(invitationsResult, ['invitations']).filter(
        (invitation) => (invitation.status || 'pending') === 'pending',
      );

      let nextLines = [];
      if (user.lineId) {
        try {
          const lineResult = await getLine(token, user.lineId);
          const line = lineResult?.data?.line || lineResult?.data || lineResult || {};
          if (line.lineId || line.lineName || line._id) {
            const membersArr = Array.isArray(line.members) ? line.members : [];
            nextLines = [{
              ...line,
              numberOfMembers: membersArr.length > 0 ? membersArr.length : (line.numberOfMembers ?? 0),
            }];
          } else {
            nextLines = [{ lineId: user.lineId, lineName: user.lineName || user.lineId }];
          }
        } catch {
          nextLines = [{ lineId: user.lineId, lineName: user.lineName || user.lineId }];
        }
      }

      setLines(nextLines);
      setPendingInvitations(nextInvitations);
    } catch (error) {
      Alert.alert('Lines failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [canCreateLines, navigation, token, user]);

  useFocusEffect(useCallback(() => {
    loadLines();
  }, [loadLines]));

  const visibleLines = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    if (!normalized) {
      return lines;
    }

    return lines.filter((line) =>
      [line.lineName, line.description, line.lineId]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(normalized),
    );
  }, [lines, query]);

  const totals = useMemo(
    () =>
      lines.reduce(
        (summary, line) => ({
          members: summary.members + Number(line.numberOfMembers || 0),
          active: summary.active + (line.status === 'inactive' || line.isActive === false ? 0 : 1),
        }),
        { members: 0, active: 0 },
      ),
    [lines],
  );

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <FlatList
        contentContainerStyle={styles.container}
        data={visibleLines}
        keyExtractor={(item) => item.lineId || item._id || item.id || item.lineName}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Pressable onPress={() => navigation.openDrawer()} style={styles.iconButton}>
                <Ionicons color={colors.textPrimary} name="menu" size={28} />
              </Pressable>
              <View style={styles.headerCopy}>
                <Text style={styles.title}>{canCreateLines ? 'Lines' : 'My Line'}</Text>
                <Text style={styles.subtitle}>
                  {canCreateLines ? 'View and manage all product lines' : 'Your assigned product line'}
                </Text>
              </View>
              <Pressable style={styles.iconButton}>
                <Ionicons color={colors.textPrimary} name="search" size={28} />
              </Pressable>
              {canCreateLines ? (
                <>
                  <Pressable style={styles.filterButton}>
                    <Ionicons color={colors.primary} name="filter" size={22} />
                  </Pressable>
                  <AppButton
                    onPress={() => navigation.navigate('CreateLine')}
                    title="+  Add Line"
                    style={styles.addButton}
                  />
                </>
              ) : null}
            </View>

            {canCreateLines && lines.length ? (
              <>
                <View style={styles.searchBox}>
                  <Ionicons color={colors.textMuted} name="search" size={19} />
                  <TextInput
                    onChangeText={setQuery}
                    placeholder="Search lines..."
                    placeholderTextColor={colors.textMuted}
                    style={styles.searchInput}
                    value={query}
                  />
                </View>

                <View style={styles.summaryCard}>
                  <Metric icon="layers-outline" label="Total Lines" value={lines.length} />
                  <Metric icon="person-outline" label="Total Members" value={totals.members} purple />
                  <Metric icon="checkmark-circle-outline" label="Active Lines" value={totals.active} green />
                </View>
              </>
            ) : null}

            {!canCreateLines && pendingInvitations.length ? (
              <View style={styles.invitationSection}>
                <Text style={styles.sectionTitle}>Pending Line Invitations</Text>
                {pendingInvitations.map((invitation) => {
                  const invitationId = invitation._id || invitation.id;
                  const team = invitation.team || {};

                  return (
                    <View key={invitationId} style={styles.invitationCard}>
                      <View style={styles.invitationIcon}>
                        <MaterialCommunityIcons color={colors.primary} name="email-fast-outline" size={24} />
                      </View>
                      <View style={styles.invitationText}>
                        <Text style={styles.invitationTitle}>
                          {team.teamName || team.name || invitation.teamName || 'Team invitation'}
                        </Text>
                        <Text style={styles.invitationMeta}>Line: {getInvitationLineLabel(invitation)}</Text>
                        <Text style={styles.invitationMeta}>
                          Manager: {invitation.manager?.fullName || invitation.managerName || team.manager?.fullName || 'Manager'}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => navigation.navigate('TeamInvitations', { invitationId })}
                        style={styles.reviewButton}
                      >
                        <Text style={styles.reviewText}>Review</Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </>
        }
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadLines} />}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => navigation.navigate('LineDetail', { line: item })}
            style={styles.lineCard}
          >
            <LineLogo line={item} />
            <View style={styles.lineInfo}>
              <Text style={styles.lineName}>{getLineName(item)}</Text>
              <Text style={styles.lineDescription} numberOfLines={2}>
                {item.description || 'Product line'}
              </Text>
            </View>
            <View style={styles.lineStats}>
              <Text style={styles.statLabel}>Members</Text>
              <Text style={styles.statValue}>{item.numberOfMembers || 0}</Text>
            </View>
            <Text style={item.status === 'inactive' || item.isActive === false ? styles.inactivePill : styles.activePill}>
              {item.status === 'inactive' || item.isActive === false ? 'Inactive' : 'Active'}
            </Text>
            <Ionicons color={colors.textPrimary} name="chevron-forward" size={24} />
          </Pressable>
        )}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No line yet</Text>
              <Text style={styles.emptyText}>
                {pendingInvitations.length
                  ? 'Review your pending invitations above to join a line.'
                  : 'You are not assigned to a line yet.'}
              </Text>
            </View>
          ) : null
        }
        ListFooterComponent={
          !canCreateLines && !lines.length ? null :
          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Showing {visibleLines.length} of {lines.length} lines</Text>
            <Text style={styles.sortText}>Sort by: Line Name (A-Z)</Text>
          </View>
        }
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

function Metric({ green, icon, label, purple, value }) {
  return (
    <View style={styles.metric}>
      <View style={[styles.metricIcon, purple && styles.metricPurple, green && styles.metricGreen]}>
        <Ionicons color={green ? colors.success : purple ? colors.secondary : colors.primary} name={icon} size={24} />
      </View>
      <View>
        <Text style={styles.metricLabel}>{label}</Text>
        <Text style={styles.metricValue}>{value}</Text>
      </View>
    </View>
  );
}

function LineLogo({ line }) {
  const logo = getLineLogo(line);

  return logo ? (
    <Image source={{ uri: logo }} style={styles.logo} />
  ) : (
    <View style={styles.logo}>
      <MaterialCommunityIcons color={colors.primary} name="layers-triple-outline" size={28} />
      <Text style={styles.logoText}>{getInitials(getLineName(line))}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: colors.backgroundColor,
    flex: 1,
  },
  container: {
    gap: 12,
    padding: 16,
    paddingBottom: 34,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  iconButton: {
    alignItems: 'center',
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  headerCopy: {
    flex: 1,
  },
  title: {
    color: colors.textPrimary,
    fontSize: scaleFont(24),
    fontWeight: '900',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: scaleFont(13),
    marginTop: 4,
  },
  filterButton: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  addButton: {
    minHeight: 44,
    width: 118,
  },
  searchBox: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  searchInput: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(13),
  },
  summaryCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    padding: 16,
  },
  metric: {
    alignItems: 'center',
    flexBasis: '46%',
    flexDirection: 'row',
    gap: 10,
  },
  metricIcon: {
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: 12,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  metricPurple: {
    backgroundColor: '#efe9ff',
  },
  metricGreen: {
    backgroundColor: '#dff8ec',
  },
  metricLabel: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
    fontWeight: '800',
  },
  metricValue: {
    color: colors.textPrimary,
    fontSize: scaleFont(24),
    fontWeight: '900',
  },
  lineCard: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    padding: 12,
  },
  logo: {
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: 30,
    height: 60,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 60,
  },
  logoText: {
    color: colors.primary,
    fontSize: scaleFont(10),
    fontWeight: '900',
    marginTop: 2,
  },
  lineInfo: {
    flex: 1,
    gap: 4,
  },
  lineName: {
    color: colors.textPrimary,
    fontSize: scaleFont(16),
    fontWeight: '900',
  },
  lineDescription: {
    color: colors.textSecondary,
    fontSize: scaleFont(13),
    lineHeight: 18,
  },
  lineStats: {
    minWidth: 54,
  },
  statLabel: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
  },
  statValue: {
    color: colors.textPrimary,
    fontSize: scaleFont(18),
    fontWeight: '900',
    marginTop: 5,
  },
  divider: {
    backgroundColor: colors.border,
    height: 56,
    width: 1,
  },
  activePill: {
    backgroundColor: '#dff8ec',
    borderRadius: 6,
    color: '#087a45',
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  inactivePill: {
    backgroundColor: '#f0f2f7',
    borderRadius: 6,
    color: colors.textPrimary,
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  invitationSection: {
    gap: 10,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(15),
    fontWeight: '900',
  },
  invitationCard: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    padding: 12,
  },
  invitationIcon: {
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  invitationText: {
    flex: 1,
    gap: 3,
  },
  invitationTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(14),
    fontWeight: '900',
  },
  invitationMeta: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
  },
  reviewButton: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  reviewText: {
    color: colors.white,
    fontSize: scaleFont(12),
    fontWeight: '900',
  },
  emptyCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
    padding: 18,
  },
  emptyTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(16),
    fontWeight: '900',
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: scaleFont(13),
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  footerText: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: '700',
  },
  sortText: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: '800',
  },
});
