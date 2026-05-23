import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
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
import FormInput from '../../component/FormInput';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { getProfileInitials } from '../../constants/profile';
import { createAccount, updateAccount } from '../../store/accounts/accountActions';
import {
  getAccountArea,
  getAccountId,
  getAccountTerritory,
  getAssignedRepIds,
  getGoogleMapsLink,
} from './accountUtils';
import {
  getMemberId,
  getMemberLabel,
  getRepLabel,
  loadAccessibleTeamMembers,
} from './accountMemberUtils';

const emptyForm = {
  accountName: '',
  keyContact: '',
  contactPersonEmail: '',
  phoneNumber: '',
  accountType: 'Clinic',
  address: '',
  area: '',
  territory: '',
  googleMapsLink: '',
  repInput: '',
  assignedMedicalRepIds: [],
  planId: '',
  visitDate: '',
};

export default function AccountFormScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const user = userDetails?.user || {};
  const isManager = canManageStructure(userDetails?.user);
  const existingAccount = route?.params?.account || null;
  const isEditing = Boolean(existingAccount);
  const [form, setForm] = useState(emptyForm);
  const [teamMembers, setTeamMembers] = useState([]);
  const [membersOpen, setMembersOpen] = useState(false);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [saving, setSaving] = useState(false);
  const contactRef = useRef(null);
  const contactEmailRef = useRef(null);
  const phoneRef = useRef(null);
  const addressRef = useRef(null);
  const areaRef = useRef(null);
  const territoryRef = useRef(null);
  const mapsRef = useRef(null);
  const planRef = useRef(null);
  const visitDateRef = useRef(null);

  useEffect(() => {
    if (existingAccount) {
      setForm({
        accountName: existingAccount.accountName || existingAccount.name || '',
        keyContact: existingAccount.keyContact || existingAccount.contactPerson || '',
        contactPersonEmail: existingAccount.contactPersonEmail || existingAccount.keyContactEmail || '',
        phoneNumber: existingAccount.phoneNumber || existingAccount.phone || '',
        accountType: existingAccount.accountType || existingAccount.type || 'Clinic',
        address: existingAccount.location?.address || existingAccount.address || '',
        area: getAccountArea(existingAccount),
        territory: getAccountTerritory(existingAccount),
        googleMapsLink: getGoogleMapsLink(existingAccount),
        repInput: '',
        assignedMedicalRepIds: getAssignedRepIds(existingAccount),
        planId: existingAccount.lastPlannedVisit?.planId || '',
        visitDate: existingAccount.lastPlannedVisit?.date || '',
      });
    }
  }, [existingAccount]);

  const updateField = (field) => (value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const addRep = () => {
    const nextId = form.repInput.trim();
    if (!nextId) return;

    setForm((current) => ({
      ...current,
      repInput: '',
      assignedMedicalRepIds: current.assignedMedicalRepIds.includes(nextId)
        ? current.assignedMedicalRepIds
        : [...current.assignedMedicalRepIds, nextId],
    }));
  };

  const removeRep = (repId) => {
    setForm((current) => ({
      ...current,
      assignedMedicalRepIds: current.assignedMedicalRepIds.filter((id) => id !== repId),
    }));
  };

  const toggleMember = (memberId) => {
    setForm((current) => {
      const exists = current.assignedMedicalRepIds.includes(memberId);

      return {
        ...current,
        assignedMedicalRepIds: exists
          ? current.assignedMedicalRepIds.filter((id) => id !== memberId)
          : [...current.assignedMedicalRepIds, memberId],
      };
    });
  };

  const getMemberById = (memberId) =>
    teamMembers.find((member) => getMemberId(member) === memberId);

  const getCurrentUserId = () => user._id || user._Id || user.id || user.userId || '';

  const loadTeamMembers = useCallback(async () => {
    if (!token || !isManager) return;

    try {
      setLoadingMembers(true);
      setTeamMembers(await loadAccessibleTeamMembers(token));
    } catch (error) {
      Alert.alert('Team members failed', error.message);
    } finally {
      setLoadingMembers(false);
    }
  }, [isManager, token]);

  useEffect(() => {
    loadTeamMembers();
  }, [loadTeamMembers]);

  const buildPayload = () => {
    const selectedRepId =
      form.assignedMedicalRepIds.length === 1 ? form.assignedMedicalRepIds[0] : '';
    const currentUserId = getCurrentUserId();
    const assignedMedicalRepIds = isManager
      ? form.assignedMedicalRepIds
      : currentUserId
        ? [currentUserId]
        : [];

    return {
      accountName: form.accountName.trim(),
      keyContact: form.keyContact.trim(),
      contactPersonEmail: form.contactPersonEmail.trim(),
      phoneNumber: form.phoneNumber.trim(),
      accountType: form.accountType,
      area: form.area.trim(),
      territory: form.territory.trim(),
      location: {
        address: form.address.trim(),
        googleMapsLink: form.googleMapsLink.trim(),
      },
      userId: isManager ? selectedRepId || '' : currentUserId,
      assignedMedicalRepIds,
      ...(isManager && (form.planId.trim() || form.visitDate.trim())
        ? {
            lastPlannedVisit: {
              planId: form.planId.trim(),
              date: form.visitDate.trim(),
            },
          }
        : {}),
    };
  };

  const handleSave = async () => {
    const payload = buildPayload();

    if (!payload.accountName || !payload.keyContact || !payload.phoneNumber || !payload.location.address) {
      Alert.alert('Missing details', 'Account name, contact, phone, and address are required.');
      return;
    }

    if (!isManager && !payload.assignedMedicalRepIds.length) {
      Alert.alert('Missing user details', 'Your user id was not found. Please log out and sign in again.');
      return;
    }

    try {
      setSaving(true);
      if (isEditing) {
        await updateAccount(token, getAccountId(existingAccount), payload);
        Alert.alert('Account updated', 'Account details have been saved.');
      } else {
        await createAccount(token, payload);
        Alert.alert('Account created');
      }
      navigation.navigate('Accounts');
    } catch (error) {
      Alert.alert(isEditing ? 'Update failed' : 'Create failed', error.message);
    } finally {
      setSaving(false);
    }
  };

  const goBack = () => {
    const returnRoute = route?.params?.returnRoute;

    if (returnRoute === 'AccountDetail' && existingAccount) {
      navigation.navigate('AccountDetail', { account: existingAccount, returnRoute: 'Accounts' });
      return;
    }

    navigation.navigate(returnRoute || 'Accounts');
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Math.max(insets.top, 26)}
        style={styles.keyboardRoot}
      >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable onPress={goBack} style={styles.backButton}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
          </Pressable>
          <Text style={styles.title}>{isEditing ? 'Edit Account' : 'Add Account'}</Text>
          <View style={styles.backButton} />
        </View>

        <FormInput
          autoCapitalize="words"
          label="Account Name *"
          onChangeText={updateField('accountName')}
          onSubmitEditing={() => contactRef.current?.focus()}
          placeholder="City Hospital"
          returnKeyType="next"
          value={form.accountName}
        />
        <FormInput
          autoCapitalize="words"
          label="Contact Person *"
          onChangeText={updateField('keyContact')}
          onSubmitEditing={() => contactEmailRef.current?.focus()}
          placeholder="Dr. Ahmed Hassan"
          ref={contactRef}
          returnKeyType="next"
          value={form.keyContact}
        />
        <FormInput
          autoCapitalize="none"
          keyboardType="email-address"
          label="Contact Person Email"
          onChangeText={updateField('contactPersonEmail')}
          onSubmitEditing={() => phoneRef.current?.focus()}
          placeholder="doctor@example.com"
          ref={contactEmailRef}
          returnKeyType="next"
          value={form.contactPersonEmail}
        />
        <FormInput
          keyboardType="phone-pad"
          label="Phone Number *"
          onChangeText={updateField('phoneNumber')}
          onSubmitEditing={() => addressRef.current?.focus()}
          placeholder="+971500000000"
          ref={phoneRef}
          returnKeyType="next"
          value={form.phoneNumber}
        />

        <Text style={styles.sectionTitle}>Account Type</Text>
        <View style={styles.typeSegment}>
          {['Clinic', 'Hospital'].map((type) => (
            <Pressable
              key={type}
              onPress={() => updateField('accountType')(type)}
              style={[styles.typeOption, form.accountType === type && styles.typeOptionActive]}
            >
              <MaterialCommunityIcons
                color={form.accountType === type ? colors.white : colors.primary}
                name={type === 'Clinic' ? 'medical-bag' : 'hospital-building'}
                size={18}
              />
              <Text
                style={[
                  styles.typeOptionText,
                  form.accountType === type && styles.typeOptionTextActive,
                ]}
              >
                {type}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Location</Text>
        <FormInput
          autoCapitalize="words"
          label="Location Address *"
          onChangeText={updateField('address')}
          onSubmitEditing={() => areaRef.current?.focus()}
          placeholder="Dubai Healthcare City, Dubai"
          ref={addressRef}
          returnKeyType="next"
          value={form.address}
        />
        <FormInput
          autoCapitalize="words"
          label="Area"
          onChangeText={updateField('area')}
          onSubmitEditing={() => territoryRef.current?.focus()}
          placeholder="Nasr City"
          ref={areaRef}
          returnKeyType="next"
          value={form.area}
        />
        <FormInput
          autoCapitalize="words"
          label="Territory"
          onChangeText={updateField('territory')}
          onSubmitEditing={() => mapsRef.current?.focus()}
          placeholder="Cairo North"
          ref={territoryRef}
          returnKeyType="next"
          value={form.territory}
        />
        <FormInput
          autoCapitalize="none"
          keyboardType="url"
          label="Google Maps Link"
          onChangeText={updateField('googleMapsLink')}
          onSubmitEditing={() => (isManager ? planRef.current?.focus() : handleSave())}
          placeholder="https://maps.app.goo.gl/example"
          ref={mapsRef}
          returnKeyType={isManager ? 'next' : 'done'}
          value={form.googleMapsLink}
        />

        <Text style={styles.sectionTitle}>Assigned Reps</Text>
        {isManager ? (
          <View style={styles.memberPicker}>
            <Pressable
              onPress={() => setMembersOpen((current) => !current)}
              style={styles.dropdownButton}
            >
              <MaterialCommunityIcons color={colors.primary} name="account-multiple-outline" size={20} />
              <Text numberOfLines={1} style={styles.dropdownText}>
                {form.assignedMedicalRepIds.length
                  ? `${form.assignedMedicalRepIds.length} rep${form.assignedMedicalRepIds.length > 1 ? 's' : ''} selected`
                  : 'Select assigned reps'}
              </Text>
              <Ionicons
                color={colors.textPrimary}
                name={membersOpen ? 'chevron-up' : 'chevron-down'}
                size={20}
              />
            </Pressable>

            {form.assignedMedicalRepIds.length ? (
              <View style={styles.chipWrap}>
                {form.assignedMedicalRepIds.map((repId) => {
                  const member = getMemberById(repId);

                  return (
                    <Pressable key={repId} onPress={() => removeRep(repId)} style={styles.repChip}>
                      <Text numberOfLines={1} style={styles.repChipText}>
                        {member ? getMemberLabel(member) : repId}
                      </Text>
                      <Ionicons color={colors.textSecondary} name="close" size={15} />
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <Text style={styles.helperText}>No reps selected. This sends userId as an empty string.</Text>
            )}

            {membersOpen ? (
              <View style={styles.dropdownList}>
                <Pressable
                  onPress={() => updateField('assignedMedicalRepIds')([])}
                  style={[
                    styles.memberOption,
                    !form.assignedMedicalRepIds.length && styles.memberOptionActive,
                  ]}
                >
                  <View style={styles.checkbox}>
                    {!form.assignedMedicalRepIds.length ? (
                      <Ionicons color={colors.white} name="checkmark" size={14} />
                    ) : null}
                  </View>
                  <View style={styles.memberCopy}>
                    <Text style={styles.memberName}>No assigned rep</Text>
                    <Text style={styles.memberMeta}>Clear all selected reps</Text>
                  </View>
                </Pressable>

                {teamMembers.map((member) => {
                  const memberId = getMemberId(member);
                  const selected = form.assignedMedicalRepIds.includes(memberId);

                  return (
                    <Pressable
                      key={memberId}
                      onPress={() => toggleMember(memberId)}
                      style={[styles.memberOption, selected && styles.memberOptionActive]}
                    >
                      <View style={[styles.checkbox, selected && styles.checkboxActive]}>
                        {selected ? <Ionicons color={colors.white} name="checkmark" size={14} /> : null}
                      </View>
                      <View style={styles.memberAvatar}>
                        <Text style={styles.memberAvatarText}>{getProfileInitials(member)}</Text>
                      </View>
                      <View style={styles.memberCopy}>
                        <Text numberOfLines={1} style={styles.memberName}>{getMemberLabel(member)}</Text>
                        <Text numberOfLines={1} style={styles.memberMeta}>{member.email || member.appId || memberId}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {loadingMembers ? <Text style={styles.helperText}>Loading team members...</Text> : null}
            {!loadingMembers && !teamMembers.length ? (
              <Text style={styles.helperText}>No team members found.</Text>
            ) : null}
          </View>
        ) : (
          <View style={styles.selfAssignCard}>
            <MaterialCommunityIcons color={colors.primary} name="account-check-outline" size={22} />
            <View style={styles.selfAssignCopy}>
              <Text style={styles.selfAssignTitle}>Assigned to you</Text>
              <Text style={styles.selfAssignText}>
                This account will be saved under your medical rep profile.
              </Text>
            </View>
          </View>
        )}

        {isManager ? (
          <>
            <Text style={styles.sectionTitle}>Last Planned Visit</Text>
            <FormInput
              autoCapitalize="none"
              label="Plan ID"
              onChangeText={updateField('planId')}
              onSubmitEditing={() => visitDateRef.current?.focus()}
              placeholder="visit-plan-id"
              ref={planRef}
              returnKeyType="next"
              value={form.planId}
            />
            <FormInput
              autoCapitalize="none"
              label="Visit Date"
              onChangeText={updateField('visitDate')}
              onSubmitEditing={handleSave}
              placeholder="2026-05-30T09:00:00.000Z"
              ref={visitDateRef}
              returnKeyType="done"
              value={form.visitDate}
            />
          </>
        ) : null}

        <View style={styles.actions}>
          <AppButton
            onPress={goBack}
            title="Cancel"
            variant="outline"
            style={styles.actionButton}
          />
          <AppButton
            disabled={saving}
            onPress={handleSave}
            title={saving ? 'Saving...' : 'Save Account'}
            style={styles.actionButton}
          />
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: colors.backgroundColor,
    flex: 1,
  },
  keyboardRoot: {
    flex: 1,
  },
  container: {
    gap: globalWidth('3.6%'),
    padding: globalWidth('4.6%'),
    paddingBottom: globalWidth('8.7%'),
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  backButton: {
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
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(16),
    fontWeight: '900',
    marginTop: globalWidth('1.5%'),
  },
  typeSegment: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: globalWidth('2%'),
    padding: globalWidth('1.3%'),
  },
  typeOption: {
    alignItems: 'center',
    borderRadius: 7,
    flex: 1,
    flexDirection: 'row',
    gap: globalWidth('2%'),
    justifyContent: 'center',
    minHeight: globalWidth('10.3%'),
  },
  typeOptionActive: {
    backgroundColor: colors.primary,
  },
  typeOptionText: {
    color: colors.textPrimary,
    fontSize: scaleFont(13),
    fontWeight: '900',
  },
  typeOptionTextActive: {
    color: colors.white,
  },
  repInputShell: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: globalWidth('2%'),
    minHeight: globalWidth('12.8%'),
    paddingLeft: globalWidth('3%'),
    paddingRight: globalWidth('1.8%'),
  },
  memberPicker: {
    gap: globalWidth('2%'),
  },
  dropdownButton: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: globalWidth('2%'),
    minHeight: globalWidth('12.8%'),
    paddingHorizontal: globalWidth('3%'),
  },
  dropdownText: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(13),
    fontWeight: '800',
  },
  dropdownList: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: globalWidth('1.5%'),
    padding: globalWidth('2%'),
  },
  memberOption: {
    alignItems: 'center',
    backgroundColor: colors.backgroundColor,
    borderColor: 'transparent',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: globalWidth('2.6%'),
    minHeight: globalWidth('13.5%'),
    paddingHorizontal: globalWidth('3%'),
    paddingVertical: globalWidth('2%'),
  },
  memberOptionActive: {
    backgroundColor: colors.surfaceSoft,
    borderColor: colors.primary,
  },
  checkbox: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 6,
    borderWidth: 1.3,
    height: globalWidth('6%'),
    justifyContent: 'center',
    width: globalWidth('6%'),
  },
  checkboxActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  memberAvatar: {
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: 18,
    height: globalWidth('9.2%'),
    justifyContent: 'center',
    width: globalWidth('9.2%'),
  },
  memberAvatarText: {
    color: colors.primary,
    fontSize: scaleFont(12),
    fontWeight: '900',
  },
  memberCopy: {
    flex: 1,
    gap: globalWidth('0.8%'),
  },
  memberName: {
    color: colors.textPrimary,
    fontSize: scaleFont(13),
    fontWeight: '900',
  },
  memberMeta: {
    color: colors.textSecondary,
    fontSize: scaleFont(11),
  },
  repInput: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(13),
  },
  addRepButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 8,
    height: globalWidth('9.2%'),
    justifyContent: 'center',
    width: globalWidth('9.2%'),
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: globalWidth('2%'),
  },
  repChip: {
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: 8,
    flexDirection: 'row',
    gap: globalWidth('1.5%'),
    maxWidth: '100%',
    paddingHorizontal: globalWidth('2.6%'),
    paddingVertical: globalWidth('2%'),
  },
  repChipText: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: '800',
    maxWidth: globalWidth('62%'),
  },
  helperText: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
  },
  selfAssignCard: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: globalWidth('2.6%'),
    padding: globalWidth('3%'),
  },
  selfAssignCopy: {
    flex: 1,
    gap: globalWidth('1%'),
  },
  selfAssignTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(13),
    fontWeight: '900',
  },
  selfAssignText: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    gap: globalWidth('3%'),
    marginTop: globalWidth('4.6%'),
  },
  actionButton: {
    borderRadius: 8,
    flex: 1,
  },
});
