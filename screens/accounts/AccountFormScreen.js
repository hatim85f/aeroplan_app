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
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import FormInput from '../../component/FormInput';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { getProfileInitials } from '../../constants/profile';
import { navigateBack } from '../../navigation/navigationUtils';
import {
  createAccount,
  createFocOverrides,
  replaceFocOverrides,
  updateAccount,
} from '../../store/accounts/accountActions';
import {
  deleteFocOverride,
  getFocOverrideByAccount,
} from '../../store/focOverrides/focOverrideActions';
import { listProducts } from '../../store/products/productActions';
import { listSalesTeamMembers } from '../../store/salesTeam/salesTeamActions';
import {
  asProductList,
  getProductId,
  getProductLineLabel,
  getProductName,
  getProductNickname,
  isProductActive,
} from '../products/productUtils';
import {
  getAccountArea,
  getAccountId,
  getAccountTerritory,
  getAssignedSalesTeamIds,
  getAssignedRepIds,
  getGoogleMapsLink,
} from './accountUtils';
import {
  getMemberId,
  getMemberLabel,
  getRepLabel,
  loadAccessibleTeamMembers,
} from './accountMemberUtils';
import {
  asSalesTeamList,
  getSalesTeamEmail,
  getSalesTeamMemberId,
  getSalesTeamMemberName,
  getSalesTeamPhone,
  getSalesTeamPosition,
  isSalesTeamActive,
} from '../salesTeam/salesTeamUtils';
import {
  getFocEndDate,
  getFocOverrideFromResult,
  getFocPercentage,
  getFocProductId,
  getFocRows,
  getFocStartDate,
  getFocNotes,
} from '../focOverrides/focOverrideUtils';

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
  salesTeamIds: [],
  planId: '',
  visitDate: '',
  focDocumentStartDate: '',
  focDocumentEndDate: '',
  focOverrides: [
    {
      productId: '',
      overridePercentage: '',
      notes: '',
    },
  ],
};

const accountTypes = ['Hospital', 'Clinic', 'Pharmacy', 'Drugstore'];

const getAccountTypeIcon = (type) => {
  if (type === 'Hospital') return 'hospital-building';
  if (type === 'Pharmacy') return 'pill';
  if (type === 'Drugstore') return 'store';
  return 'medical-bag';
};

const emptyFocOverride = () => ({
  productId: '',
  overridePercentage: '',
  notes: '',
});

const parseDateValue = (value) => {
  const date = value ? new Date(value) : new Date();
  return Number.isNaN(date.getTime()) ? new Date() : date;
};

const formatDateLabel = (value) => {
  if (!value) return '';

  return parseDateValue(value).toLocaleDateString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const formatFocDatePayload = (date, field) => {
  const nextDate = new Date(date);

  if (field === 'focDocumentEndDate') {
    nextDate.setHours(23, 59, 59, 999);
  } else {
    nextDate.setHours(0, 0, 0, 0);
  }

  return nextDate.toISOString();
};

const getSavedAccountId = (result = {}) =>
  getAccountId(result?.data?.account) ||
  getAccountId(result?.account) ||
  getAccountId(result?.data) ||
  getAccountId(result);

export default function AccountFormScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const user = userDetails?.user || {};
  const isManager = canManageStructure(userDetails?.user);
  const existingAccount = route?.params?.account || null;
  const isEditing = Boolean(existingAccount);
  const [form, setForm] = useState(emptyForm);
  const [teamMembers, setTeamMembers] = useState([]);
  const [salesTeamMembers, setSalesTeamMembers] = useState([]);
  const [products, setProducts] = useState([]);
  const [membersOpen, setMembersOpen] = useState(false);
  const [salesTeamOpen, setSalesTeamOpen] = useState(false);
  const [showFocOverride, setShowFocOverride] = useState(false);
  const [existingFocDocument, setExistingFocDocument] = useState(null);
  const [deleteExistingFoc, setDeleteExistingFoc] = useState(false);
  const [openFocProductIndex, setOpenFocProductIndex] = useState(null);
  const [activeFocDateField, setActiveFocDateField] = useState(null);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [loadingSalesTeam, setLoadingSalesTeam] = useState(false);
  const [loadingProducts, setLoadingProducts] = useState(false);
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
    if (!existingAccount) {
      setForm(emptyForm);
      setMembersOpen(false);
      setSalesTeamOpen(false);
      setShowFocOverride(false);
      setExistingFocDocument(null);
      setDeleteExistingFoc(false);
      setOpenFocProductIndex(null);
      setActiveFocDateField(null);
      return;
    }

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
      salesTeamIds: getAssignedSalesTeamIds(existingAccount),
      planId: existingAccount.lastPlannedVisit?.planId || '',
      visitDate: existingAccount.lastPlannedVisit?.date || '',
      focDocumentStartDate: '',
      focDocumentEndDate: '',
      focOverrides: [emptyFocOverride()],
    });
    setShowFocOverride(false);
    setDeleteExistingFoc(false);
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

  const toggleSalesTeamMember = (memberId) => {
    setForm((current) => {
      const exists = current.salesTeamIds.includes(memberId);

      return {
        ...current,
        salesTeamIds: exists
          ? current.salesTeamIds.filter((id) => id !== memberId)
          : [...current.salesTeamIds, memberId],
      };
    });
  };

  const removeSalesTeamMember = (memberId) => {
    setForm((current) => ({
      ...current,
      salesTeamIds: current.salesTeamIds.filter((id) => id !== memberId),
    }));
  };

  const getSalesTeamMemberById = (memberId) =>
    salesTeamMembers.find((member) => getSalesTeamMemberId(member) === memberId);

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

  const loadSalesTeamMembers = useCallback(async () => {
    if (!token) return;

    try {
      setLoadingSalesTeam(true);
      const result = await listSalesTeamMembers(token, {
        page: 1,
        limit: 500,
        status: 'active',
        isActive: true,
      });
      setSalesTeamMembers(asSalesTeamList(result).filter(isSalesTeamActive));
    } catch (error) {
      Alert.alert('Sales team failed', error.message);
    } finally {
      setLoadingSalesTeam(false);
    }
  }, [token]);

  useEffect(() => {
    loadSalesTeamMembers();
  }, [loadSalesTeamMembers]);

  const loadProducts = useCallback(async () => {
    if (!token) return;

    try {
      setLoadingProducts(true);
      const result = await listProducts(token, { limit: 500, status: 'active' });
      setProducts(asProductList(result).filter((product) => product && getProductId(product) && isProductActive(product)));
    } catch (error) {
      Alert.alert('Products failed', error.message);
    } finally {
      setLoadingProducts(false);
    }
  }, [token]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const applyFocDocumentToForm = useCallback((document) => {
    const rows = getFocRows(document);

    setForm((current) => ({
      ...current,
      focDocumentStartDate: getFocStartDate(document) || '',
      focDocumentEndDate: getFocEndDate(document) || '',
      focOverrides: rows.length
        ? rows.map((row) => ({
            productId: getFocProductId(row),
            overridePercentage: String(getFocPercentage(row) ?? ''),
            notes: getFocNotes(row),
          }))
        : [emptyFocOverride()],
    }));
  }, []);

  const loadExistingFocDocument = useCallback(async () => {
    const accountId = getAccountId(existingAccount);
    if (!token || !accountId || !isEditing) return;

    try {
      const result = await getFocOverrideByAccount(token, accountId);
      const document = getFocOverrideFromResult(result);
      const rows = getFocRows(document);

      if (document && (getFocStartDate(document) || getFocEndDate(document) || rows.length)) {
        setExistingFocDocument(document);
        applyFocDocumentToForm(document);
      } else {
        setExistingFocDocument(null);
      }
    } catch {
      setExistingFocDocument(null);
    }
  }, [applyFocDocumentToForm, existingAccount, isEditing, token]);

  useEffect(() => {
    loadExistingFocDocument();
  }, [loadExistingFocDocument]);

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
      salesTeamIds: form.salesTeamIds,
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

  const updateFocOverride = (index, field) => (value) => {
    setForm((current) => ({
      ...current,
      focOverrides: current.focOverrides.map((override, overrideIndex) =>
        overrideIndex === index ? { ...override, [field]: value } : override,
      ),
    }));
  };

  const addFocOverride = () => {
    setForm((current) => ({
      ...current,
      focOverrides: [...current.focOverrides, emptyFocOverride()],
    }));
  };

  const removeFocOverride = (index) => {
    setForm((current) => ({
      ...current,
      focOverrides:
        current.focOverrides.length > 1
          ? current.focOverrides.filter((_, overrideIndex) => overrideIndex !== index)
          : [emptyFocOverride()],
    }));
    setOpenFocProductIndex(null);
  };

  const clearFocOverride = () => {
    setForm((current) => ({
      ...current,
      focDocumentStartDate: '',
      focDocumentEndDate: '',
      focOverrides: [emptyFocOverride()],
    }));
    setOpenFocProductIndex(null);
    setActiveFocDateField(null);
  };

  const toggleFocOverrideSection = () => {
    setShowFocOverride((current) => {
      if (current) {
        clearFocOverride();
        setDeleteExistingFoc(Boolean(existingFocDocument));
      } else {
        if (existingFocDocument) {
          applyFocDocumentToForm(existingFocDocument);
        }
        setDeleteExistingFoc(false);
      }

      return !current;
    });
  };

  const getFilledFocOverrides = () =>
    form.focOverrides.filter((override) =>
      Boolean(
        override.productId ||
          override.overridePercentage.trim() ||
          override.notes.trim(),
      ),
    );

  const hasFocOverride = () =>
    showFocOverride &&
    Boolean(
      getFilledFocOverrides().length ||
        form.focDocumentStartDate.trim() ||
        form.focDocumentEndDate.trim(),
    );

  const buildFocPayload = (accountId) => {
    if (!showFocOverride || !hasFocOverride()) return null;

    return {
      accountId,
      startDate: form.focDocumentStartDate.trim(),
      endDate: form.focDocumentEndDate.trim(),
      overrides: getFilledFocOverrides().map((override) => ({
        productId: override.productId,
        overridePercentage: Number(override.overridePercentage),
        ...(override.notes.trim() ? { notes: override.notes.trim() } : {}),
      })),
    };
  };

  const validateFocOverride = () => {
    if (!showFocOverride || !hasFocOverride()) return true;

    const filledOverrides = getFilledFocOverrides();

    if (!form.focDocumentStartDate.trim() || !form.focDocumentEndDate.trim()) {
      Alert.alert('Missing FOC dates', 'Enter a start date and end date for the FOC override.');
      return false;
    }

    if (!filledOverrides.length) {
      Alert.alert('Missing FOC details', 'Add at least one product override.');
      return false;
    }

    const startDate = new Date(form.focDocumentStartDate.trim());
    const endDate = new Date(form.focDocumentEndDate.trim());

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      Alert.alert('Invalid FOC dates', 'Enter valid start and end dates for the FOC override.');
      return false;
    }

    if (endDate.getTime() < startDate.getTime()) {
      Alert.alert('Invalid FOC dates', 'FOC end date must be on or after the start date.');
      return false;
    }

    for (const override of filledOverrides) {
      const overridePercentage = Number(override.overridePercentage);

      if (!override.productId || !override.overridePercentage.trim()) {
        Alert.alert('Missing FOC details', 'Each FOC override needs a product and percentage.');
        return false;
      }

      if (!Number.isFinite(overridePercentage) || overridePercentage < 0) {
        Alert.alert('Invalid FOC percentage', 'FOC override percentage must be a number greater than or equal to 0.');
        return false;
      }
    }

    return true;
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

    if (!validateFocOverride()) {
      return;
    }

    let accountSaved = false;

    try {
      setSaving(true);
      let accountId = getAccountId(existingAccount);

      if (isEditing) {
        await updateAccount(token, accountId, payload);
      } else {
        const result = await createAccount(token, payload);
        accountId = getSavedAccountId(result);
      }
      accountSaved = true;

      const focPayload = buildFocPayload(accountId);

      if (deleteExistingFoc && isEditing && accountId) {
        await deleteFocOverride(token, accountId);
      } else if (focPayload) {
        if (!accountId) {
          throw new Error('Account was saved, but no account id was returned for the FOC override.');
        }

        if (isEditing) {
          await replaceFocOverrides(token, accountId, focPayload);
        } else {
          await createFocOverrides(token, focPayload);
        }
      }

      if (!isEditing) {
        setForm(emptyForm);
        setMembersOpen(false);
        setSalesTeamOpen(false);
        setShowFocOverride(false);
        setDeleteExistingFoc(false);
        setExistingFocDocument(null);
        setOpenFocProductIndex(null);
        setActiveFocDateField(null);
      }

      if (!isEditing && accountId && !focPayload) {
        Alert.alert('Account created', 'Account details have been saved.', [
          {
            text: 'Later',
            onPress: () => navigation.navigate('Accounts'),
          },
          {
            text: 'Add special FOC',
            onPress: () => navigation.navigate('FocOverrideForm', {
              account: { ...payload, _id: accountId },
            }),
          },
        ]);
        return;
      }

      Alert.alert(
        isEditing ? 'Account updated' : 'Account created',
        focPayload ? 'Account details and FOC override have been saved.' : 'Account details have been saved.',
      );
      navigation.navigate('Accounts');
    } catch (error) {
      Alert.alert(accountSaved ? 'FOC override failed' : isEditing ? 'Update failed' : 'Create failed', error.message);
    } finally {
      setSaving(false);
    }
  };

  const goBack = () => {
    const returnRoute = route?.params?.returnRoute;

    if (returnRoute === 'AccountDetail' && existingAccount) {
      navigateBack(navigation, 'AccountDetail', { account: existingAccount, returnRoute: 'Accounts' });
      return;
    }

    navigateBack(navigation, returnRoute || 'Accounts');
  };

  const handleFocDateChange = (event, selectedDate) => {
    const field = activeFocDateField;
    setActiveFocDateField(null);

    if (!field || event.type === 'dismissed' || !selectedDate) {
      return;
    }

    updateField(field)(formatFocDatePayload(selectedDate, field));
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
          {accountTypes.map((type) => (
            <Pressable
              key={type}
              onPress={() => updateField('accountType')(type)}
              style={[styles.typeOption, form.accountType === type && styles.typeOptionActive]}
            >
              <MaterialCommunityIcons
                color={form.accountType === type ? colors.white : colors.primary}
                name={getAccountTypeIcon(type)}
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

        <Text style={styles.sectionTitle}>Sales Team Assignment</Text>
        <View style={styles.memberPicker}>
          <Pressable
            onPress={() => setSalesTeamOpen((current) => !current)}
            style={styles.dropdownButton}
          >
            <MaterialCommunityIcons color={colors.primary} name="account-tie-outline" size={20} />
            <Text numberOfLines={1} style={styles.dropdownText}>
              {form.salesTeamIds.length
                ? `${form.salesTeamIds.length} salesperson${form.salesTeamIds.length > 1 ? 's' : ''} selected`
                : 'Select salespeople'}
            </Text>
            <Ionicons
              color={colors.textPrimary}
              name={salesTeamOpen ? 'chevron-up' : 'chevron-down'}
              size={20}
            />
          </Pressable>

          {form.salesTeamIds.length ? (
            <View style={styles.chipWrap}>
              {form.salesTeamIds.map((memberId) => {
                const member = getSalesTeamMemberById(memberId);

                return (
                  <Pressable key={memberId} onPress={() => removeSalesTeamMember(memberId)} style={styles.repChip}>
                    <Text numberOfLines={1} style={styles.repChipText}>
                      {member ? getSalesTeamMemberName(member) : memberId}
                    </Text>
                    <Ionicons color={colors.textSecondary} name="close" size={15} />
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <Text style={styles.helperText}>Optional. These salespeople can support order communication later.</Text>
          )}

          {salesTeamOpen ? (
            <View style={styles.dropdownList}>
              {salesTeamMembers.map((member) => {
                const memberId = getSalesTeamMemberId(member);
                const selected = form.salesTeamIds.includes(memberId);

                return (
                  <Pressable
                    key={memberId}
                    onPress={() => toggleSalesTeamMember(memberId)}
                    style={[styles.memberOption, selected && styles.memberOptionActive]}
                  >
                    <View style={[styles.checkbox, selected && styles.checkboxActive]}>
                      {selected ? <Ionicons color={colors.white} name="checkmark" size={14} /> : null}
                    </View>
                    <View style={styles.memberAvatar}>
                      <Text style={styles.memberAvatarText}>{getSalesTeamMemberName(member).slice(0, 2).toUpperCase()}</Text>
                    </View>
                    <View style={styles.memberCopy}>
                      <Text numberOfLines={1} style={styles.memberName}>{getSalesTeamMemberName(member)}</Text>
                      <Text numberOfLines={1} style={styles.memberMeta}>
                        {[getSalesTeamPosition(member), getSalesTeamPhone(member), getSalesTeamEmail(member)].filter(Boolean).join(' - ')}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {loadingSalesTeam ? <Text style={styles.helperText}>Loading sales team...</Text> : null}
          {!loadingSalesTeam && !salesTeamMembers.length ? (
            <Text style={styles.helperText}>No active salespeople found.</Text>
          ) : null}
        </View>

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

        <View style={styles.optionalSectionHeader}>
          <View style={styles.optionalSectionCopy}>
            <Text style={styles.sectionTitle}>FOC Override</Text>
            <Text style={styles.helperText}>Optional special account FOC.</Text>
          </View>
          <Pressable
            onPress={toggleFocOverrideSection}
            style={[styles.optionalToggleButton, showFocOverride && styles.optionalToggleButtonActive]}
          >
            <Ionicons
              color={showFocOverride ? colors.white : colors.primary}
              name={showFocOverride ? 'remove-circle-outline' : 'add-circle-outline'}
              size={18}
            />
            <Text style={[styles.optionalToggleText, showFocOverride && styles.optionalToggleTextActive]}>
              {showFocOverride ? 'Remove' : existingFocDocument ? 'Edit Special FOC' : 'Add Special FOC'}
            </Text>
          </Pressable>
        </View>
        {deleteExistingFoc ? (
          <Text style={styles.helperText}>Existing special FOC will be removed when you save the account.</Text>
        ) : null}
        {showFocOverride ? (
        <View style={styles.focSection}>
          <View style={styles.dateFieldGroup}>
            <Text style={styles.dateFieldLabel}>Validity Start Date</Text>
            <Pressable
              onPress={() => setActiveFocDateField('focDocumentStartDate')}
              style={styles.dateInput}
            >
              <Text style={[styles.dateText, !form.focDocumentStartDate && styles.datePlaceholder]}>
                {formatDateLabel(form.focDocumentStartDate) || 'Select start date'}
              </Text>
              <Ionicons color={colors.textSecondary} name="calendar-outline" size={20} />
            </Pressable>
          </View>
          <View style={styles.dateFieldGroup}>
            <Text style={styles.dateFieldLabel}>Validity End Date</Text>
            <Pressable
              onPress={() => setActiveFocDateField('focDocumentEndDate')}
              style={styles.dateInput}
            >
              <Text style={[styles.dateText, !form.focDocumentEndDate && styles.datePlaceholder]}>
                {formatDateLabel(form.focDocumentEndDate) || 'Select end date'}
              </Text>
              <Ionicons color={colors.textSecondary} name="calendar-outline" size={20} />
            </Pressable>
          </View>
          {activeFocDateField ? (
            <DateTimePicker
              mode="date"
              onChange={handleFocDateChange}
              value={parseDateValue(form[activeFocDateField])}
            />
          ) : null}

          {loadingProducts ? <Text style={styles.helperText}>Loading products...</Text> : null}
          {!loadingProducts && !products.length ? (
            <Text style={styles.helperText}>No active products found.</Text>
          ) : null}

          {form.focOverrides.map((override, index) => {
            const selectedProduct = products.find((product) => getProductId(product) === override.productId);
            const productPickerOpen = openFocProductIndex === index;

            return (
              <View key={`foc-override-${index}`} style={styles.focOverrideRow}>
                <View style={styles.focRowHeader}>
                  <Text style={styles.focRowTitle}>Override {index + 1}</Text>
                  <Pressable
                    onPress={() => removeFocOverride(index)}
                    style={styles.removeOverrideButton}
                  >
                    <Ionicons color={colors.danger} name="trash-outline" size={18} />
                  </Pressable>
                </View>

                <Pressable
                  onPress={() => setOpenFocProductIndex((current) => (current === index ? null : index))}
                  style={styles.dropdownButton}
                >
                  <Ionicons color={colors.primary} name="pricetag-outline" size={20} />
                  <Text numberOfLines={1} style={styles.dropdownText}>
                    {selectedProduct ? getProductName(selectedProduct) : 'Select product for override'}
                  </Text>
                  <Ionicons
                    color={colors.textPrimary}
                    name={productPickerOpen ? 'chevron-up' : 'chevron-down'}
                    size={20}
                  />
                </Pressable>

                {productPickerOpen ? (
                  <View style={styles.dropdownList}>
                    {products.map((product) => {
                      const productId = getProductId(product);
                      const selected = productId === override.productId;

                      return (
                        <Pressable
                          key={productId}
                          onPress={() => {
                            updateFocOverride(index, 'productId')(productId);
                            setOpenFocProductIndex(null);
                          }}
                          style={[styles.productOption, selected && styles.memberOptionActive]}
                        >
                          <Ionicons
                            color={selected ? colors.primary : colors.textMuted}
                            name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                            size={19}
                          />
                          <View style={styles.memberCopy}>
                            <Text numberOfLines={1} style={styles.memberName}>{getProductName(product)}</Text>
                            <Text numberOfLines={1} style={styles.memberMeta}>
                              {[getProductNickname(product), getProductLineLabel(product)].filter(Boolean).join(' - ')}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}

                <FormInput
                  keyboardType="decimal-pad"
                  label="Override Percentage"
                  onChangeText={updateFocOverride(index, 'overridePercentage')}
                  placeholder="12.5"
                  returnKeyType="next"
                  value={override.overridePercentage}
                />
                <View style={styles.notesContainer}>
                  <Text style={styles.notesLabel}>Notes</Text>
                  <TextInput
                    autoCapitalize="sentences"
                    multiline
                    onChangeText={updateFocOverride(index, 'notes')}
                    placeholder="Optional notes"
                    placeholderTextColor={colors.textMuted}
                    returnKeyType="done"
                    style={styles.notesInput}
                    value={override.notes}
                  />
                </View>
              </View>
            );
          })}

          <Pressable onPress={addFocOverride} style={styles.addOverrideButton}>
            <Ionicons color={colors.primary} name="add-circle-outline" size={20} />
            <Text style={styles.addOverrideText}>Add More Override</Text>
          </Pressable>
        </View>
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
    flexWrap: 'wrap',
    gap: globalWidth('2%'),
    padding: globalWidth('1.3%'),
  },
  typeOption: {
    alignItems: 'center',
    borderRadius: 7,
    flexBasis: '48%',
    flexGrow: 1,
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
  optionalSectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: globalWidth('2.6%'),
    justifyContent: 'space-between',
    marginTop: globalWidth('1.5%'),
  },
  optionalSectionCopy: {
    flex: 1,
    gap: 4,
  },
  optionalToggleButton: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.primary,
    borderRadius: 8,
    borderWidth: 1.2,
    flexDirection: 'row',
    gap: globalWidth('1.3%'),
    minHeight: globalWidth('10%'),
    paddingHorizontal: globalWidth('2.6%'),
  },
  optionalToggleButtonActive: {
    backgroundColor: colors.primary,
  },
  optionalToggleText: {
    color: colors.primary,
    fontSize: scaleFont(12),
    fontWeight: '900',
  },
  optionalToggleTextActive: {
    color: colors.white,
  },
  dateFieldGroup: {
    gap: 7,
    width: '100%',
  },
  dateFieldLabel: {
    color: colors.textPrimary,
    fontSize: scaleFont(13),
    fontWeight: '700',
  },
  dateInput: {
    alignItems: 'center',
    backgroundColor: colors.inputBackground,
    borderColor: colors.border,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 50,
    paddingHorizontal: 14,
  },
  dateText: {
    color: colors.textPrimary,
    fontSize: scaleFont(14),
    fontWeight: '700',
  },
  datePlaceholder: {
    color: colors.textMuted,
    fontWeight: '400',
  },
  focSection: {
    gap: globalWidth('2.6%'),
  },
  focOverrideRow: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: globalWidth('2.6%'),
    padding: globalWidth('2.6%'),
  },
  focRowHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  focRowTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(13),
    fontWeight: '900',
  },
  removeOverrideButton: {
    alignItems: 'center',
    backgroundColor: colors.backgroundColor,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    height: globalWidth('8.8%'),
    justifyContent: 'center',
    width: globalWidth('8.8%'),
  },
  productOption: {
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
  notesContainer: {
    gap: 7,
    width: '100%',
  },
  notesLabel: {
    color: colors.textPrimary,
    fontSize: scaleFont(13),
    fontWeight: '700',
  },
  notesInput: {
    backgroundColor: colors.inputBackground,
    borderColor: colors.border,
    borderRadius: 11,
    borderWidth: 1,
    color: colors.textPrimary,
    fontSize: scaleFont(14),
    minHeight: globalWidth('23%'),
    paddingHorizontal: 14,
    paddingVertical: 12,
    textAlignVertical: 'top',
  },
  addOverrideButton: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.primary,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: globalWidth('2%'),
    justifyContent: 'center',
    minHeight: globalWidth('11.8%'),
  },
  addOverrideText: {
    color: colors.primary,
    fontSize: scaleFont(13),
    fontWeight: '900',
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
