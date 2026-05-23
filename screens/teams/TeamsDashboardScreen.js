import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { getMyTeams, getTeamMembers } from '../../store/teams/teamActions';
import {
  asList,
  getInitials,
  getMemberCount,
  getTeamId,
  getTeamLineName,
  getTeamLogo,
  getTeamName,
} from './teamUtils';

const filterOptions = [
  { label: 'Line: All', value: 'line' },
  { label: 'Status: All', value: 'status' },
  { label: 'Visibility: All', value: 'visibility' },
];

export default function TeamsDashboardScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const canCreateTeams = canManageStructure(userDetails?.user);
  const [teams, setTeams] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);

  const loadTeams = useCallback(async () => {
    if (!token) {
      return;
    }

    try {
      setLoading(true);
      const result = await getMyTeams(token);
      const teamList = asList(result, ['teams', 'myTeams']);
      const teamsWithCounts = await Promise.all(
        teamList.map(async (team) => {
          const currentCount = getMemberCount(team);

          if (currentCount > 0 || Array.isArray(team.members)) {
            return team;
          }

          const teamId = getTeamId(team);

          if (!teamId) {
            return { ...team, numberOfMembers: 0 };
          }

          try {
            const membersResult = await getTeamMembers(token, teamId);
            const members = asList(membersResult, ['members']);
            return { ...team, numberOfMembers: members.length };
          } catch {
            return { ...team, numberOfMembers: 0 };
          }
        }),
      );

      setTeams(teamsWithCounts);

      if (!canCreateTeams) {
        const teamId = getTeamId(teamsWithCounts[0]);

        if (teamId) {
          navigation.navigate('TeamDetail', { teamId });
        }
      }
    } catch (error) {
      Alert.alert('Teams failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [canCreateTeams, navigation, token]);

  useEffect(() => {
    loadTeams();
  }, [loadTeams]);

  const visibleTeams = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    if (!normalizedQuery) {
      return teams;
    }

    return teams.filter((team) => {
      const haystack = [
        getTeamName(team),
        team.description,
        team.territory,
        team.area,
        getTeamLineName(team),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(normalizedQuery);
    });
  }, [query, teams]);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadTeams} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable onPress={() => navigation.openDrawer()} style={styles.iconButton}>
            <Ionicons color={colors.textPrimary} name="menu" size={26} />
          </Pressable>
          <View style={styles.headerCopy}>
            <Text style={styles.title}>Teams</Text>
            <Text style={styles.subtitle}>Manage your teams and drive performance</Text>
          </View>
          <Pressable
            onPress={() => navigation.navigate('TeamInvitations')}
            style={styles.iconButton}
          >
            <Ionicons color={colors.textPrimary} name="notifications-outline" size={23} />
          </Pressable>
        </View>

        {canCreateTeams ? (
          <AppButton
            onPress={() => navigation.navigate('CreateTeam')}
            title="+  Create Team"
            style={styles.createButton}
          />
        ) : null}

        {canCreateTeams || teams.length ? (
          <>
            <View style={styles.searchRow}>
              <View style={styles.searchBox}>
                <Ionicons color={colors.textMuted} name="search" size={20} />
                <TextInput
                  onChangeText={setQuery}
                  placeholder="Search teams..."
                  placeholderTextColor={colors.textMuted}
                  style={styles.searchInput}
                  value={query}
                />
              </View>
              <Pressable style={styles.filterIcon}>
                <Ionicons color={colors.textPrimary} name="filter" size={20} />
              </Pressable>
            </View>

            <View style={styles.filterRow}>
              {filterOptions.map((option) => (
                <Pressable key={option.value} style={styles.filterChip}>
                  <Text style={styles.filterText}>{option.label}</Text>
                  <Ionicons color={colors.textPrimary} name="chevron-down" size={14} />
                </Pressable>
              ))}
            </View>
          </>
        ) : null}

        {visibleTeams.map((team) => {
          const teamId = getTeamId(team);
          const teamLogo = getTeamLogo(team);

          return (
          <Pressable
            key={teamId || getTeamName(team)}
            onPress={() => navigation.navigate('TeamDetail', { teamId })}
            style={styles.teamCard}
          >
            {teamLogo ? (
              <Image source={{ uri: teamLogo }} style={styles.teamLogo} />
            ) : (
              <View style={[styles.teamLogo, { backgroundColor: team.color || colors.primaryDark }]}>
                <Text style={styles.teamLogoText}>{getInitials(getTeamName(team))}</Text>
              </View>
            )}
            <View style={styles.teamBody}>
              <View style={styles.teamTopRow}>
                <Text style={styles.teamName}>{getTeamName(team)}</Text>
                <Text style={styles.activePill}>{team.isActive === false ? 'Inactive' : 'Active'}</Text>
              </View>
              <Text style={styles.teamDescription} numberOfLines={2}>
                {team.description || 'No description'}
              </Text>
              <View style={styles.metaRow}>
                <View style={styles.metaItem}>
                  <MaterialCommunityIcons color={colors.textPrimary} name="heart-pulse" size={15} />
                  <Text style={styles.metaText} numberOfLines={1}>
                    {getTeamLineName(team)}
                  </Text>
                </View>
                <Text style={styles.memberCount}>{getMemberCount(team)} members</Text>
              </View>
            </View>
            <View style={styles.cardRight}>
              <Text style={team.visibility === 'public' ? styles.publicPill : styles.privatePill}>
                {team.visibility || (team.isPrivate === false ? 'Public' : 'Private')}
              </Text>
              <Ionicons color={colors.textPrimary} name="chevron-forward" size={19} />
            </View>
          </Pressable>
          );
        })}

        {!visibleTeams.length && !loading && (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No team yet</Text>
            <Text style={styles.emptyText}>
              {canCreateTeams
                ? 'Create your first team to start inviting representatives.'
                : 'You are not assigned to a team yet.'}
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: colors.backgroundColor,
    flex: 1,
  },
  container: {
    gap: 14,
    padding: 18,
    paddingBottom: 34,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  iconButton: {
    alignItems: 'center',
    height: 42,
    justifyContent: 'center',
    width: 42,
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
    fontSize: scaleFont(12),
    marginTop: 5,
  },
  createButton: {
    alignSelf: 'flex-start',
    minHeight: 44,
    width: 152,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
  },
  searchBox: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  searchInput: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(13),
  },
  filterIcon: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    width: 48,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    minHeight: 38,
  },
  filterText: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: '800',
  },
  teamCard: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    padding: 12,
  },
  teamLogo: {
    alignItems: 'center',
    borderRadius: 26,
    height: 52,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 52,
  },
  teamLogoText: {
    color: colors.white,
    fontSize: scaleFont(18),
    fontWeight: '900',
  },
  teamBody: {
    flex: 1,
    gap: 7,
  },
  teamTopRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
  },
  teamName: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(16),
    fontWeight: '900',
  },
  teamDescription: {
    color: colors.textSecondary,
    fontSize: scaleFont(13),
    lineHeight: 18,
  },
  metaRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metaItem: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 5,
    flex: 1,
    minWidth: 0,
  },
  metaText: {
    color: colors.textPrimary,
    flexShrink: 1,
    fontSize: scaleFont(12),
    fontWeight: '700',
  },
  memberCount: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: '800',
    marginLeft: 8,
  },
  cardRight: {
    alignItems: 'flex-end',
    gap: 24,
  },
  activePill: {
    backgroundColor: '#dff8ec',
    borderRadius: 6,
    color: '#087a45',
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  privatePill: {
    backgroundColor: '#eee8ff',
    borderRadius: 6,
    color: colors.secondary,
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 5,
    textTransform: 'capitalize',
  },
  publicPill: {
    backgroundColor: '#dff4ff',
    borderRadius: 6,
    color: colors.primaryDark,
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 5,
    textTransform: 'capitalize',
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
});
