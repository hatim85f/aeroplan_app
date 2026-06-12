import { useCallback, useEffect, useState } from 'react';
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
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { navigateBack } from '../../navigation/navigationUtils';
import {
  deleteProduct,
  getProductById,
  updateProductStatus,
} from '../../store/products/productActions';
import {
  formatMoney,
  getPricingChannelKey,
  getPricingChannelName,
  getPricingFocEnabled,
  getProductChannelPricing,
  getProductFromResult,
  getProductId,
  getProductLineLabel,
  getProductName,
  getProductNickname,
  getTargetValueBasisLabel,
  normalizeTargetCurrency,
  normalizeTargetValueBasis,
  isProductActive,
} from './productUtils';

export default function ProductDetailsScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const isManager = canManageStructure(userDetails?.user);
  const initialProduct = route?.params?.product || {};
  const productId = route?.params?.productId || getProductId(initialProduct);
  const [product, setProduct] = useState(initialProduct);
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);

  const loadProduct = useCallback(async () => {
    if (!token || !productId) return;

    try {
      setLoading(true);
      const result = await getProductById(token, productId);
      setProduct(getProductFromResult(result));
    } catch (error) {
      Alert.alert('Product failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [productId, token]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  const active = isProductActive(product);
  const imageUrl = product.imageUrl || product.image || product.productImage;

  const handleStatusToggle = async () => {
    const nextActive = !active;
    try {
      setUpdating(true);
      await updateProductStatus(token, productId, {
        status: nextActive ? 'active' : 'inactive',
        isActive: nextActive,
      });
      setProduct((current) => ({
        ...current,
        status: nextActive ? 'active' : 'inactive',
        isActive: nextActive,
      }));
      Alert.alert('Product updated', `Product is now ${nextActive ? 'active' : 'inactive'}.`);
    } catch (error) {
      Alert.alert('Status update failed', error.message);
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Deactivate Product',
      `Deactivate "${getProductName(product)}"? This is a soft delete and can be reactivated later.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Deactivate',
          style: 'destructive',
          onPress: async () => {
            try {
              setUpdating(true);
              await deleteProduct(token, productId);
              Alert.alert('Product deactivated');
              navigation.navigate('Products');
            } catch (error) {
              Alert.alert('Delete failed', error.message);
            } finally {
              setUpdating(false);
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadProduct} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable onPress={() => navigateBack(navigation, 'Products')} style={styles.headerIcon}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={28} />
          </Pressable>
          <Text style={styles.title}>Product Details</Text>
          {isManager ? (
            <Pressable
              onPress={() => navigation.navigate('CreateProduct', { product, productId })}
              style={styles.editHeaderButton}
            >
              <Text style={styles.editHeaderText}>Edit Product</Text>
            </Pressable>
          ) : (
            <View style={styles.headerIcon} />
          )}
        </View>

        <View style={styles.summaryCard}>
          {imageUrl ? (
            <Image source={{ uri: imageUrl }} style={styles.productImage} />
          ) : (
            <View style={styles.productImage}>
              <MaterialCommunityIcons color={colors.primary} name="package-variant-closed" size={42} />
            </View>
          )}
          <View style={styles.summaryCopy}>
            <Text style={styles.productName}>{getProductName(product)}</Text>
            <Text style={styles.nickname}>{getProductNickname(product)}</Text>
            <Text style={styles.lineLabel}>{getProductLineLabel(product)}</Text>
            <Text style={styles.description}>{product.description || 'No description available.'}</Text>
            <Text style={active ? styles.activePill : styles.inactivePill}>{active ? 'Active' : 'Inactive'}</Text>
          </View>
        </View>

        {isManager ? (
          <View style={styles.actionRow}>
            <Pressable
              disabled={updating}
              onPress={handleStatusToggle}
              style={styles.outlineAction}
            >
              <Ionicons color={colors.primary} name={active ? 'pause-circle-outline' : 'play-circle-outline'} size={18} />
              <Text style={styles.outlineActionText}>{active ? 'Deactivate' : 'Activate'}</Text>
            </Pressable>
            <Pressable disabled={updating} onPress={handleDelete} style={styles.dangerAction}>
              <Ionicons color={colors.danger} name="trash-outline" size={18} />
              <Text style={styles.dangerActionText}>Delete</Text>
            </Pressable>
          </View>
        ) : null}

        {getProductChannelPricing(product).map((pricing, index) => (
          <ChannelCard
            key={pricing.channelId || pricing.channelKey || index}
            pricing={pricing}
          />
        ))}
        {!getProductChannelPricing(product).length ? (
          <View style={styles.channelCard}>
            <Text style={styles.channelTitle}>No sales channels</Text>
            <Text style={styles.focNotes}>This product has no channel pricing configured.</Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function ChannelCard({ pricing = {} }) {
  const focEnabled = getPricingFocEnabled(pricing);
  const focPercentage = pricing.defaultFocPercentage ?? pricing.defaultFoc?.percentage ?? 0;
  const targetValueBasis = normalizeTargetValueBasis(pricing.targetValueBasis);
  const targetCurrency = normalizeTargetCurrency(pricing.targetCurrency, targetValueBasis);

  return (
    <View style={styles.channelCard}>
      <View style={styles.channelTitleRow}>
        <View style={styles.channelIcon}>
          <MaterialCommunityIcons color={colors.primary} name="tag-outline" size={22} />
        </View>
        <View style={styles.channelHeading}>
          <Text style={styles.channelTitle}>{getPricingChannelName(pricing)}</Text>
          <Text style={styles.channelKey}>{getPricingChannelKey(pricing) || 'Channel key'}</Text>
        </View>
      </View>
      <View style={styles.priceGrid}>
        <Metric label="CIF USD" value={`$${formatMoney(pricing.cifUsd)}`} />
        <Metric label="Wholesale AED" value={formatMoney(pricing.wholesaleAed)} />
        <Metric label="Retail AED" value={formatMoney(pricing.retailAed)} />
        <Metric label="FOC Status" value={focEnabled ? `${formatMoney(focPercentage)}%` : 'Not applicable'} />
      </View>
      {focEnabled && pricing.focNotes ? <Text style={styles.focNotes}>{pricing.focNotes}</Text> : null}
      <View style={styles.targetCalculationRow}>
        <MaterialCommunityIcons color={colors.primary} name="calculator-variant-outline" size={17} />
        <Text style={styles.targetCalculationText}>
          Target Calculation: {getTargetValueBasisLabel(targetValueBasis)} / {targetCurrency}
        </Text>
      </View>
    </View>
  );
}

function Metric({ label, value }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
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
  editHeaderButton: {
    alignItems: 'center',
    borderColor: colors.primary,
    borderRadius: 8,
    borderWidth: 1.2,
    minHeight: globalWidth('10%'),
    justifyContent: 'center',
    paddingHorizontal: globalWidth('3%'),
  },
  editHeaderText: {
    color: colors.primary,
    fontSize: scaleFont(12),
    fontWeight: '900',
  },
  summaryCard: {
    alignItems: 'flex-start',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: globalWidth('4%'),
    padding: globalWidth('4%'),
  },
  productImage: {
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: 8,
    height: globalWidth('28%'),
    justifyContent: 'center',
    overflow: 'hidden',
    width: globalWidth('28%'),
  },
  summaryCopy: {
    flex: 1,
    gap: 7,
  },
  productName: {
    color: colors.textPrimary,
    fontSize: scaleFont(24),
    fontWeight: '900',
  },
  nickname: {
    color: colors.textPrimary,
    fontSize: scaleFont(14),
    fontWeight: '800',
  },
  lineLabel: {
    color: colors.primary,
    fontSize: scaleFont(13),
    fontWeight: '800',
  },
  description: {
    color: colors.textSecondary,
    fontSize: scaleFont(13),
    lineHeight: 18,
  },
  activePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#dff8ec',
    borderRadius: 7,
    color: '#087a45',
    fontSize: scaleFont(12),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: globalWidth('2.6%'),
    paddingVertical: globalWidth('1.5%'),
  },
  inactivePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#f0f2f7',
    borderRadius: 7,
    color: colors.textSecondary,
    fontSize: scaleFont(12),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: globalWidth('2.6%'),
    paddingVertical: globalWidth('1.5%'),
  },
  actionRow: {
    flexDirection: 'row',
    gap: globalWidth('3%'),
  },
  outlineAction: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.primary,
    borderRadius: 8,
    borderWidth: 1.4,
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: globalWidth('11.5%'),
  },
  outlineActionText: {
    color: colors.primary,
    fontSize: scaleFont(13),
    fontWeight: '900',
  },
  dangerAction: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.danger,
    borderRadius: 8,
    borderWidth: 1.4,
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: globalWidth('11.5%'),
  },
  dangerActionText: {
    color: colors.danger,
    fontSize: scaleFont(13),
    fontWeight: '900',
  },
  channelCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: globalWidth('3%'),
    padding: globalWidth('3.6%'),
  },
  channelTitleRow: {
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
  channelHeading: {
    flex: 1,
    gap: 2,
  },
  channelTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(16),
    fontWeight: '900',
  },
  channelKey: {
    color: colors.textSecondary,
    fontSize: scaleFont(11),
    fontWeight: '700',
  },
  priceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: globalWidth('3%'),
  },
  metric: {
    borderRightColor: colors.border,
    borderRightWidth: 1,
    flexBasis: '50%',
    gap: 4,
    paddingRight: globalWidth('2%'),
  },
  metricLabel: {
    color: colors.textSecondary,
    fontSize: scaleFont(11),
    fontWeight: '800',
  },
  metricValue: {
    color: colors.textPrimary,
    fontSize: scaleFont(18),
    fontWeight: '900',
  },
  focNotes: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
    lineHeight: 18,
  },
  targetCalculationRow: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderRadius: 8,
    flexDirection: 'row',
    gap: 7,
    paddingHorizontal: globalWidth('3%'),
    paddingVertical: globalWidth('2%'),
  },
  targetCalculationText: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(12),
    fontWeight: '800',
  },
});
