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
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import {
  getAccount,
  selectAccountForVisit,
  unselectAccountForVisit,
} from '../../store/accounts/accountActions';
import { getSalesTeamByAccount } from '../../store/salesTeam/salesTeamActions';
import {
  formatVisitDate,
  formatVisitTime,
  getAccountAddress,
  getAccountArea,
  getAccountContact,
  getAccountId,
  getAccountName,
  getAccountTerritory,
  getAssignedSalesTeamIds,
  getAssignedRepIds,
  getContactPersonEmail,
  getGoogleMapsLink,
  isAccountSelectedForVisit,
} from './accountUtils';
import { getRepLabel, loadAccessibleTeamMembers } from './accountMemberUtils';
import {
  asSalesTeamList,
  getSalesTeamEmail,
  getSalesTeamMemberId,
  getSalesTeamMemberName,
  getSalesTeamPhone,
  getSalesTeamPosition,
} from '../salesTeam/salesTeamUtils';

export default function AccountDetailScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const isManager = canManageStructure(userDetails?.user);
  const initialAccount = route?.params?.account || {};
  const accountId = getAccountId(initialAccount);
  const [account, setAccount] = useState(initialAccount);
  const [teamMembers, setTeamMembers] = useState([]);
  const [salesPeople, setSalesPeople] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadAccount = useCallback(async () => {
    if (!token || !accountId) return;

    try {
      setLoading(true);
      const result = await getAccount(token, accountId);
      setAccount(result.data || result.account || result);
    } catch (error) {
      Alert.alert('Account failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [accountId, token]);

  const loadTeamMembers = useCallback(async () => {
    if (!token) return;

    try {
      setTeamMembers(await loadAccessibleTeamMembers(token));
    } catch {
      setTeamMembers([]);
    }
  }, [token]);

  const loadSalesPeople = useCallback(async () => {
    if (!token || !accountId) return;

    try {
      const result = await getSalesTeamByAccount(token, accountId);
      setSalesPeople(asSalesTeamList(result));
    } catch {
      setSalesPeople([]);
    }
  }, [accountId, token]);

  useEffect(() => {
    loadAccount();
    loadTeamMembers();
    loadSalesPeople();
  }, [loadAccount, loadSalesPeople, loadTeamMembers]);

  const reps = getAssignedRepIds(account);
  const assignedSalesTeamIds = getAssignedSalesTeamIds(account);
  const embeddedSalesPeople = [
    ...(Array.isArray(account.salesTeam) ? account.salesTeam : []),
    ...(Array.isArray(account.assignedSalesTeam) ? account.assignedSalesTeam : []),
  ].filter((member) => member && typeof member === 'object');
  const visibleSalesPeople = embeddedSalesPeople.length
    ? embeddedSalesPeople
    : salesPeople.length
      ? salesPeople
      : assignedSalesTeamIds.map((memberId) => ({ _id: memberId, fullName: memberId }));
  const visit = account.lastPlannedVisit || {};
  const mapsLink = getGoogleMapsLink(account);
  const contactEmail = getContactPersonEmail(account);
  const isSelected = isAccountSelectedForVisit(account);
  const accountArea = getAccountArea(account);
  const accountTerritory = getAccountTerritory(account);

  const goBack = () => {
    const returnRoute = route?.params?.returnRoute;

    if (returnRoute) {
      navigation.navigate(returnRoute);
      return;
    }

    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }

    navigation.navigate('Accounts');
  };

  const handleVisitToggle = async () => {
    if (!accountId || !token) return;

    try {
      if (isSelected) {
        await unselectAccountForVisit(token, accountId);
      } else {
        await selectAccountForVisit(token, accountId);
      }

      setAccount((current) => ({
        ...current,
        selectedForVisit: !isSelected,
        isSelectedForVisit: !isSelected,
      }));
    } catch (error) {
      Alert.alert(isSelected ? 'Remove failed' : 'Selection failed', error.message);
    }
  };

  const handleRefresh = () => {
    loadAccount();
    loadSalesPeople();
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={handleRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable onPress={goBack} style={styles.headerIcon}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={28} />
          </Pressable>
          <Text style={styles.title}>Account Detail</Text>
          {isManager ? (
            <Pressable
              onPress={() => navigation.navigate('CreateAccount', { account, returnRoute: 'AccountDetail' })}
              style={styles.headerIcon}
            >
              <Ionicons color={colors.textPrimary} name="create-outline" size={24} />
            </Pressable>
          ) : (
            <View style={styles.headerIcon} />
          )}
        </View>

        <View style={styles.heroCard}>
          <View style={styles.heroIcon}>
            <MaterialCommunityIcons color={colors.white} name="hospital-building" size={32} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.heroName}>{getAccountName(account)}</Text>
            <Text style={styles.heroSub}>{getAccountContact(account)}</Text>
            <View style={styles.heroLine}>
              <Ionicons color={colors.white} name="call-outline" size={15} />
              <Text style={styles.heroMeta}>{account.phoneNumber || account.phone || '-'}</Text>
            </View>
            <View style={styles.heroLine}>
              <Ionicons color={colors.white} name="location-outline" size={15} />
              <Text style={styles.heroMeta}>{getAccountAddress(account)}</Text>
            </View>
          </View>
          <Text style={styles.statusPill}>Active</Text>
        </View>

        <InfoCard title="Contact Information" icon="card-account-phone-outline">
          <InfoRow label="Phone" value={account.phoneNumber || account.phone || '-'} />
          <InfoRow label="Key Contact" value={getAccountContact(account)} />
          <InfoRow
            label="Email"
            value={contactEmail || '-'}
            onPress={contactEmail ? () => Linking.openURL(`mailto:${contactEmail}`) : null}
          />
        </InfoCard>

        <InfoCard title="Location" icon="map-marker-radius-outline">
          <InfoRow label="Area" value={accountArea || '-'} />
          <InfoRow label="Territory" value={accountTerritory || '-'} />
          <View style={styles.mapPreview}>
            <View style={styles.mapGrid}>
              <View style={styles.mapLineVerticalOne} />
              <View style={styles.mapLineVerticalTwo} />
              <View style={styles.mapLineHorizontalOne} />
              <View style={styles.mapLineHorizontalTwo} />
              <View style={styles.mapRoadPrimary} />
              <View style={styles.mapRoadSecondary} />
              <View style={styles.mapPin}>
                <Ionicons color={colors.white} name="location" size={18} />
              </View>
            </View>
            <View style={styles.locationFooter}>
              <View style={styles.locationCopy}>
                <Text numberOfLines={2} style={styles.locationAddress}>{getAccountAddress(account)}</Text>
                <Text numberOfLines={1} style={styles.locationHint}>
                  {mapsLink ? 'Google Maps location saved' : 'No Google Maps link added'}
                </Text>
              </View>
              <Pressable
                disabled={!mapsLink}
                onPress={() => Linking.openURL(mapsLink)}
                style={[styles.navigateButton, !mapsLink && styles.navigateButtonDisabled]}
              >
                <Ionicons color={mapsLink ? colors.white : colors.textMuted} name="navigate" size={16} />
                <Text style={[styles.navigateText, !mapsLink && styles.navigateTextDisabled]}>
                  Navigate
                </Text>
              </Pressable>
            </View>
          </View>
        </InfoCard>

        <InfoCard title="Assigned Reps" icon="account-group-outline">
          <View style={styles.repWrap}>
            {reps.map((repId) => (
              <View key={repId} style={styles.repChip}>
                <MaterialCommunityIcons color={colors.primary} name="account-tie" size={16} />
                <Text numberOfLines={1} style={styles.repText}>{getRepLabel(repId, teamMembers)}</Text>
              </View>
            ))}
            {!reps.length ? <Text style={styles.emptyText}>No reps assigned.</Text> : null}
          </View>
        </InfoCard>

        {visibleSalesPeople.length ? (
          <InfoCard title="Assigned Salespeople" icon="account-tie-outline">
            <View style={styles.salesPeopleList}>
              {visibleSalesPeople.map((member) => (
                <SalesPersonRow key={getSalesTeamMemberId(member) || getSalesTeamMemberName(member)} member={member} />
              ))}
            </View>
          </InfoCard>
        ) : null}

        {isManager ? (
          <InfoCard title="Last Planned Visit" icon="calendar-month-outline">
            <View style={styles.visitGrid}>
              <VisitItem icon="calendar-outline" label={formatVisitDate(visit.date)} />
              <VisitItem icon="time-outline" label={formatVisitTime(visit.date)} />
              <VisitItem icon="document-text-outline" label={visit.planId || 'No plan ID'} />
            </View>
          </InfoCard>
        ) : null}

        <View style={styles.actions}>
          <Pressable
            onPress={() => navigation.navigate('CreateOrder', { account })}
            style={[styles.outlineAction, styles.primaryAction]}
          >
            <Ionicons color={colors.white} name="cart-outline" size={18} />
            <Text style={[styles.outlineActionText, styles.primaryActionText]}>Create Order</Text>
          </Pressable>
          {isManager ? (
            <Pressable
              onPress={() => navigation.navigate('CreateAccount', { account, returnRoute: 'AccountDetail' })}
              style={styles.outlineAction}
            >
              <Ionicons color={colors.primary} name="create-outline" size={18} />
              <Text style={styles.outlineActionText}>Edit Account</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={handleVisitToggle}
              style={[styles.outlineAction, isSelected && styles.primaryAction]}
            >
              <Ionicons
                color={isSelected ? colors.white : colors.primary}
                name={isSelected ? 'checkmark-circle-outline' : 'add-circle-outline'}
                size={18}
              />
              <Text style={[styles.outlineActionText, isSelected && styles.primaryActionText]}>
                {isSelected ? 'Selected For Visit' : 'Select For Visit'}
              </Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function InfoCard({ children, icon, title }) {
  return (
    <View style={styles.infoCard}>
      <View style={styles.cardTitleRow}>
        <MaterialCommunityIcons color={colors.primary} name={icon} size={21} />
        <Text style={styles.cardTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function InfoRow({ label, onPress, value }) {
  const Wrapper = onPress ? Pressable : View;

  return (
    <Wrapper onPress={onPress} style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, onPress && styles.linkValue]}>{value}</Text>
    </Wrapper>
  );
}

function VisitItem({ icon, label }) {
  return (
    <View style={styles.visitItem}>
      <Ionicons color={colors.textPrimary} name={icon} size={18} />
      <Text numberOfLines={2} style={styles.visitLabel}>{label}</Text>
    </View>
  );
}

function SalesPersonRow({ member }) {
  const phone = getSalesTeamPhone(member);
  const email = getSalesTeamEmail(member);

  return (
    <View style={styles.salesPersonCard}>
      <View style={styles.salesPersonAvatar}>
        <Text style={styles.salesPersonAvatarText}>{getSalesTeamMemberName(member).slice(0, 2).toUpperCase()}</Text>
      </View>
      <View style={styles.salesPersonCopy}>
        <Text numberOfLines={1} style={styles.salesPersonName}>{getSalesTeamMemberName(member)}</Text>
        <Text numberOfLines={1} style={styles.salesPersonMeta}>{getSalesTeamPosition(member)}</Text>
        <View style={styles.salesPersonActions}>
          {phone ? (
            <Pressable onPress={() => Linking.openURL(`tel:${phone}`)} style={styles.miniContactButton}>
              <Ionicons color={colors.primary} name="call-outline" size={14} />
              <Text style={styles.miniContactText}>{phone}</Text>
            </Pressable>
          ) : null}
          {email ? (
            <Pressable onPress={() => Linking.openURL(`mailto:${email}`)} style={styles.miniContactButton}>
              <Ionicons color={colors.primary} name="mail-outline" size={14} />
              <Text numberOfLines={1} style={styles.miniContactText}>{email}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: colors.backgroundColor,
    flex: 1,
  },
  container: {
    gap: globalWidth('2.6%'),
    padding: globalWidth('4.1%'),
    paddingBottom: globalWidth('8.7%'),
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  headerIcon: {
    alignItems: 'center',
    height: globalWidth('10.8%'),
    justifyContent: 'center',
    width: globalWidth('10.8%'),
  },
  title: {
    color: colors.textPrimary,
    fontSize: scaleFont(18),
    fontWeight: '900',
  },
  heroCard: {
    alignItems: 'flex-start',
    backgroundColor: colors.primary,
    borderRadius: 8,
    flexDirection: 'row',
    gap: globalWidth('3%'),
    padding: globalWidth('4.1%'),
  },
  heroIcon: {
    alignItems: 'center',
    backgroundColor: colors.success,
    borderColor: colors.white,
    borderRadius: 28,
    borderWidth: 3,
    height: globalWidth('14.3%'),
    justifyContent: 'center',
    width: globalWidth('14.3%'),
  },
  heroCopy: {
    flex: 1,
    gap: 5,
  },
  heroName: {
    color: colors.white,
    fontSize: scaleFont(20),
    fontWeight: '900',
  },
  heroSub: {
    color: colors.white,
    fontSize: scaleFont(13),
    fontWeight: '700',
    opacity: 0.92,
  },
  heroLine: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  heroMeta: {
    color: colors.white,
    flex: 1,
    fontSize: scaleFont(12),
    opacity: 0.95,
  },
  statusPill: {
    backgroundColor: '#dff8ec',
    borderRadius: 8,
    color: '#087a45',
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: globalWidth('2.6%'),
    paddingVertical: globalWidth('1.5%'),
  },
  infoCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: globalWidth('3%'),
    padding: globalWidth('3.6%'),
  },
  cardTitleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: globalWidth('2%'),
  },
  cardTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(14),
    fontWeight: '900',
  },
  infoRow: {
    flexDirection: 'row',
    gap: globalWidth('3.6%'),
  },
  infoLabel: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
    width: globalWidth('24.6%'),
  },
  linkValue: {
    color: colors.primary,
  },
  infoValue: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(12),
    fontWeight: '700',
    lineHeight: 18,
  },
  repWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: globalWidth('2%'),
  },
  mapPreview: {
    backgroundColor: colors.backgroundColor,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
  },
  mapGrid: {
    backgroundColor: colors.primaryLight,
    height: globalWidth('38%'),
    overflow: 'hidden',
  },
  mapLineVerticalOne: {
    backgroundColor: 'rgba(255,255,255,0.72)',
    height: '130%',
    left: '25%',
    position: 'absolute',
    top: '-15%',
    transform: [{ rotate: '18deg' }],
    width: 2,
  },
  mapLineVerticalTwo: {
    backgroundColor: 'rgba(255,255,255,0.62)',
    height: '130%',
    left: '68%',
    position: 'absolute',
    top: '-15%',
    transform: [{ rotate: '-12deg' }],
    width: 2,
  },
  mapLineHorizontalOne: {
    backgroundColor: 'rgba(255,255,255,0.6)',
    height: 2,
    left: '-10%',
    position: 'absolute',
    top: '28%',
    transform: [{ rotate: '-7deg' }],
    width: '120%',
  },
  mapLineHorizontalTwo: {
    backgroundColor: 'rgba(255,255,255,0.7)',
    height: 2,
    left: '-10%',
    position: 'absolute',
    top: '70%',
    transform: [{ rotate: '9deg' }],
    width: '120%',
  },
  mapRoadPrimary: {
    backgroundColor: 'rgba(15,111,255,0.32)',
    borderRadius: 18,
    height: 18,
    left: '12%',
    position: 'absolute',
    top: '50%',
    transform: [{ rotate: '-18deg' }],
    width: '86%',
  },
  mapRoadSecondary: {
    backgroundColor: 'rgba(24,194,135,0.24)',
    borderRadius: 18,
    height: 14,
    left: '5%',
    position: 'absolute',
    top: '18%',
    transform: [{ rotate: '28deg' }],
    width: '70%',
  },
  mapPin: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderColor: colors.white,
    borderRadius: 18,
    borderWidth: 3,
    height: 36,
    justifyContent: 'center',
    left: '46%',
    position: 'absolute',
    top: '38%',
    width: 36,
  },
  locationFooter: {
    alignItems: 'center',
    backgroundColor: colors.white,
    flexDirection: 'row',
    gap: globalWidth('2.6%'),
    padding: globalWidth('3%'),
  },
  locationCopy: {
    flex: 1,
    gap: globalWidth('0.8%'),
  },
  locationAddress: {
    color: colors.textPrimary,
    fontSize: scaleFont(13),
    fontWeight: '900',
    lineHeight: 18,
  },
  locationHint: {
    color: colors.textSecondary,
    fontSize: scaleFont(11),
  },
  navigateButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 8,
    flexDirection: 'row',
    gap: globalWidth('1.3%'),
    minHeight: globalWidth('10%'),
    paddingHorizontal: globalWidth('3%'),
  },
  navigateButtonDisabled: {
    backgroundColor: colors.surfaceSoft,
  },
  navigateText: {
    color: colors.white,
    fontSize: scaleFont(12),
    fontWeight: '900',
  },
  navigateTextDisabled: {
    color: colors.textMuted,
  },
  repChip: {
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: 8,
    flexDirection: 'row',
    gap: 6,
    maxWidth: '100%',
    paddingHorizontal: globalWidth('2.6%'),
    paddingVertical: globalWidth('2%'),
  },
  repText: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: '800',
    maxWidth: globalWidth('66%'),
  },
  salesPeopleList: {
    gap: globalWidth('2%'),
  },
  salesPersonCard: {
    alignItems: 'center',
    backgroundColor: colors.backgroundColor,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: globalWidth('2.6%'),
    padding: globalWidth('2.6%'),
  },
  salesPersonAvatar: {
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: 18,
    height: globalWidth('9.2%'),
    justifyContent: 'center',
    width: globalWidth('9.2%'),
  },
  salesPersonAvatarText: {
    color: colors.primary,
    fontSize: scaleFont(12),
    fontWeight: '900',
  },
  salesPersonCopy: {
    flex: 1,
    gap: 5,
  },
  salesPersonName: {
    color: colors.textPrimary,
    fontSize: scaleFont(13),
    fontWeight: '900',
  },
  salesPersonMeta: {
    color: colors.textSecondary,
    fontSize: scaleFont(11),
  },
  salesPersonActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: globalWidth('1.8%'),
  },
  miniContactButton: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 7,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 4,
    maxWidth: '100%',
    paddingHorizontal: globalWidth('2%'),
    paddingVertical: globalWidth('1.3%'),
  },
  miniContactText: {
    color: colors.primary,
    fontSize: scaleFont(11),
    fontWeight: '800',
    maxWidth: globalWidth('54%'),
  },
  visitGrid: {
    gap: globalWidth('2.6%'),
  },
  visitItem: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: globalWidth('2%'),
  },
  visitLabel: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(13),
    fontWeight: '800',
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: scaleFont(13),
  },
  actions: {
    flexDirection: 'row',
    gap: globalWidth('2.6%'),
    marginTop: globalWidth('2%'),
  },
  outlineAction: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.primary,
    borderRadius: 8,
    borderWidth: 1.4,
    flex: 1,
    flexDirection: 'row',
    gap: globalWidth('2%'),
    justifyContent: 'center',
    minHeight: globalWidth('12.3%'),
  },
  primaryAction: {
    backgroundColor: colors.primary,
  },
  outlineActionText: {
    color: colors.primary,
    fontSize: scaleFont(13),
    fontWeight: '900',
  },
  primaryActionText: {
    color: colors.white,
  },
});
