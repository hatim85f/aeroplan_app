import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Linking,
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

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { navigateBack } from '../../navigation/navigationUtils';
import {
  deleteSalesTeamMember,
  getSalesTeamMemberById,
  listSalesTeamMembers,
  updateSalesTeamMemberStatus,
} from '../../store/salesTeam/salesTeamActions';
import {
  asSalesTeamList,
  getManagerName,
  getSalesTeamAccountLabel,
  getSalesTeamAccounts,
  getSalesTeamEmail,
  getSalesTeamMemberFromResult,
  getSalesTeamMemberId,
  getSalesTeamMemberName,
  getSalesTeamPhone,
  getSalesTeamPosition,
  getTeamManagedIds,
  isSalesTeamActive,
} from './salesTeamUtils';

export default function SalesTeamDetailsScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const canManage = canManageStructure(userDetails?.user);
  const initialMember = route?.params?.member || {};
  const memberId = route?.params?.memberId || getSalesTeamMemberId(initialMember);
  const [member, setMember] = useState(initialMember);
  const [salesTeam, setSalesTeam] = useState([]);
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);

  const loadMember = useCallback(async () => {
    if (!token || !memberId) return;

    try {
      setLoading(true);
      const [memberResult, teamResult] = await Promise.all([
        getSalesTeamMemberById(token, memberId),
        listSalesTeamMembers(token, { page: 1, limit: 500 }).catch(() => null),
      ]);
      setMember(getSalesTeamMemberFromResult(memberResult));
      setSalesTeam(asSalesTeamList(teamResult));
    } catch (error) {
      Alert.alert('Salesperson failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [memberId, token]);

  useEffect(() => {
    loadMember();
  }, [loadMember]);

  const active = isSalesTeamActive(member);

  const handleStatusToggle = async () => {
    const nextActive = !active;
    try {
      setUpdating(true);
      await updateSalesTeamMemberStatus(token, memberId, {
        status: nextActive ? 'active' : 'inactive',
        isActive: nextActive,
      });
      setMember((current) => ({ ...current, status: nextActive ? 'active' : 'inactive', isActive: nextActive }));
      Alert.alert('Salesperson updated', `Salesperson is now ${nextActive ? 'active' : 'inactive'}.`);
    } catch (error) {
      Alert.alert('Status update failed', error.message);
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = () => {
    Alert.alert('Delete Salesperson', `Delete "${getSalesTeamMemberName(member)}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            setUpdating(true);
            await deleteSalesTeamMember(token, memberId);
            Alert.alert('Salesperson deleted');
            navigation.navigate('SalesTeam');
          } catch (error) {
            Alert.alert('Delete failed', error.message);
          } finally {
            setUpdating(false);
          }
        },
      },
    ]);
  };

  const managedIds = getTeamManagedIds(member);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadMember} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable onPress={() => navigateBack(navigation, 'SalesTeam')} style={styles.headerIcon}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={28} />
          </Pressable>
          <Text style={styles.title}>Salesperson Details</Text>
          {canManage ? (
            <Pressable onPress={() => navigation.navigate('SalesTeamForm', { member, memberId })} style={styles.headerIcon}>
              <Ionicons color={colors.primary} name="create-outline" size={23} />
            </Pressable>
          ) : <View style={styles.headerIcon} />}
        </View>

        <View style={styles.heroCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getSalesTeamMemberName(member).slice(0, 2).toUpperCase()}</Text>
          </View>
          <View style={styles.heroCopy}>
            <View style={styles.heroTop}>
              <Text style={styles.memberName}>{getSalesTeamMemberName(member)}</Text>
              <Text style={active ? styles.activePill : styles.inactivePill}>{active ? 'Active' : 'Inactive'}</Text>
            </View>
            <Text style={styles.position}>{getSalesTeamPosition(member)}</Text>
          </View>
        </View>

        <View style={styles.actionStrip}>
          <ContactAction icon="call-outline" label="Call" onPress={getSalesTeamPhone(member) ? () => Linking.openURL(`tel:${getSalesTeamPhone(member)}`) : null} />
          <ContactAction icon="mail-outline" label="Email" onPress={getSalesTeamEmail(member) ? () => Linking.openURL(`mailto:${getSalesTeamEmail(member)}`) : null} />
        </View>

        <InfoCard title="Basic Information">
          <InfoRow label="Phone" value={getSalesTeamPhone(member) || '-'} />
          <InfoRow label="Email" value={getSalesTeamEmail(member) || '-'} />
          <InfoRow label="Position" value={getSalesTeamPosition(member)} />
        </InfoCard>

        <InfoCard title="Account Assignment">
          {getSalesTeamAccounts(member).map((account, index) => (
            <InfoRow key={index} label={`Account ${index + 1}`} value={getSalesTeamAccountLabel(account)} />
          ))}
          {!getSalesTeamAccounts(member).length ? <Text style={styles.emptyText}>No accounts assigned.</Text> : null}
        </InfoCard>

        <InfoCard title="Hierarchy">
          <InfoRow label="Manager / KAM" value={getManagerName(member, salesTeam)} />
          <InfoRow label="Team Managed" value={`${managedIds.length} salesperson${managedIds.length === 1 ? '' : 's'}`} />
        </InfoCard>

        <InfoCard title="Additional Information">
          <Text style={styles.notes}>{member.notes || 'No notes added.'}</Text>
          <InfoRow label="Created At" value={formatDate(member.createdAt)} />
          <InfoRow label="Updated At" value={formatDate(member.updatedAt)} />
        </InfoCard>

        {canManage ? (
          <View style={styles.actionRow}>
            <Pressable disabled={updating} onPress={handleStatusToggle} style={styles.outlineAction}>
              <Ionicons color={colors.primary} name={active ? 'pause-circle-outline' : 'play-circle-outline'} size={18} />
              <Text style={styles.outlineActionText}>{active ? 'Deactivate' : 'Activate'}</Text>
            </Pressable>
            <Pressable disabled={updating} onPress={handleDelete} style={styles.dangerAction}>
              <Ionicons color={colors.danger} name="trash-outline" size={18} />
              <Text style={styles.dangerActionText}>Delete</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function ContactAction({ icon, label, onPress }) {
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={[styles.contactAction, !onPress && styles.disabled]}>
      <Ionicons color={colors.primary} name={icon} size={20} />
      <Text style={styles.contactActionText}>{label}</Text>
    </Pressable>
  );
}

function InfoCard({ children, title }) {
  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function InfoRow({ label, value }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value || '-'}</Text>
    </View>
  );
}

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString();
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
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  headerIcon: { alignItems: 'center', height: globalWidth('10.8%'), justifyContent: 'center', width: globalWidth('10.8%') },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  heroCard: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('3%'), padding: globalWidth('4%') },
  avatar: { alignItems: 'center', backgroundColor: colors.primaryLight, borderRadius: 34, height: globalWidth('18%'), justifyContent: 'center', width: globalWidth('18%') },
  avatarText: { color: colors.primary, fontSize: scaleFont(18), fontWeight: '900' },
  heroCopy: { flex: 1, gap: 5 },
  heroTop: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  memberName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(18), fontWeight: '900' },
  position: { color: colors.textSecondary, fontSize: scaleFont(13) },
  actionStrip: { flexDirection: 'row', gap: globalWidth('3%') },
  contactAction: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flex: 1, gap: 5, padding: globalWidth('3%') },
  contactActionText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: globalWidth('3%'), padding: globalWidth('3.6%') },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(15), fontWeight: '900' },
  infoRow: { flexDirection: 'row', gap: globalWidth('3%'), justifyContent: 'space-between' },
  infoLabel: { color: colors.textSecondary, flex: 1, fontSize: scaleFont(12), fontWeight: '800' },
  infoValue: { color: colors.textPrimary, flex: 1.3, fontSize: scaleFont(12), fontWeight: '900', textAlign: 'right' },
  notes: { color: colors.textSecondary, fontSize: scaleFont(13), lineHeight: 19 },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13) },
  actionRow: { flexDirection: 'row', gap: globalWidth('3%') },
  outlineAction: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.primary, borderRadius: 8, borderWidth: 1.4, flex: 1, flexDirection: 'row', gap: 8, justifyContent: 'center', minHeight: globalWidth('11.5%') },
  outlineActionText: { color: colors.primary, fontSize: scaleFont(13), fontWeight: '900' },
  dangerAction: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.danger, borderRadius: 8, borderWidth: 1.4, flex: 1, flexDirection: 'row', gap: 8, justifyContent: 'center', minHeight: globalWidth('11.5%') },
  dangerActionText: { color: colors.danger, fontSize: scaleFont(13), fontWeight: '900' },
  activePill: { ...pillBase, backgroundColor: '#dff8ec', color: '#087a45' },
  inactivePill: { ...pillBase, backgroundColor: '#fee2e2', color: colors.danger },
  disabled: { opacity: 0.45 },
});
