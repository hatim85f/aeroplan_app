import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import CloudinaryImagePicker from '../../component/CloudinaryImagePicker';
import FormInput from '../../component/FormInput';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { navigateBack } from '../../navigation/navigationUtils';
import { DEFAULT_WEBSITE_URL } from '../../store/appMainDetails/appMainDetailsActions';
import { createProduct, getProductById, updateProduct } from '../../store/products/productActions';
import { listSalesChannels } from '../../store/salesChannels/salesChannelActions';
import { getLines } from '../../store/teams/teamActions';
import {
  asSalesChannelList,
  getSalesChannelId,
  getSalesChannelName,
  isSalesChannelActive,
} from '../salesChannels/salesChannelUtils';
import { asList, getLineId, getLineName } from '../teams/teamUtils';
import {
  createEmptyProductForm,
  formToPayload,
  getDefaultTargetCurrency,
  getProductFromResult,
  getProductId,
  productToForm,
  targetCurrencyOptions,
  targetValueBasisOptions,
} from './productUtils';

export default function ProductFormScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const isManager = canManageStructure(userDetails?.user);
  const productId = route?.params?.productId || getProductId(route?.params?.product);
  const isEditing = Boolean(productId);
  const inputRefs = useRef({});
  const [form, setForm] = useState(createEmptyProductForm());
  const [lines, setLines] = useState([]);
  const [salesChannels, setSalesChannels] = useState([]);
  const [openChannels, setOpenChannels] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const channelMap = useMemo(
    () =>
      salesChannels.reduce((map, channel) => {
        const id = getSalesChannelId(channel);
        return id ? { ...map, [id]: channel } : map;
      }, {}),
    [salesChannels],
  );

  const loadInitialData = useCallback(async () => {
    if (!token || !isManager) return;

    try {
      setLoading(true);
      const [linesResult, channelsResult] = await Promise.all([
        getLines(token).catch(() => null),
        listSalesChannels(token, { status: 'active', isActive: true }),
      ]);
      setLines(asList(linesResult, ['lines']));
      setSalesChannels(asSalesChannelList(channelsResult).filter(isSalesChannelActive));

      if (productId) {
        const result = await getProductById(token, productId);
        const nextForm = productToForm(getProductFromResult(result));
        setForm(nextForm);
        setOpenChannels(nextForm.channelPricing.reduce((map, pricing, index) => ({
          ...map,
          [pricing.channelId]: index === 0,
        }), {}));
      } else if (route?.params?.product) {
        const nextForm = productToForm(route.params.product);
        setForm(nextForm);
        setOpenChannels(nextForm.channelPricing.reduce((map, pricing, index) => ({
          ...map,
          [pricing.channelId]: index === 0,
        }), {}));
      }
    } catch (error) {
      Alert.alert('Product setup failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [isManager, productId, route?.params?.product, token]);

  useEffect(() => {
    if (!isManager) {
      Alert.alert('Access denied', 'Only managers can create or edit products.');
      navigation.navigate('Products');
      return;
    }

    loadInitialData();
  }, [isManager, loadInitialData, navigation]);

  const updateField = (field) => (value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const setInputRef = (key) => (node) => {
    inputRefs.current[key] = node;
  };

  const focusInput = (key) => {
    inputRefs.current[key]?.focus?.();
  };

  const selectedChannelIds = useMemo(
    () => new Set(form.channelPricing.map((pricing) => pricing.channelId)),
    [form.channelPricing],
  );

  const toggleChannelSelection = (channel) => {
    const channelId = getSalesChannelId(channel);
    if (!channelId) return;

    setForm((current) => {
      const exists = current.channelPricing.some((pricing) => pricing.channelId === channelId);
      if (exists) {
        return {
          ...current,
          channelPricing: current.channelPricing.filter((pricing) => pricing.channelId !== channelId),
        };
      }

      return {
        ...current,
        channelPricing: [
          ...current.channelPricing,
          {
            channelId,
            channelName: channel.channelName,
            channelKey: channel.channelKey,
            focEnabled: channel.focEnabled !== false,
            cifUsd: '',
            wholesaleAed: '',
            retailAed: '',
            defaultFocPercentage: '',
            focNotes: '',
            targetValueBasis: 'cifUsd',
            targetCurrency: 'USD',
          },
        ],
      };
    });
    setOpenChannels((current) => ({ ...current, [channelId]: true }));
  };

  const updateChannelPricing = (channelId, field) => (value) => {
    setForm((current) => ({
      ...current,
      channelPricing: current.channelPricing.map((pricing) =>
        pricing.channelId === channelId ? {
          ...pricing,
          [field]: value,
          ...(field === 'targetValueBasis' ? { targetCurrency: getDefaultTargetCurrency(value) } : {}),
        } : pricing,
      ),
    }));
  };

  const toggleChannelOpen = (channelId) => {
    setOpenChannels((current) => ({ ...current, [channelId]: !current[channelId] }));
  };

  const validateForm = () => {
    if (!form.productName.trim() || !form.productNickname.trim() || !form.lineId.trim()) {
      Alert.alert('Missing product details', 'Product name, product nickname, and line are required.');
      return false;
    }

    if (!form.channelPricing.length) {
      Alert.alert('Missing sales channel', 'Select at least one sales channel for this product.');
      return false;
    }

    const seen = new Set();
    for (const pricing of form.channelPricing) {
      if (!pricing.channelId) {
        Alert.alert('Missing sales channel', 'Every selected channel must have a channel id.');
        return false;
      }
      if (seen.has(pricing.channelId)) {
        Alert.alert('Duplicate channel', 'Each sales channel can only be selected once.');
        return false;
      }
      seen.add(pricing.channelId);

      const channel = channelMap[pricing.channelId] || {};
      if (channel.focEnabled !== false) {
        const percentage = Number(pricing.defaultFocPercentage || 0);
        if (!Number.isFinite(percentage) || percentage < 0) {
          Alert.alert('Invalid FOC', `${getSalesChannelName(channel)} FOC percentage must be zero or greater.`);
          return false;
        }
      }
    }

    return true;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    const payload = formToPayload(form, channelMap);

    try {
      setSaving(true);
      if (isEditing) {
        await updateProduct(token, productId, payload);
        Alert.alert('Product updated', 'Product details have been saved.');
        navigation.navigate('ProductDetail', { productId, product: { ...payload, _id: productId } });
        return;
      }

      const result = await createProduct(token, payload);
      const product = getProductFromResult(result);
      const createdId = getProductId(product);
      Alert.alert('Product created');
      setForm(createEmptyProductForm());
      setOpenChannels({});
      if (createdId) {
        navigation.navigate('ProductDetail', { productId: createdId, product });
      } else {
        navigation.navigate('Products');
      }
    } catch (error) {
      Alert.alert(isEditing ? 'Update failed' : 'Create failed', error.message);
    } finally {
      setSaving(false);
    }
  };

  const goBack = () => {
    if (isEditing) {
      navigateBack(navigation, 'ProductDetail', { productId });
      return;
    }

    navigateBack(navigation, 'Products');
  };

  if (!isManager) {
    return null;
  }

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={goBack} style={styles.backButton}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
          </Pressable>
          <Text style={styles.title}>{isEditing ? 'Edit Product' : 'Add Product'}</Text>
          <View style={styles.backButton} />
        </View>

        {!isEditing ? (
          <Text style={styles.websiteNotice}>
            If you are looking for bulk import for your products please visit our{' '}
            <Text
              onPress={() => Linking.openURL(DEFAULT_WEBSITE_URL)}
              style={styles.websiteLink}
            >
              Website
            </Text>
          </Text>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Product Identity</Text>
          <View style={styles.twoColumn}>
            <FormInput
              autoCapitalize="words"
              label="Product Name *"
              onChangeText={updateField('productName')}
              onSubmitEditing={() => focusInput('productNickname')}
              placeholder="Aerocef 1g"
              ref={setInputRef('productName')}
              value={form.productName}
            />
            <FormInput
              autoCapitalize="characters"
              label="Product Nickname *"
              onChangeText={updateField('productNickname')}
              onSubmitEditing={() => focusInput('description')}
              placeholder="AEROCEF-1G"
              ref={setInputRef('productNickname')}
              value={form.productNickname}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Description</Text>
            <TextInput
              blurOnSubmit
              multiline
              onChangeText={updateField('description')}
              onSubmitEditing={() => focusInput('imageUrl')}
              placeholder="Injectable antibiotic"
              placeholderTextColor={colors.textMuted}
              ref={setInputRef('description')}
              returnKeyType="next"
              style={styles.textArea}
              value={form.description}
            />
          </View>

          <View style={styles.imageUploadBox}>
            <Text style={styles.label}>Product Image</Text>
            <CloudinaryImagePicker
              buttonTitle="Upload From Device"
              folder="aeroplan/product-images"
              onUploaded={(result) => updateField('imageUrl')(result.secureUrl || result.url)}
              previewSize={92}
              showPreview
            />
            <Text style={styles.helperText}>Upload is recommended. You can also paste an image URL below.</Text>
          </View>

          <FormInput
            autoCapitalize="none"
            label="Product Image URL"
            onChangeText={updateField('imageUrl')}
            onSubmitEditing={() => focusInput('lineId')}
            placeholder="https://example.com/product.png"
            ref={setInputRef('imageUrl')}
            value={form.imageUrl}
          />

          <Text style={styles.label}>Line *</Text>
          <View style={styles.lineWrap}>
            {lines.map((line) => {
              const lineId = getLineId(line);
              const selected = form.lineId === lineId;
              return (
                <Pressable
                  key={lineId}
                  onPress={() => {
                    setForm((current) => ({ ...current, lineId, lineName: getLineName(line) }));
                  }}
                  style={[styles.lineChip, selected && styles.lineChipActive]}
                >
                  <Text style={[styles.lineChipText, selected && styles.lineChipTextActive]}>
                    {getLineName(line)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <FormInput
            autoCapitalize="characters"
            label={lines.length ? 'Line ID Override' : 'Line ID *'}
            onChangeText={(value) => setForm((current) => ({ ...current, lineId: value, lineName: '' }))}
            placeholder="CARDIO"
            ref={setInputRef('lineId')}
            value={form.lineId}
          />

          <View style={styles.switchRow}>
            <View>
              <Text style={styles.label}>Active Status</Text>
              <Text style={styles.helperText}>{form.isActive ? 'Product is active' : 'Product is inactive'}</Text>
            </View>
            <Switch
              onValueChange={(value) => {
                setForm((current) => ({
                  ...current,
                  isActive: value,
                  status: value ? 'active' : 'inactive',
                }));
              }}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={form.isActive ? colors.primary : colors.textMuted}
              value={form.isActive}
            />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Sales Channels *</Text>
          <Text style={styles.helperText}>Select the channels that apply to this product.</Text>
          <View style={styles.channelSelector}>
            {salesChannels.map((channel) => {
              const channelId = getSalesChannelId(channel);
              const selected = selectedChannelIds.has(channelId);
              return (
                <Pressable
                  key={channelId}
                  onPress={() => toggleChannelSelection(channel)}
                  style={[styles.selectChannelChip, selected && styles.selectChannelChipActive]}
                >
                  <MaterialCommunityIcons
                    color={selected ? colors.white : colors.primary}
                    name={selected ? 'check-circle' : 'circle-outline'}
                    size={18}
                  />
                  <Text style={[styles.selectChannelText, selected && styles.selectChannelTextActive]}>
                    {getSalesChannelName(channel)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {!salesChannels.length && !loading ? (
            <Text style={styles.helperText}>No active sales channels are available.</Text>
          ) : null}
        </View>

        {form.channelPricing.map((pricing) => {
          const channel = channelMap[pricing.channelId] || pricing;
          return (
            <ChannelPricingSection
              channel={channel}
              focusInput={focusInput}
              key={pricing.channelId}
              onToggle={() => toggleChannelOpen(pricing.channelId)}
              open={openChannels[pricing.channelId] !== false}
              pricing={pricing}
              setInputRef={setInputRef}
              updatePricing={updateChannelPricing}
            />
          );
        })}

        <View style={styles.actions}>
          <AppButton
            onPress={goBack}
            title="Cancel"
            variant="outline"
            style={styles.actionButton}
          />
          <AppButton
            disabled={loading || saving}
            onPress={handleSave}
            title={saving ? 'Saving...' : isEditing ? 'Update Product' : 'Save Product'}
            style={styles.actionButton}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function ChannelPricingSection({
  channel,
  focusInput,
  onToggle,
  open,
  pricing,
  setInputRef,
  updatePricing,
}) {
  const channelId = pricing.channelId;
  const channelName = getSalesChannelName(channel);
  const focEnabled = channel.focEnabled !== false && pricing.focEnabled !== false;

  return (
    <View style={styles.card}>
      <Pressable onPress={onToggle} style={styles.channelHeader}>
        <View style={styles.channelIcon}>
          <MaterialCommunityIcons color={colors.primary} name="tag-outline" size={20} />
        </View>
        <View style={styles.channelTitleWrap}>
          <Text style={styles.channelTitle}>{channelName}</Text>
          <Text style={styles.channelKey}>{channel.channelKey || pricing.channelKey || 'Auto key'}</Text>
        </View>
        <Ionicons color={colors.textPrimary} name={open ? 'chevron-up' : 'chevron-down'} size={20} />
      </Pressable>
      {open ? (
        <View style={styles.channelBody}>
          <View style={styles.threeColumn}>
            <FormInput
              keyboardType="numeric"
              label="CIF USD"
              onChangeText={updatePricing(channelId, 'cifUsd')}
              onSubmitEditing={() => focusInput(`${channelId}.wholesaleAed`)}
              placeholder="10"
              ref={setInputRef(`${channelId}.cifUsd`)}
              value={pricing.cifUsd}
            />
            <FormInput
              keyboardType="numeric"
              label="Wholesale AED"
              onChangeText={updatePricing(channelId, 'wholesaleAed')}
              onSubmitEditing={() => focusInput(`${channelId}.retailAed`)}
              placeholder="45"
              ref={setInputRef(`${channelId}.wholesaleAed`)}
              value={pricing.wholesaleAed}
            />
            <FormInput
              keyboardType="numeric"
              label="Retail AED"
              onChangeText={updatePricing(channelId, 'retailAed')}
              onSubmitEditing={() => focusInput(`${channelId}.focPercentage`)}
              placeholder="60"
              ref={setInputRef(`${channelId}.retailAed`)}
              value={pricing.retailAed}
            />
          </View>
          {focEnabled ? (
            <>
              <FormInput
                keyboardType="numeric"
                label="Default FOC percentage"
                onChangeText={updatePricing(channelId, 'defaultFocPercentage')}
                onSubmitEditing={() => focusInput(`${channelId}.focNotes`)}
                placeholder="5"
                ref={setInputRef(`${channelId}.focPercentage`)}
                value={pricing.defaultFocPercentage}
              />
              <View style={styles.inputGroup}>
                <Text style={styles.label}>FOC Notes</Text>
                <TextInput
                  blurOnSubmit
                  multiline
                  onChangeText={updatePricing(channelId, 'focNotes')}
                  placeholder={`Default ${channelName} FOC`}
                  placeholderTextColor={colors.textMuted}
                  ref={setInputRef(`${channelId}.focNotes`)}
                  returnKeyType="done"
                  style={styles.notesArea}
                  value={pricing.focNotes}
                />
              </View>
            </>
          ) : (
            <Text style={styles.helperText}>FOC not applicable for this channel</Text>
          )}
          <View style={styles.targetCalculationBox}>
            <Text style={styles.targetSectionTitle}>Target Calculation</Text>
            <Text style={styles.helperText}>This value will be used later for target value calculation.</Text>
            <OptionGroup
              label="Target Value Basis"
              onSelect={updatePricing(channelId, 'targetValueBasis')}
              options={targetValueBasisOptions}
              value={pricing.targetValueBasis || 'cifUsd'}
            />
            <OptionGroup
              label="Target Currency"
              onSelect={updatePricing(channelId, 'targetCurrency')}
              options={targetCurrencyOptions.map((currency) => ({ label: currency, value: currency }))}
              value={pricing.targetCurrency || getDefaultTargetCurrency(pricing.targetValueBasis)}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function OptionGroup({ label, onSelect, options, value }) {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.optionWrap}>
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onSelect(option.value)}
              style={[styles.optionChip, selected && styles.optionChipActive]}
            >
              <Text style={[styles.optionChipText, selected && styles.optionChipTextActive]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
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
    gap: globalWidth('3%'),
    padding: globalWidth('4.1%'),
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
  card: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: globalWidth('3%'),
    padding: globalWidth('3.6%'),
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(16),
    fontWeight: '900',
  },
  twoColumn: {
    gap: globalWidth('3%'),
  },
  threeColumn: {
    gap: globalWidth('3%'),
  },
  inputGroup: {
    gap: 7,
  },
  label: {
    color: colors.textPrimary,
    fontSize: scaleFont(13),
    fontWeight: '700',
  },
  textArea: {
    backgroundColor: colors.inputBackground,
    borderColor: colors.border,
    borderRadius: 11,
    borderWidth: 1,
    color: colors.textPrimary,
    fontSize: scaleFont(14),
    minHeight: 96,
    padding: 12,
    textAlignVertical: 'top',
  },
  notesArea: {
    backgroundColor: colors.inputBackground,
    borderColor: colors.border,
    borderRadius: 11,
    borderWidth: 1,
    color: colors.textPrimary,
    fontSize: scaleFont(14),
    minHeight: 74,
    padding: 12,
    textAlignVertical: 'top',
  },
  lineWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: globalWidth('2%'),
  },
  lineChip: {
    backgroundColor: colors.surfaceSoft,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: globalWidth('3%'),
    paddingVertical: globalWidth('1.8%'),
  },
  lineChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  lineChipText: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: '800',
  },
  lineChipTextActive: {
    color: colors.white,
  },
  switchRow: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: globalWidth('3%'),
  },
  helperText: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
    marginTop: 3,
  },
  websiteNotice: {
    color: colors.textSecondary,
    fontSize: scaleFont(14),
    fontWeight: '700',
    lineHeight: 20,
    paddingVertical: 6,
    textAlign: 'center',
  },
  websiteLink: {
    color: colors.primary,
    fontWeight: '900',
    textDecorationLine: 'underline',
  },
  imageUploadBox: {
    gap: globalWidth('2%'),
  },
  channelSelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: globalWidth('2%'),
  },
  selectChannelChip: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 7,
    paddingHorizontal: globalWidth('3%'),
    paddingVertical: globalWidth('2%'),
  },
  selectChannelChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  selectChannelText: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: '900',
  },
  selectChannelTextActive: {
    color: colors.white,
  },
  channelHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: globalWidth('2.5%'),
  },
  channelIcon: {
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: 8,
    height: globalWidth('9.5%'),
    justifyContent: 'center',
    width: globalWidth('9.5%'),
  },
  channelTitleWrap: {
    flex: 1,
    gap: 2,
  },
  channelTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(15),
    fontWeight: '900',
  },
  channelKey: {
    color: colors.textSecondary,
    fontSize: scaleFont(11),
    fontWeight: '700',
  },
  channelBody: {
    gap: globalWidth('3%'),
  },
  targetCalculationBox: {
    backgroundColor: colors.surfaceSoft,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: globalWidth('2.4%'),
    padding: globalWidth('3%'),
  },
  targetSectionTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(14),
    fontWeight: '900',
  },
  optionWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: globalWidth('2%'),
  },
  optionChip: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: globalWidth('3%'),
    paddingVertical: globalWidth('1.8%'),
  },
  optionChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  optionChipText: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: '900',
  },
  optionChipTextActive: {
    color: colors.white,
  },
  actions: {
    flexDirection: 'row',
    gap: globalWidth('3%'),
    marginTop: globalWidth('3%'),
  },
  actionButton: {
    borderRadius: 8,
    flex: 1,
  },
});
