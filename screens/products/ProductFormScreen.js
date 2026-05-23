import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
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
import { createProduct, getProductById, updateProduct } from '../../store/products/productActions';
import { getLines } from '../../store/teams/teamActions';
import { asList, getLineId, getLineName } from '../teams/teamUtils';
import {
  createEmptyProductForm,
  formToPayload,
  getProductFromResult,
  getProductId,
  productChannels,
  productToForm,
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
  const [openChannels, setOpenChannels] = useState({
    direct: true,
    upp: false,
    institutional: false,
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadInitialData = useCallback(async () => {
    if (!token || !isManager) return;

    try {
      setLoading(true);
      const linesResult = await getLines(token).catch(() => null);
      setLines(asList(linesResult, ['lines']));

      if (productId) {
        const result = await getProductById(token, productId);
        setForm(productToForm(getProductFromResult(result)));
      } else if (route?.params?.product) {
        setForm(productToForm(route.params.product));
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

  const updatePrice = (channel, field) => (value) => {
    setForm((current) => ({
      ...current,
      prices: {
        ...current.prices,
        [channel]: {
          ...current.prices[channel],
          [field]: value,
        },
      },
    }));
  };

  const updateFoc = (channel, field) => (value) => {
    setForm((current) => ({
      ...current,
      defaultFoc: {
        ...current.defaultFoc,
        [channel]: {
          ...current.defaultFoc[channel],
          [field]: value,
        },
      },
    }));
  };

  const toggleChannel = (channel) => {
    setOpenChannels((current) => ({ ...current, [channel]: !current[channel] }));
  };

  const openChannelAndFocus = (channel, field) => {
    setOpenChannels((current) => ({ ...current, [channel]: true }));
    setTimeout(() => focusInput(`${channel}.${field}`), 80);
  };

  const validateForm = () => {
    if (!form.productName.trim() || !form.productNickname.trim() || !form.lineId.trim()) {
      Alert.alert('Missing product details', 'Product name, product nickname, and line are required.');
      return false;
    }

    for (const channel of productChannels) {
      const percentage = Number(form.defaultFoc[channel.key].percentage || 0);
      if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
        Alert.alert('Invalid FOC', `${channel.label} FOC percentage must be between 0 and 100.`);
        return false;
      }
    }

    return true;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    const payload = formToPayload(form);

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
      setOpenChannels({
        direct: true,
        upp: false,
        institutional: false,
      });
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
      navigation.navigate('ProductDetail', { productId, product: { ...formToPayload(form), _id: productId } });
      return;
    }

    navigation.navigate('Products');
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
                  onPress={() => updateField('lineId')(lineId)}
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
            onChangeText={updateField('lineId')}
            onSubmitEditing={() => focusInput('direct.cifUsd')}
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

        {productChannels.map((channel) => (
          <ChannelSection
            channel={channel}
            focusInput={focusInput}
            form={form}
            key={channel.key}
            openChannelAndFocus={openChannelAndFocus}
            onToggle={() => toggleChannel(channel.key)}
            open={openChannels[channel.key]}
            setInputRef={setInputRef}
            updateFoc={updateFoc}
            updatePrice={updatePrice}
          />
        ))}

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

function ChannelSection({
  channel,
  focusInput,
  form,
  onToggle,
  open,
  openChannelAndFocus,
  setInputRef,
  updateFoc,
  updatePrice,
}) {
  const nextChannel = channel.key === 'direct' ? 'upp' : channel.key === 'upp' ? 'institutional' : null;

  return (
    <View style={styles.card}>
      <Pressable onPress={onToggle} style={styles.channelHeader}>
        <View style={[styles.channelIcon, { backgroundColor: channel.color }]}>
          <MaterialCommunityIcons color={colors.white} name={channel.icon} size={20} />
        </View>
        <Text style={styles.channelTitle}>{channel.label} Prices</Text>
        <Ionicons color={colors.textPrimary} name={open ? 'chevron-up' : 'chevron-down'} size={20} />
      </Pressable>
      {open ? (
        <View style={styles.channelBody}>
          <View style={styles.threeColumn}>
            <FormInput
              keyboardType="numeric"
              label="CIF USD"
              onChangeText={updatePrice(channel.key, 'cifUsd')}
              onSubmitEditing={() => focusInput(`${channel.key}.wholesaleAed`)}
              placeholder="10"
              ref={setInputRef(`${channel.key}.cifUsd`)}
              value={form.prices[channel.key].cifUsd}
            />
            <FormInput
              keyboardType="numeric"
              label="Wholesale AED"
              onChangeText={updatePrice(channel.key, 'wholesaleAed')}
              onSubmitEditing={() => focusInput(`${channel.key}.retailAed`)}
              placeholder="45"
              ref={setInputRef(`${channel.key}.wholesaleAed`)}
              value={form.prices[channel.key].wholesaleAed}
            />
            <FormInput
              keyboardType="numeric"
              label="Retail AED"
              onChangeText={updatePrice(channel.key, 'retailAed')}
              onSubmitEditing={() => focusInput(`${channel.key}.focPercentage`)}
              placeholder="60"
              ref={setInputRef(`${channel.key}.retailAed`)}
              value={form.prices[channel.key].retailAed}
            />
          </View>
          <FormInput
            keyboardType="numeric"
            label="Default FOC (%)"
            onChangeText={updateFoc(channel.key, 'percentage')}
            onSubmitEditing={() => focusInput(`${channel.key}.focNotes`)}
            placeholder="5"
            ref={setInputRef(`${channel.key}.focPercentage`)}
            value={form.defaultFoc[channel.key].percentage}
          />
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Default FOC Notes</Text>
            <TextInput
              blurOnSubmit
              multiline
              onChangeText={updateFoc(channel.key, 'notes')}
              onSubmitEditing={() => {
                if (nextChannel) {
                  openChannelAndFocus(nextChannel, 'cifUsd');
                }
              }}
              placeholder={`Default ${channel.label} FOC`}
              placeholderTextColor={colors.textMuted}
              ref={setInputRef(`${channel.key}.focNotes`)}
              returnKeyType={nextChannel ? 'next' : 'done'}
              style={styles.notesArea}
              value={form.defaultFoc[channel.key].notes}
            />
          </View>
        </View>
      ) : null}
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
  imageUploadBox: {
    gap: globalWidth('2%'),
  },
  channelHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: globalWidth('2.5%'),
  },
  channelIcon: {
    alignItems: 'center',
    borderRadius: 8,
    height: globalWidth('9.5%'),
    justifyContent: 'center',
    width: globalWidth('9.5%'),
  },
  channelTitle: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(15),
    fontWeight: '900',
  },
  channelBody: {
    gap: globalWidth('3%'),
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
