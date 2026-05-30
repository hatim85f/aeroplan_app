import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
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
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { listSalesTeamMembers } from '../../store/salesTeam/salesTeamActions';
import {
  asSalesTeamList,
  getManagerId,
  getManagerName,
  getSalesTeamAccountIds,
  getSalesTeamEmail,
  getSalesTeamMemberId,
  getSalesTeamMemberName,
  getSalesTeamPhone,
  getSalesTeamPosition,
  getTeamManagedIds,
  isSalesTeamActive,
} from './salesTeamUtils';

export default function SalesTeamListScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const canManage = canManageStructure(userDetails?.user);
  const [members, setMembers] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(canManage ? '' : 'active');
  const [position, setPosition] = useState('');
  const [loading, setLoading] = useState(false);

  const loadMembers = useCallback(async () => {
    if (!token) return;

    try {
      setLoading(true);
      const result = await listSalesTeamMembers(token, {
        page: 1,
        limit: 100,
        search: search.trim(),
        status: canManage ? status : 'active',
        ...(!canManage ? { isActive: true } : {}),
        position,
      });
      const list = asSalesTeamList(result);
      setMembers(canManage ? list : list.filter(isSalesTeamActive));
    } catch (error) {
      Alert.alert('Sales team failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [canManage, position, search, status, token]);

  useFocusEffect(useCallback(() => {
    loadMembers();
  }, [loadMembers]));

  const positions = useMemo(
    () => [...new Set(members.map(getSalesTeamPosition).filter(Boolean))],
    [members],
  );

  const hierarchyGroups = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    const matchesSearch = (member) => {
      if (!normalized) return true;
      return [
        getSalesTeamMemberName(member),
        getSalesTeamEmail(member),
        getSalesTeamPhone(member),
      ].join(' ').toLowerCase().includes(normalized);
    };
    const baseMembers = members.filter((member) => {
      if (status && (isSalesTeamActive(member) ? 'active' : 'inactive') !== status) return false;
      if (position && getSalesTeamPosition(member) !== position) return false;
      return true;
    });

    const byId = new Map(baseMembers.map((member) => [getSalesTeamMemberId(member), member]));
    const childrenByManager = new Map();

    baseMembers.forEach((member) => {
      const managerId = getManagerId(member);
      if (!managerId || !byId.has(managerId)) return;
      const children = childrenByManager.get(managerId) || [];
      children.push(member);
      childrenByManager.set(managerId, children);
    });

    baseMembers.forEach((member) => {
      const managerId = getSalesTeamMemberId(member);
      getTeamManagedIds(member).forEach((childId) => {
        const child = byId.get(childId);
        if (!child || childId === managerId) return;
        const children = childrenByManager.get(managerId) || [];
        if (!children.some((entry) => getSalesTeamMemberId(entry) === childId)) {
          children.push(child);
        }
        childrenByManager.set(managerId, children);
      });
    });

    const assignedChildIds = new Set();
    const managerRoots = baseMembers.filter((member) => {
      const memberId = getSalesTeamMemberId(member);
      return !getManagerId(member) || (childrenByManager.get(memberId) || []).length > 0;
    });

    const groups = managerRoots.map((manager) => {
      const managerId = getSalesTeamMemberId(manager);
      const children = (childrenByManager.get(managerId) || []).filter(
        (child) => getSalesTeamMemberId(child) !== managerId,
      );
      children.forEach((child) => assignedChildIds.add(getSalesTeamMemberId(child)));
      const managerMatches = matchesSearch(manager);
      const visibleChildren = managerMatches ? children : children.filter(matchesSearch);

      return {
        children: visibleChildren,
        manager,
        managerMatches,
      };
    }).filter((group) => group.managerMatches || group.children.length);

    baseMembers.forEach((member) => {
      const memberId = getSalesTeamMemberId(member);
      if (!memberId || assignedChildIds.has(memberId)) return;
      if (groups.some((group) => getSalesTeamMemberId(group.manager) === memberId)) return;
      if (!matchesSearch(member)) return;
      groups.push({ children: [], manager: member, managerMatches: true });
    });

    return groups;
  }, [members, position, search, status]);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <FlatList
        contentContainerStyle={styles.container}
        data={hierarchyGroups}
        keyExtractor={(item, index) => getSalesTeamMemberId(item.manager) || `${getSalesTeamMemberName(item.manager)}-${index}`}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Pressable onPress={() => navigation.openDrawer()} style={styles.iconButton}>
                <Ionicons color={colors.textPrimary} name="menu" size={27} />
              </Pressable>
              <View style={styles.headerCopy}>
                <Text style={styles.title}>Sales Team</Text>
                <Text style={styles.subtitle}>Manage salespeople linked to accounts</Text>
              </View>
              {canManage ? (
                <AppButton
                  onPress={() => navigation.navigate('SalesTeamForm')}
                  title="+ Add"
                  style={styles.addButton}
                />
              ) : null}
            </View>

            <View style={styles.searchBox}>
              <Ionicons color={colors.textMuted} name="search" size={19} />
              <TextInput
                onChangeText={setSearch}
                placeholder="Search by name, email or phone..."
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
                value={search}
              />
              {search ? (
                <Pressable onPress={() => setSearch('')}>
                  <Ionicons color={colors.textMuted} name="close-circle" size={19} />
                </Pressable>
              ) : null}
            </View>

            <View style={styles.filterWrap}>
              {canManage ? (
                <>
                  <FilterChip active={!status} label="All Status" onPress={() => setStatus('')} />
                  <FilterChip active={status === 'active'} label="Active" onPress={() => setStatus('active')} />
                  <FilterChip active={status === 'inactive'} label="Inactive" onPress={() => setStatus('inactive')} />
                </>
              ) : null}
              <FilterChip active={!position} label="All Positions" onPress={() => setPosition('')} />
              {positions.slice(0, 6).map((item) => (
                <FilterChip active={position === item} key={item} label={item} onPress={() => setPosition(item)} />
              ))}
            </View>
          </>
        }
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadMembers} />}
        renderItem={({ item }) => (
          <SalesHierarchyGroup
            group={item}
            salesTeam={members}
            onPressMember={(member) => navigation.navigate('SalesTeamDetails', { member, memberId: getSalesTeamMemberId(member) })}
          />
        )}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No sales team members found</Text>
              <Text style={styles.emptyText}>Add a salesperson or adjust filters.</Text>
            </View>
          ) : null
        }
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

function FilterChip({ active, label, onPress }) {
  return (
    <Pressable onPress={onPress} style={[styles.filterChip, active && styles.filterChipActive]}>
      <Text numberOfLines={1} style={[styles.filterText, active && styles.filterTextActive]}>{label}</Text>
    </Pressable>
  );
}

function SalesHierarchyGroup({ group, onPressMember, salesTeam }) {
  return (
    <View style={styles.hierarchyGroup}>
      <View style={styles.managerLabelRow}>
        <MaterialCommunityIcons color={colors.primary} name="account-tie" size={16} />
        <Text style={styles.managerLabel}>
          {group.children.length ? 'KAM / Manager' : 'Salesperson'}
        </Text>
        {group.children.length ? (
          <Text style={styles.teamCount}>{group.children.length} managed</Text>
        ) : null}
      </View>
      <SalesMemberCard
        member={group.manager}
        onPress={() => onPressMember(group.manager)}
        role="manager"
        salesTeam={salesTeam}
      />
      {group.children.length ? (
        <View style={styles.teamBranch}>
          {group.children.map((member) => (
            <View key={getSalesTeamMemberId(member) || getSalesTeamMemberName(member)} style={styles.childRow}>
              <View style={styles.branchLine} />
              <SalesMemberCard
                member={member}
                onPress={() => onPressMember(member)}
                role="child"
                salesTeam={salesTeam}
              />
            </View>
          ))}
        </View>
      ) : null}
      {!group.children.length && getManagerId(group.manager) ? (
        <Text style={styles.managerHint}>Reports to {getManagerName(group.manager, salesTeam)}</Text>
      ) : null}
    </View>
  );
}

function SalesMemberCard({ member, onPress, role, salesTeam }) {
  const active = isSalesTeamActive(member);
  const isChild = role === 'child';
  return (
    <Pressable onPress={onPress} style={[styles.card, isChild && styles.childCard]}>
      <View style={[styles.avatar, isChild && styles.childAvatar]}>
        <Text style={[styles.avatarText, isChild && styles.childAvatarText]}>{getSalesTeamMemberName(member).slice(0, 2).toUpperCase()}</Text>
      </View>
      <View style={styles.cardBody}>
        <View style={styles.cardTop}>
          <Text numberOfLines={1} style={styles.memberName}>{getSalesTeamMemberName(member)}</Text>
          <Text style={active ? styles.activePill : styles.inactivePill}>{active ? 'Active' : 'Inactive'}</Text>
        </View>
        <Text style={styles.position}>{getSalesTeamPosition(member)}</Text>
        <Text style={styles.metaText}>{getSalesTeamPhone(member) || '-'}</Text>
        <Text numberOfLines={1} style={styles.metaText}>{getSalesTeamEmail(member) || '-'}</Text>
        <View style={styles.cardStats}>
          <Text style={styles.statText}>Accounts {getSalesTeamAccountIds(member).length}</Text>
          <Text style={styles.statText}>Manager {getManagerName(member, salesTeam)}</Text>
        </View>
      </View>
      <Ionicons color={colors.textPrimary} name="chevron-forward" size={21} />
    </Pressable>
  );
}

const pillBase = {
  borderRadius: 7,
  fontSize: scaleFont(10),
  fontWeight: '900',
  overflow: 'hidden',
  paddingHorizontal: globalWidth('1.8%'),
  paddingVertical: globalWidth('1%'),
};

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', gap: globalWidth('3%') },
  iconButton: { alignItems: 'center', height: globalWidth('11.3%'), justifyContent: 'center', width: globalWidth('11.3%') },
  headerCopy: { flex: 1 },
  title: { color: colors.textPrimary, fontSize: scaleFont(22), fontWeight: '900' },
  subtitle: { color: colors.textSecondary, fontSize: scaleFont(12), marginTop: 3 },
  addButton: { borderRadius: 8, minHeight: globalWidth('10.8%'), width: globalWidth('24%') },
  searchBox: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('2%'), minHeight: globalWidth('12.3%'), paddingHorizontal: globalWidth('3%') },
  searchInput: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13) },
  filterWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: globalWidth('2%') },
  filterChip: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, maxWidth: globalWidth('45%'), paddingHorizontal: globalWidth('3%'), paddingVertical: globalWidth('2%') },
  filterChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800' },
  filterTextActive: { color: colors.white },
  hierarchyGroup: { gap: globalWidth('1.8%') },
  managerLabelRow: { alignItems: 'center', flexDirection: 'row', gap: globalWidth('1.5%'), paddingHorizontal: globalWidth('1%') },
  managerLabel: { color: colors.textSecondary, flex: 1, fontSize: scaleFont(11), fontWeight: '900', textTransform: 'uppercase' },
  teamCount: { backgroundColor: colors.primaryLight, borderRadius: 7, color: colors.primary, fontSize: scaleFont(10), fontWeight: '900', overflow: 'hidden', paddingHorizontal: globalWidth('1.8%'), paddingVertical: globalWidth('0.9%') },
  teamBranch: { borderLeftColor: colors.border, borderLeftWidth: 1.5, gap: globalWidth('2%'), marginLeft: globalWidth('6.5%'), paddingLeft: globalWidth('3%') },
  childRow: { flexDirection: 'row' },
  branchLine: { backgroundColor: colors.border, height: 1.5, marginLeft: -globalWidth('3%'), marginRight: globalWidth('2%'), marginTop: globalWidth('6.5%'), width: globalWidth('3%') },
  managerHint: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '700', paddingHorizontal: globalWidth('1%') },
  card: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('3%'), padding: globalWidth('3%') },
  childCard: { flex: 1 },
  avatar: { alignItems: 'center', backgroundColor: colors.primaryLight, borderRadius: 24, height: globalWidth('13%'), justifyContent: 'center', width: globalWidth('13%') },
  childAvatar: { backgroundColor: colors.surfaceSoft, height: globalWidth('11%'), width: globalWidth('11%') },
  avatarText: { color: colors.primary, fontSize: scaleFont(13), fontWeight: '900' },
  childAvatarText: { fontSize: scaleFont(12) },
  cardBody: { flex: 1, gap: 4 },
  cardTop: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  memberName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(15), fontWeight: '900' },
  position: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800' },
  metaText: { color: colors.textSecondary, fontSize: scaleFont(12) },
  cardStats: { flexDirection: 'row', gap: globalWidth('4%'), marginTop: 4 },
  statText: { color: colors.primary, fontSize: scaleFont(11), fontWeight: '900' },
  activePill: { ...pillBase, backgroundColor: '#dff8ec', color: '#087a45' },
  inactivePill: { ...pillBase, backgroundColor: '#fee2e2', color: colors.danger },
  emptyCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 8, padding: globalWidth('4.6%') },
  emptyTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13) },
});
