import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { getLines } from '../../store/teams/teamActions';
import { listProducts } from '../../store/products/productActions';
import { asList, getLineId, getLineName } from '../teams/teamUtils';
import {
  asProductList,
  formatMoney,
  getProductId,
  getProductLineLabel,
  getProductName,
  getProductNickname,
  isProductActive,
  productChannels,
} from './productUtils';

const pageSize = 20;

export default function ProductsListScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const isManager = canManageStructure(userDetails?.user);
  const [products, setProducts] = useState([]);
  const [lines, setLines] = useState([]);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [selectedLineId, setSelectedLineId] = useState('');
  const [status, setStatus] = useState(isManager ? '' : 'active');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(false);

  const lineMap = useMemo(
    () =>
      lines.reduce((map, line) => ({
        ...map,
        [getLineId(line)]: getLineName(line),
      }), {}),
    [lines],
  );

  const loadLines = useCallback(async () => {
    if (!token) return;

    try {
      const result = await getLines(token);
      setLines(asList(result, ['lines']));
    } catch {
      setLines([]);
    }
  }, [token]);

  const loadProducts = useCallback(async () => {
    if (!token) return;

    try {
      setLoading(true);
      const result = await listProducts(token, {
        page,
        limit: pageSize,
        search: appliedSearch,
        lineId: selectedLineId,
        status: isManager ? status : 'active',
      });
      const nextProducts = asProductList(result).filter((product) =>
        isManager ? true : isProductActive(product),
      );

      setProducts(nextProducts);
      setPagination(result.pagination || result.data?.pagination || { page, pages: 1, total: nextProducts.length });
    } catch (error) {
      Alert.alert('Products failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, isManager, page, selectedLineId, status, token]);

  useFocusEffect(useCallback(() => {
    loadProducts();
    loadLines();
  }, [loadLines, loadProducts]));

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setAppliedSearch(search.trim());
    }, 400);

    return () => clearTimeout(timer);
  }, [search]);

  const visibleProducts = useMemo(() => {
    const normalized = appliedSearch.toLowerCase();
    const filteredProducts = normalized
      ? products.filter((product) =>
          [getProductName(product), getProductNickname(product)]
            .join(' ')
            .toLowerCase()
            .includes(normalized),
        )
      : products;

    return [...filteredProducts].sort((a, b) => getProductName(a).localeCompare(getProductName(b)));
  }, [appliedSearch, products]);

  const canGoBack = page > 1;
  const canGoForward = page < Number(pagination.pages || 1);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <FlatList
        contentContainerStyle={styles.container}
        data={visibleProducts}
        keyExtractor={(item, index) => getProductId(item) || `${getProductName(item)}-${index}`}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Pressable onPress={() => navigation.openDrawer()} style={styles.iconButton}>
                <Ionicons color={colors.textPrimary} name="menu" size={27} />
              </Pressable>
              <View style={styles.headerCopy}>
                <Text style={styles.title}>Products</Text>
                <Text style={styles.subtitle}>Manage product prices and FOC defaults</Text>
              </View>
              {isManager ? (
                <AppButton
                  onPress={() => navigation.navigate('CreateProduct')}
                  title="+  Add Product"
                  style={styles.addButton}
                />
              ) : null}
            </View>

            <View style={styles.searchBox}>
              <Ionicons color={colors.textMuted} name="search" size={19} />
              <TextInput
                onChangeText={setSearch}
                placeholder="Search products..."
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
              <FilterChip active={!selectedLineId} label="All Lines" onPress={() => setSelectedLineId('')} />
              {lines.map((line) => {
                const lineId = getLineId(line);
                return (
                  <FilterChip
                    active={selectedLineId === lineId}
                    key={lineId}
                    label={getLineName(line)}
                    onPress={() => {
                      setPage(1);
                      setSelectedLineId(lineId);
                    }}
                  />
                );
              })}
            </View>

            {isManager ? (
              <View style={styles.filterWrap}>
                {[
                  { label: 'All Status', value: '' },
                  { label: 'Active', value: 'active' },
                  { label: 'Inactive', value: 'inactive' },
                ].map((option) => (
                  <FilterChip
                    active={status === option.value}
                    key={option.label}
                    label={option.label}
                    onPress={() => {
                      setPage(1);
                      setStatus(option.value);
                    }}
                  />
                ))}
              </View>
            ) : null}

            <View style={styles.listMeta}>
              <Text style={styles.totalText}>{pagination.total || visibleProducts.length} Products</Text>
              <Text style={styles.totalText}>Page {pagination.page || page} of {Math.max(1, pagination.pages || 1)}</Text>
            </View>
          </>
        }
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadProducts} />}
        renderItem={({ item }) => (
          <ProductCard
            isManager={isManager}
            lineMap={lineMap}
            onPress={() => navigation.navigate('ProductDetail', { productId: getProductId(item), product: item })}
            product={item}
          />
        )}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No products found</Text>
              <Text style={styles.emptyText}>Try another search or filter.</Text>
            </View>
          ) : null
        }
        ListFooterComponent={
          <View style={styles.paginationRow}>
            <Pressable
              disabled={!canGoBack}
              onPress={() => setPage((current) => Math.max(1, current - 1))}
              style={[styles.pageButton, !canGoBack && styles.pageButtonDisabled]}
            >
              <Ionicons color={colors.primary} name="chevron-back" size={18} />
              <Text style={styles.pageButtonText}>Prev</Text>
            </Pressable>
            <Pressable
              disabled={!canGoForward}
              onPress={() => setPage((current) => current + 1)}
              style={[styles.pageButton, !canGoForward && styles.pageButtonDisabled]}
            >
              <Text style={styles.pageButtonText}>Next</Text>
              <Ionicons color={colors.primary} name="chevron-forward" size={18} />
            </Pressable>
          </View>
        }
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

function FilterChip({ active, label, onPress }) {
  return (
    <Pressable onPress={onPress} style={[styles.filterChip, active && styles.filterChipActive]}>
      <Text style={[styles.filterText, active && styles.filterTextActive]}>{label}</Text>
    </Pressable>
  );
}

function ProductCard({ isManager, lineMap, onPress, product }) {
  const active = isProductActive(product);
  const imageUrl = product.imageUrl || product.image || product.productImage;

  return (
    <Pressable onPress={onPress} style={styles.productCard}>
      {imageUrl ? (
        <Image source={{ uri: imageUrl }} style={styles.productImage} />
      ) : (
        <View style={styles.productImage}>
          <MaterialCommunityIcons color={colors.primary} name="package-variant-closed" size={30} />
        </View>
      )}
      <View style={styles.productBody}>
        <View style={styles.productTop}>
          <Text numberOfLines={1} style={styles.productName}>{getProductName(product)}</Text>
          {isManager ? (
            <Text style={active ? styles.activePill : styles.inactivePill}>
              {active ? 'Active' : 'Inactive'}
            </Text>
          ) : null}
        </View>
        <Text numberOfLines={1} style={styles.nickname}>{getProductNickname(product)}</Text>
        <Text numberOfLines={1} style={styles.lineText}>{getProductLineLabel(product, lineMap)}</Text>
        <View style={styles.channelRow}>
          {productChannels.map((channel) => (
            <View key={channel.key} style={styles.channelItem}>
              <Text style={styles.channelLabel}>{channel.label}</Text>
              <Text style={styles.channelValue}>${formatMoney(product.prices?.[channel.key]?.cifUsd)} / Cif</Text>
            </View>
          ))}
        </View>
      </View>
      <Ionicons color={colors.textPrimary} name="chevron-forward" size={22} />
    </Pressable>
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
    gap: globalWidth('3%'),
  },
  iconButton: {
    alignItems: 'center',
    height: globalWidth('11.3%'),
    justifyContent: 'center',
    width: globalWidth('11.3%'),
  },
  headerCopy: {
    flex: 1,
  },
  title: {
    color: colors.textPrimary,
    fontSize: scaleFont(22),
    fontWeight: '900',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
    marginTop: 3,
  },
  addButton: {
    borderRadius: 8,
    minHeight: globalWidth('10.8%'),
    width: globalWidth('34%'),
  },
  searchBox: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: globalWidth('2%'),
    minHeight: globalWidth('12.3%'),
    paddingHorizontal: globalWidth('3%'),
  },
  searchInput: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(13),
  },
  filterWrap: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: globalWidth('2%'),
    justifyContent: 'center',
    paddingVertical: 15,
  },
  filterChip: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: globalWidth('3.2%'),
    paddingVertical: 15,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: '800',
  },
  filterTextActive: {
    color: colors.white,
  },
  listMeta: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  totalText: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
    fontWeight: '800',
  },
  productCard: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: globalWidth('3%'),
    padding: globalWidth('3%'),
  },
  productImage: {
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: 8,
    height: globalWidth('18%'),
    justifyContent: 'center',
    overflow: 'hidden',
    width: globalWidth('18%'),
  },
  productBody: {
    flex: 1,
    gap: 4,
  },
  productTop: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  productName: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(16),
    fontWeight: '900',
  },
  nickname: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: '800',
  },
  lineText: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
  },
  channelRow: {
    flexDirection: 'row',
    gap: globalWidth('2%'),
    marginTop: 4,
  },
  channelItem: {
    borderRightColor: colors.border,
    borderRightWidth: 1,
    flex: 1,
  },
  channelLabel: {
    color: colors.textSecondary,
    fontSize: scaleFont(10),
    fontWeight: '800',
  },
  channelValue: {
    color: colors.textPrimary,
    fontSize: scaleFont(11),
    fontWeight: '900',
    marginTop: 2,
  },
  activePill: {
    backgroundColor: '#dff8ec',
    borderRadius: 7,
    color: '#087a45',
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: globalWidth('2%'),
    paddingVertical: globalWidth('1.3%'),
  },
  inactivePill: {
    backgroundColor: '#f0f2f7',
    borderRadius: 7,
    color: colors.textSecondary,
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: globalWidth('2%'),
    paddingVertical: globalWidth('1.3%'),
  },
  emptyCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
    padding: globalWidth('4.6%'),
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
  paginationRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  pageButton: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: globalWidth('1%'),
    minHeight: globalWidth('10.3%'),
    paddingHorizontal: globalWidth('3%'),
  },
  pageButtonDisabled: {
    opacity: 0.45,
  },
  pageButtonText: {
    color: colors.primary,
    fontSize: scaleFont(12),
    fontWeight: '900',
  },
});
