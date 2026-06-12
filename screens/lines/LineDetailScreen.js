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

import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { getDisplayName, getProfilePicture } from '../../constants/profile';
import { navigateBack } from '../../navigation/navigationUtils';
import { createTeamInvitation } from '../../store/teamInvitations/teamInvitationActions';
import {
  assignProductsToLine,
  deleteLine,
  getLine,
  getLineProducts,
  removeLineMember,
} from '../../store/teams/teamActions';
import { listProducts } from '../../store/products/productActions';
import {
  asProductList,
  getProductId,
  getProductLineLabel,
  getProductName,
  getProductNickname,
} from '../products/productUtils';
import { asList, getInitials, getLineLogo, getLineName } from '../teams/teamUtils';

export default function LineDetailScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const isManager = canManageStructure(userDetails?.user);
  const initialLine = route.params?.line || {};
  const lineId = initialLine.lineId || initialLine.id || initialLine._id;

  const [lineData, setLineData] = useState(initialLine);
  const [members, setMembers] = useState(asList(initialLine.members, []));
  const [lineProducts, setLineProducts] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [memberQuery, setMemberQuery] = useState('');
  const [productQuery, setProductQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [appId, setAppId] = useState('');
  const [inviting, setInviting] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const [assigningProducts, setAssigningProducts] = useState(false);
  const [savingProducts, setSavingProducts] = useState(false);
  const [selectedProductIds, setSelectedProductIds] = useState([]);

  const loadLine = useCallback(async () => {
    if (!token || !lineId) return;
    try {
      setLoading(true);
      const [result, productsResult] = await Promise.all([
        getLine(token, lineId),
        getLineProducts(token, lineId).catch(() => null),
      ]);
      const line = result?.data?.line || result?.data || result || {};
      if (line.lineId || line.lineName || line._id) {
        setLineData(line);
      }
      setMembers(asList(line, ['members']));
      setLineProducts(getProductsFromLineResult(productsResult));
    } catch {
      // fall back to route params silently
    } finally {
      setLoading(false);
    }
  }, [lineId, token]);

  useEffect(() => {
    loadLine();
  }, [loadLine]);

  const filteredMembers = useMemo(() => {
    let list = members;
    if (activeFilter === 'active') {
      list = list.filter((m) => m.isActive !== false && m.status !== 'inactive');
    } else if (activeFilter === 'inactive') {
      list = list.filter((m) => m.isActive === false || m.status === 'inactive');
    }
    const q = memberQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((m) =>
      [getDisplayName(m), m.appId, m.email]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [members, memberQuery, activeFilter]);

  const assignedProductIds = useMemo(
    () => new Set(lineProducts.map((product) => getProductId(product)).filter(Boolean)),
    [lineProducts],
  );

  const selectableProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    const list = allProducts.length ? allProducts : lineProducts;
    if (!q) return list;
    return list.filter((product) =>
      [getProductName(product), getProductNickname(product), product.lineName, product.lineId]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [allProducts, lineProducts, productQuery]);

  const handleSendInvite = async () => {
    const repAppId = appId.trim();
    if (!repAppId || !lineId) {
      Alert.alert('Missing details', 'App ID and line are required.');
      return;
    }
    try {
      setInviting(true);
      await createTeamInvitation(token, {
        appId: repAppId,
        lineId,
        message: `Please join the ${getLineName(lineData)} line`,
      });
      setAppId('');
      Alert.alert('Invitation sent');
    } catch (error) {
      Alert.alert('Invite failed', error.message);
    } finally {
      setInviting(false);
    }
  };

  const handleEditLine = () => {
    navigation.navigate('CreateLine', { line: lineData });
  };

  const handleDeleteLine = () => {
    Alert.alert(
      'Delete Line',
      `Are you sure you want to delete "${getLineName(lineData)}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteLine(token, lineId);
              navigation.navigate('Lines');
            } catch (error) {
              Alert.alert('Cannot delete line', error.message);
            }
          },
        },
      ],
    );
  };

  const openProductAssignment = async () => {
    try {
      setAssigningProducts(true);
      setSelectedProductIds(lineProducts.map((product) => getProductId(product)).filter(Boolean));
      if (!allProducts.length) {
        const result = await listProducts(token, { page: 1, limit: 500, status: 'active' });
        setAllProducts(asProductList(result));
      }
    } catch (error) {
      Alert.alert('Products failed', error.message);
    }
  };

  const cancelProductAssignment = () => {
    setAssigningProducts(false);
    setProductQuery('');
    setSelectedProductIds([]);
  };

  const toggleProduct = (product) => {
    const productId = getProductId(product);
    if (!productId || assignedProductIds.has(productId)) return;
    setSelectedProductIds((current) =>
      current.includes(productId)
        ? current.filter((id) => id !== productId)
        : [...current, productId],
    );
  };

  const saveLineProducts = async () => {
    if (!selectedProductIds.length) {
      Alert.alert('No products selected', 'Select at least one product for this line.');
      return;
    }
    try {
      setSavingProducts(true);
      await assignProductsToLine(token, currentLineId, selectedProductIds);
      const result = await getLineProducts(token, currentLineId);
      setLineProducts(getProductsFromLineResult(result));
      cancelProductAssignment();
      Alert.alert('Products updated', 'Products have been assigned to this line.');
    } catch (error) {
      Alert.alert('Assign products failed', error.message);
    } finally {
      setSavingProducts(false);
    }
  };

  const handleRemoveMember = (member) => {
    const name = getDisplayName(member, 'this member');
    Alert.alert(
      'Remove Member',
      `Remove ${name} from this line? If their team belongs to this line, their team assignment will also be cleared.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            const userId = member._id || member.id;
            try {
              setRemovingId(userId);
              await removeLineMember(token, lineId, userId);
              setMembers((prev) => prev.filter((m) => (m._id || m.id) !== userId));
              setLineData((prev) => ({
                ...prev,
                numberOfMembers: Math.max(0, (Number(prev.numberOfMembers) || 1) - 1),
              }));
            } catch (error) {
              Alert.alert('Remove failed', error.message);
            } finally {
              setRemovingId(null);
            }
          },
        },
      ],
    );
  };

  const currentLineId = lineData.lineId || lineData.id || lineData._id;
  const memberCount = members.length > 0 ? members.length : (lineData.numberOfMembers ?? 0);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadLine} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable onPress={() => navigateBack(navigation, 'Lines')} style={styles.headerIcon}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={28} />
          </Pressable>
          <Text style={styles.title}>Line Details</Text>
          {isManager ? (
            <Pressable onPress={handleEditLine} style={styles.headerIcon}>
              <Ionicons color={colors.textPrimary} name="create-outline" size={24} />
            </Pressable>
          ) : (
            <Pressable onPress={() => navigation.navigate('TeamInvitations')} style={styles.headerIcon}>
              <Ionicons color={colors.textPrimary} name="notifications-outline" size={24} />
            </Pressable>
          )}
        </View>

        <View style={styles.detailCard}>
          <View style={styles.lineTop}>
            <LineLogo line={lineData} />
            <View style={styles.lineCopy}>
              <Text style={styles.lineName}>{getLineName(lineData)}</Text>
              <Text style={styles.lineSubtitle}>{lineData.description || 'No description'}</Text>
              <Text
                style={
                  lineData.isActive === false || lineData.status === 'inactive'
                    ? styles.inactivePill
                    : styles.activePill
                }
              >
                {lineData.isActive === false || lineData.status === 'inactive' ? 'Inactive' : 'Active'}
              </Text>
            </View>
          </View>

          <View style={styles.metricsRow}>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Line ID</Text>
              <Text style={styles.metricValueSmall}>{currentLineId || '-'}</Text>
              <View style={styles.metricCaptionRow}>
                <Ionicons color={colors.textSecondary} name="layers-outline" size={20} />
                <Text style={styles.metricCaption}>Product group identifier</Text>
              </View>
            </View>
            <View style={styles.verticalDivider} />
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Members</Text>
              <Text style={styles.metricValue}>{memberCount}</Text>
              <View style={styles.metricCaptionRow}>
                <Ionicons color={colors.textSecondary} name="person-outline" size={20} />
                <Text style={styles.metricCaption}>Reps assigned to this line</Text>
              </View>
            </View>
          </View>
        </View>

        {isManager ? (
          <View style={styles.actionRow}>
            <Pressable onPress={handleEditLine} style={styles.editButton}>
              <Ionicons color={colors.primary} name="create-outline" size={18} />
              <Text style={styles.editButtonText}>Edit Line</Text>
            </Pressable>
            <Pressable onPress={handleDeleteLine} style={styles.dangerButton}>
              <Ionicons color={colors.danger} name="trash-outline" size={18} />
              <Text style={styles.dangerButtonText}>Delete Line</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.productsCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardHeaderCopy}>
              <Text style={styles.sectionTitle}>Line Products ({lineProducts.length})</Text>
              <Text style={styles.metricCaption}>Product metadata for planning and line analysis.</Text>
            </View>
            {isManager ? (
              <Pressable
                disabled={savingProducts}
                hitSlop={8}
                onPress={openProductAssignment}
                style={[styles.assignProductsButton, savingProducts && styles.inviteButtonDisabled]}
              >
                <Ionicons color={colors.white} name="swap-horizontal-outline" size={17} />
                <Text style={styles.assignProductsButtonText}>Assign products to line</Text>
              </Pressable>
            ) : null}
          </View>

          {assigningProducts ? (
            <View style={styles.productAssignPanel}>
              <View style={styles.searchBox}>
                <Ionicons color={colors.textMuted} name="search" size={18} />
                <TextInput
                  onChangeText={setProductQuery}
                  placeholder="Search products..."
                  placeholderTextColor={colors.textMuted}
                  style={styles.searchInput}
                  value={productQuery}
                />
                {productQuery ? (
                  <Pressable onPress={() => setProductQuery('')}>
                    <Ionicons color={colors.textMuted} name="close-circle" size={18} />
                  </Pressable>
                ) : null}
              </View>
              <Text style={styles.selectionHint}>{selectedProductIds.length} selected</Text>
              {selectableProducts.map((product) => {
                const productId = getProductId(product);
                const alreadyAssigned = assignedProductIds.has(productId);
                const selected = selectedProductIds.includes(productId);
                return (
                  <Pressable
                    disabled={alreadyAssigned}
                    key={productId}
                    onPress={() => toggleProduct(product)}
                    style={[
                      styles.productOption,
                      selected && styles.productOptionSelected,
                      alreadyAssigned && styles.productOptionDisabled,
                    ]}
                  >
                    <View style={styles.productOptionCopy}>
                      <Text style={styles.productOptionTitle}>{getProductName(product)}</Text>
                      <Text style={styles.productOptionMeta}>
                        {getProductNickname(product)} · {alreadyAssigned ? 'Already in this line' : getProductLineLabel(product)}
                      </Text>
                    </View>
                    <Ionicons
                      color={selected ? colors.primary : colors.textMuted}
                      name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                      size={21}
                    />
                  </Pressable>
                );
              })}
              {!selectableProducts.length ? <Text style={styles.emptyText}>No products found.</Text> : null}
              <View style={styles.productAssignActions}>
                <Pressable disabled={savingProducts} onPress={cancelProductAssignment} style={styles.productCancelButton}>
                  <Text style={styles.productCancelText}>Cancel</Text>
                </Pressable>
                <Pressable disabled={savingProducts} onPress={saveLineProducts} style={styles.productSaveButton}>
                  <Text style={styles.productSaveText}>{savingProducts ? 'Saving...' : 'Save line products'}</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {lineProducts.map((product) => (
            <ProductRow key={getProductId(product)} product={product} />
          ))}
          {!lineProducts.length ? <Text style={styles.emptyText}>No products assigned to this line yet.</Text> : null}
        </View>

        {isManager ? (
          <View style={styles.inviteCard}>
            <Text style={styles.sectionTitle}>Invite Rep To Line</Text>
            <Text style={styles.metricCaption}>
              Send a line invitation using the representative App ID.
            </Text>
            <View style={styles.inviteRow}>
              <TextInput
                autoCapitalize="characters"
                onChangeText={setAppId}
                placeholder="AP-123456"
                placeholderTextColor={colors.textMuted}
                style={styles.inviteInput}
                value={appId}
              />
              <Pressable
                disabled={inviting}
                onPress={handleSendInvite}
                style={[styles.inviteButton, inviting && styles.inviteButtonDisabled]}
              >
                <Text style={styles.inviteButtonText}>{inviting ? 'Sending...' : 'Invite'}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <View style={styles.membersCard}>
          <Text style={styles.sectionTitle}>Members ({filteredMembers.length})</Text>

          <View style={styles.searchBox}>
            <Ionicons color={colors.textMuted} name="search" size={18} />
            <TextInput
              onChangeText={setMemberQuery}
              placeholder="Search by name or App ID..."
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
              value={memberQuery}
            />
            {memberQuery ? (
              <Pressable onPress={() => setMemberQuery('')}>
                <Ionicons color={colors.textMuted} name="close-circle" size={18} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.filterRow}>
            {['all', 'active', 'inactive'].map((f) => (
              <Pressable
                key={f}
                onPress={() => setActiveFilter(f)}
                style={[styles.filterPill, activeFilter === f && styles.filterPillActive]}
              >
                <Text style={[styles.filterPillText, activeFilter === f && styles.filterPillTextActive]}>
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>

          {filteredMembers.map((member) => (
            <MemberRow
              key={member._id || member.id || member.appId}
              isManager={isManager}
              member={member}
              onRemove={() => handleRemoveMember(member)}
              removing={removingId === (member._id || member.id)}
            />
          ))}

          {!filteredMembers.length ? (
            <Text style={styles.emptyText}>
              {memberQuery || activeFilter !== 'all'
                ? 'No members match your search.'
                : 'No members assigned yet.'}
            </Text>
          ) : null}
        </View>

        <View style={styles.aboutCard}>
          <Ionicons color={colors.primary} name="information-circle-outline" size={22} />
          <View style={styles.aboutText}>
            <Text style={styles.aboutTitle}>About this line</Text>
            <Text style={styles.aboutBody}>{lineData.description || 'No description available.'}</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function LineLogo({ line }) {
  const logo = getLineLogo(line);
  return logo ? (
    <Image source={{ uri: logo }} style={styles.logo} />
  ) : (
    <View style={styles.logo}>
      <MaterialCommunityIcons color={colors.primary} name="heart-pulse" size={42} />
    </View>
  );
}

function MemberRow({ isManager, member, onRemove, removing }) {
  const name = getDisplayName(member, 'Representative');
  const memberAppId = member.appId || member.repAppId || 'No App ID';
  const avatar = getProfilePicture(member);
  const isActive = member.isActive !== false && member.status !== 'inactive';

  return (
    <View style={styles.memberRow}>
      {avatar ? (
        <Image source={{ uri: avatar }} style={styles.memberAvatar} />
      ) : (
        <View style={styles.memberAvatar}>
          <Text style={styles.memberAvatarText}>{getInitials(name)}</Text>
        </View>
      )}
      <View style={styles.memberInfo}>
        <Text style={styles.memberName}>{name}</Text>
        <Text style={styles.memberSub}>{memberAppId}</Text>
      </View>
      <Text style={isActive ? styles.activeBadge : styles.inactiveBadge}>
        {isActive ? 'Active' : 'Inactive'}
      </Text>
      {isManager ? (
        <Pressable
          disabled={removing}
          onPress={onRemove}
          style={[styles.removeButton, removing && styles.removeButtonDisabled]}
        >
          <Text style={styles.removeButtonText}>{removing ? '…' : 'Remove'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function ProductRow({ product }) {
  return (
    <View style={styles.productRow}>
      <View style={styles.productIcon}>
        <MaterialCommunityIcons color={colors.primary} name="package-variant-closed" size={19} />
      </View>
      <View style={styles.productRowCopy}>
        <Text style={styles.productRowTitle}>{getProductName(product)}</Text>
        <Text style={styles.productRowMeta}>{getProductNickname(product)}</Text>
      </View>
      <Text style={styles.productMetaBadge}>Line product</Text>
    </View>
  );
}

function getProductsFromLineResult(result) {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.products)) return result.products;
  if (Array.isArray(result?.data?.products)) return result.data.products;
  return [];
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: colors.backgroundColor,
    flex: 1,
  },
  container: {
    gap: 16,
    padding: 18,
    paddingBottom: 34,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  headerIcon: {
    alignItems: 'center',
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  title: {
    color: colors.textPrimary,
    fontSize: scaleFont(18),
    fontWeight: '900',
  },
  detailCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 22,
    padding: 20,
  },
  lineTop: {
    alignItems: 'flex-start',
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 16,
    paddingBottom: 22,
  },
  logo: {
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: 54,
    height: 108,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 108,
  },
  lineCopy: {
    flex: 1,
    gap: 8,
  },
  lineName: {
    color: colors.textPrimary,
    fontSize: scaleFont(24),
    fontWeight: '900',
  },
  lineSubtitle: {
    color: colors.textSecondary,
    fontSize: scaleFont(16),
    lineHeight: 22,
  },
  activePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#dff8ec',
    borderRadius: 8,
    color: '#087a45',
    fontSize: scaleFont(13),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  inactivePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#eee8ff',
    borderRadius: 8,
    color: colors.secondary,
    fontSize: scaleFont(13),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 18,
  },
  metricBox: {
    alignItems: 'center',
    flex: 1,
    gap: 8,
  },
  metricLabel: {
    color: colors.textSecondary,
    fontSize: scaleFont(14),
    fontWeight: '800',
  },
  metricValue: {
    color: colors.primary,
    fontSize: scaleFont(36),
    fontWeight: '900',
  },
  metricValueSmall: {
    color: colors.textSecondary,
    fontSize: scaleFont(14),
    fontWeight: '800',
  },
  metricCaptionRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 7,
  },
  metricCaption: {
    color: colors.textSecondary,
    flex: 1,
    fontSize: scaleFont(13),
    lineHeight: 18,
  },
  verticalDivider: {
    backgroundColor: colors.border,
    width: 1,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  editButton: {
    alignItems: 'center',
    borderColor: colors.primary,
    borderRadius: 8,
    borderWidth: 1.5,
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    paddingVertical: 12,
  },
  editButtonText: {
    color: colors.primary,
    fontSize: scaleFont(14),
    fontWeight: '900',
  },
  dangerButton: {
    alignItems: 'center',
    borderColor: colors.danger,
    borderRadius: 8,
    borderWidth: 1.5,
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    paddingVertical: 12,
  },
  dangerButtonText: {
    color: colors.danger,
    fontSize: scaleFont(14),
    fontWeight: '900',
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(16),
    fontWeight: '900',
  },
  inviteCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 12,
    padding: 16,
  },
  inviteRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  inviteInput: {
    backgroundColor: colors.backgroundColor,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(14),
    height: 48,
    paddingHorizontal: 14,
  },
  inviteButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 8,
    height: 48,
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  inviteButtonDisabled: {
    opacity: 0.5,
  },
  inviteButtonText: {
    color: colors.white,
    fontSize: scaleFont(14),
    fontWeight: '900',
  },
  productsCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 12,
    padding: 16,
  },
  cardHeaderRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  cardHeaderCopy: {
    flex: 1,
    gap: 4,
  },
  assignProductsButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 8,
    flexDirection: 'row',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
  },
  assignProductsButtonText: {
    color: colors.white,
    fontSize: scaleFont(11),
    fontWeight: '900',
  },
  productAssignPanel: {
    backgroundColor: colors.backgroundColor,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 10,
    padding: 12,
  },
  selectionHint: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
    fontWeight: '800',
  },
  productOption: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    padding: 12,
  },
  productOptionSelected: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  productOptionDisabled: {
    opacity: 0.72,
  },
  productOptionCopy: {
    flex: 1,
    gap: 3,
  },
  productOptionTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(13),
    fontWeight: '900',
  },
  productOptionMeta: {
    color: colors.textSecondary,
    fontSize: scaleFont(11),
    fontWeight: '800',
  },
  productAssignActions: {
    flexDirection: 'row',
    gap: 10,
  },
  productCancelButton: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 42,
  },
  productCancelText: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: '900',
  },
  productSaveButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 8,
    flex: 1,
    justifyContent: 'center',
    minHeight: 42,
  },
  productSaveText: {
    color: colors.white,
    fontSize: scaleFont(12),
    fontWeight: '900',
  },
  productRow: {
    alignItems: 'center',
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
  },
  productIcon: {
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: 18,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  productRowCopy: {
    flex: 1,
    gap: 2,
  },
  productRowTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(13),
    fontWeight: '900',
  },
  productRowMeta: {
    color: colors.textSecondary,
    fontSize: scaleFont(11),
    fontWeight: '800',
  },
  productMetaBadge: {
    backgroundColor: colors.surfaceSoft,
    borderRadius: 6,
    color: colors.textSecondary,
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  membersCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 12,
    padding: 16,
  },
  searchBox: {
    alignItems: 'center',
    backgroundColor: colors.backgroundColor,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    height: 44,
    paddingHorizontal: 12,
  },
  searchInput: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(13),
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    borderColor: colors.border,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  filterPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterPillText: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
    fontWeight: '800',
  },
  filterPillTextActive: {
    color: colors.white,
  },
  memberRow: {
    alignItems: 'center',
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
  },
  memberAvatar: {
    alignItems: 'center',
    backgroundColor: colors.primaryDark,
    borderRadius: 20,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  memberAvatarText: {
    color: colors.white,
    fontSize: scaleFont(13),
    fontWeight: '900',
  },
  memberInfo: {
    flex: 1,
    gap: 3,
  },
  memberName: {
    color: colors.textPrimary,
    fontSize: scaleFont(13),
    fontWeight: '900',
  },
  memberSub: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
  },
  activeBadge: {
    backgroundColor: '#dff8ec',
    borderRadius: 6,
    color: '#087a45',
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  inactiveBadge: {
    backgroundColor: '#f0f2f7',
    borderRadius: 6,
    color: colors.textSecondary,
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  removeButton: {
    borderColor: colors.danger,
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  removeButtonDisabled: {
    opacity: 0.4,
  },
  removeButtonText: {
    color: colors.danger,
    fontSize: scaleFont(12),
    fontWeight: '900',
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: scaleFont(13),
  },
  aboutCard: {
    alignItems: 'flex-start',
    backgroundColor: colors.primaryLight,
    borderRadius: 8,
    flexDirection: 'row',
    gap: 12,
    padding: 16,
  },
  aboutText: {
    flex: 1,
    gap: 6,
  },
  aboutTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(16),
    fontWeight: '900',
  },
  aboutBody: {
    color: colors.textSecondary,
    fontSize: scaleFont(15),
    lineHeight: 22,
  },
});
