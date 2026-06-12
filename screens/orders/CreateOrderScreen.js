import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { navigateBack } from '../../navigation/navigationUtils';
import { getAccounts } from '../../store/accounts/accountActions';
import { getCurrentUser } from '../../store/auth/authActions';
import { createOrder, getOrderInitData, markOrderEmailSent } from '../../store/orders/orderActions';
import { listProducts } from '../../store/products/productActions';
import { getSalesTeamByAccount } from '../../store/salesTeam/salesTeamActions';
import { listSalesChannels } from '../../store/salesChannels/salesChannelActions';
import { getAccountId, getAccountName } from '../accounts/accountUtils';
import { getProductChannelPricing, getProductId, getProductName, getProductNickname } from '../products/productUtils';
import { asSalesChannelList, getSalesChannelId, getSalesChannelKey, getSalesChannelName } from '../salesChannels/salesChannelUtils';
import { asSalesTeamList } from '../salesTeam/salesTeamUtils';
import OrderTargetProgress from './OrderTargetProgress';
import {
  asAccountList,
  asProductList,
  buildOrderEmail,
  copyEmailToClipboard,
  formatNumber,
  getOrderFromResult,
  getOrderId,
  getPersonEmail,
  getPersonName,
  getSalesTeamSnapshot,
  money,
  numberValue,
  openApprovalEmail,
} from './orderUtils';

const today = () => new Date().toISOString().slice(0, 10);
const newRow = () => ({
  key: `${Date.now()}-${Math.random()}`,
  product: null,
  quantity: '',
  focPercentage: '',
  productDropdownOpen: false,
});

export default function CreateOrderScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const user = userDetails?.user || {};
  const preselectedAccountRef = useRef('');
  const [step, setStep] = useState(1);
  const [accountSearch, setAccountSearch] = useState('');
  const [accounts, setAccounts] = useState([]);
  const [account, setAccount] = useState(null);
  const [initData, setInitData] = useState(null);
  const [accountSalesPeople, setAccountSalesPeople] = useState([]);
  const [fallbackChannels, setFallbackChannels] = useState([]);
  const [channel, setChannel] = useState(null);
  const [channelDropdownOpen, setChannelDropdownOpen] = useState(false);
  const [products, setProducts] = useState([]);
  const [rows, setRows] = useState([newRow()]);
  const [ccSalesTeam, setCcSalesTeam] = useState(true);
  const [ccManagerOrKam, setCcManagerOrKam] = useState(false);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [emailFallback, setEmailFallback] = useState(null);
  const [createdOrder, setCreatedOrder] = useState(null);

  const resetOrderForm = useCallback(() => {
    preselectedAccountRef.current = '';
    setStep(1);
    setAccountSearch('');
    setAccounts([]);
    setAccount(null);
    setInitData(null);
    setAccountSalesPeople([]);
    setFallbackChannels([]);
    setChannel(null);
    setChannelDropdownOpen(false);
    setProducts([]);
    setRows([newRow()]);
    setCcSalesTeam(true);
    setCcManagerOrKam(false);
    setNotes('');
    setEmailFallback(null);
    setCreatedOrder(null);
  }, []);

  useFocusEffect(useCallback(() => {
    if (route?.params?.resetAt) {
      resetOrderForm();
    }
  }, [resetOrderForm, route?.params?.resetAt]));

  const orderChannels = useMemo(() => {
    const source =
      initData?.availableOrderChannels ||
      initData?.data?.availableOrderChannels ||
      initData?.orderChannels ||
      initData?.data?.orderChannels ||
      initData?.channels ||
      initData?.data?.channels ||
      [];

    const initChannels = Array.isArray(source) ? source : [];
    const channelSource = initChannels.length ? initChannels : fallbackChannels;

    return channelSource.filter((item) => item.allowRepOrders === true || item.allowRepOrders === 'true');
  }, [fallbackChannels, initData]);

  const salesTeam = useMemo(() => {
    const initSalesTeam = getSalesTeamSnapshot(initData?.data || initData || {});
    if (initSalesTeam.length) return initSalesTeam;

    const embeddedSalesPeople = [
      ...(Array.isArray(account?.salesTeam) ? account.salesTeam : []),
      ...(Array.isArray(account?.assignedSalesTeam) ? account.assignedSalesTeam : []),
    ].filter((member) => member && typeof member === 'object');

    if (embeddedSalesPeople.length) return embeddedSalesPeople;
    return accountSalesPeople;
  }, [account, accountSalesPeople, initData]);

  const loadAccounts = useCallback(async () => {
    if (!token) return;

    try {
      const result = await getAccounts(token, { search: accountSearch.trim(), limit: 10 });
      setAccounts(asAccountList(result));
    } catch (error) {
      Alert.alert('Accounts failed', error.message);
    }
  }, [accountSearch, token]);

  useEffect(() => {
    const timer = setTimeout(loadAccounts, 350);
    return () => clearTimeout(timer);
  }, [loadAccounts]);

  useEffect(() => {
    if (!orderChannels.length) {
      setChannel(null);
      return;
    }

    if (channel && orderChannels.some((item) => getSalesChannelId(item) === getSalesChannelId(channel))) {
      return;
    }

    const direct = orderChannels.find((item) => getSalesChannelName(item).toLowerCase() === 'direct');
    setChannel(direct || orderChannels[0]);
  }, [channel, orderChannels]);

  useEffect(() => {
    const loadProductsForChannel = async () => {
      const channelId = getSalesChannelId(channel);
      if (!token || !channelId) {
        setProducts([]);
        return;
      }

      try {
        setLoading(true);
        const firstResult = await listProducts(token, {
          channelId,
          channelAvailable: true,
          page: 1,
          limit: 200,
        });
        const firstProducts = asProductList(firstResult);
        const pages = Number(firstResult.pagination?.pages || firstResult.data?.pagination?.pages || 1);
        const extraResults = pages > 1
          ? await Promise.all(
              Array.from({ length: pages - 1 }, (_, index) =>
                listProducts(token, {
                  channelId,
                  channelAvailable: true,
                  page: index + 2,
                  limit: 200,
                }).catch(() => null),
              ),
            )
          : [];

        setProducts([...firstProducts, ...extraResults.flatMap(asProductList)]);
        setRows([newRow()]);
      } catch (error) {
        Alert.alert('Products failed', error.message);
      } finally {
        setLoading(false);
      }
    };

    loadProductsForChannel();
  }, [channel, token]);

  const selectAccount = useCallback(async (selectedAccount) => {
    const accountId = getAccountId(selectedAccount);
    if (!accountId) return;

    try {
      setLoading(true);
      setAccount(selectedAccount);
      const [result, salesPeopleResult, channelsResult] = await Promise.all([
        getOrderInitData(token, accountId),
        getSalesTeamByAccount(token, accountId).catch(() => null),
        listSalesChannels(token, { status: 'active', isActive: true }).catch(() => null),
      ]);
      setInitData(result?.data || result);
      setAccountSalesPeople(asSalesTeamList(salesPeopleResult));
      setFallbackChannels(asSalesChannelList(channelsResult));
      setChannel(null);
      setChannelDropdownOpen(false);
      setStep(2);
    } catch (error) {
      Alert.alert('Init data failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const preselectedAccount = route?.params?.account;
    const preselectedAccountId = getAccountId(preselectedAccount);

    if (!preselectedAccountId || preselectedAccountRef.current === preselectedAccountId) {
      return;
    }

    preselectedAccountRef.current = preselectedAccountId;
    selectAccount(preselectedAccount);
  }, [route?.params?.account, selectAccount]);

  const getPricing = (product) => {
    const channelId = getSalesChannelId(channel);
    return getProductChannelPricing(product).find((pricing) => {
      const pricingChannelId =
        typeof pricing.channelId === 'object'
          ? pricing.channelId?._id || pricing.channelId?.id
          : pricing.channelId || pricing.salesChannelId || pricing.channel?._id || pricing.channel?.id;
      return pricingChannelId === channelId;
    }) || {};
  };

  const updateRow = (key, patch) => {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  };

  const removeRow = (key) => {
    setRows((current) => (current.length === 1 ? current : current.filter((row) => row.key !== key)));
  };

  const totals = useMemo(() => rows.reduce((sum, row) => {
    const quantity = numberValue(row.quantity);
    const pricing = row.product ? getPricing(row.product) : {};
    return {
      quantity: sum.quantity + quantity,
      cifUsd: sum.cifUsd + quantity * numberValue(pricing.cifUsd),
      wholesaleAed: sum.wholesaleAed + quantity * numberValue(pricing.wholesaleAed),
      retailAed: sum.retailAed + quantity * numberValue(pricing.retailAed),
    };
  }, { quantity: 0, cifUsd: 0, wholesaleAed: 0, retailAed: 0 }), [rows, channel]);

  const targetProgressItems = useMemo(() => rows.map((row) => {
    const quantity = numberValue(row.quantity);
    if (!row.product || quantity <= 0) return null;
    const pricing = getPricing(row.product);
    return {
      productId: row.product?._id || row.product?.id || row.product?.productId || '',
      cifUsd: quantity * numberValue(pricing.cifUsd),
      wholesaleAed: quantity * numberValue(pricing.wholesaleAed),
      retailAed: quantity * numberValue(pricing.retailAed),
    };
  }).filter(Boolean), [rows, channel]);

  const saveOrder = async () => {
    const validItems = rows.filter((row) => row.product && numberValue(row.quantity) > 0);
    if (!account || !channel || !validItems.length) {
      Alert.alert('Missing order details', 'Select an account, channel, and at least one product quantity.');
      return;
    }

    const invalidFocRow = validItems.find((row) => {
      if (String(row.focPercentage).trim() === '') return false;
      const focValue = Number(row.focPercentage);
      return !Number.isFinite(focValue) || focValue < 0;
    });

    if (invalidFocRow) {
      Alert.alert('Invalid FOC', 'Manual FOC percentage must be zero or greater.');
      return;
    }

    try {
      setSaving(true);
      const result = await createOrder(token, {
        accountId: getAccountId(account),
        channelId: getSalesChannelId(channel),
        channelName: getSalesChannelName(channel),
        channelKey: getSalesChannelKey(channel),
        orderDate: today(),
        ccSalesTeam,
        ccManagerOrKam,
        notes: notes.trim(),
        items: validItems.map((row) => {
          const item = {
            productId: getProductId(row.product),
            quantity: numberValue(row.quantity),
          };

          if (String(row.focPercentage).trim() !== '') {
            item.focPercentage = numberValue(row.focPercentage);
          }

          return item;
        }),
      });
      const order = getOrderFromResult(result);
      setCreatedOrder(order);
      const warnings = result.warnings || result.data?.warnings || order.warnings || [];
      const latestUser = await getCurrentUser(token).catch(() => user);
      const emailUser = latestUser || user;
      const email = buildOrderEmail({
        order,
        user: emailUser,
        ccSalesTeam,
        fallbackSalesTeam: salesTeam,
        sendToSalesman: canManageStructure(emailUser),
      });
      const opened = await openApprovalEmail(email);

      if (opened.opened && getOrderId(order)) {
        await markOrderEmailSent(token, getOrderId(order)).catch(() => {});
      } else {
        setEmailFallback(email);
      }

      Alert.alert(
        'Order saved',
        [
          warnings.length ? `Warnings:\n${warnings.join('\n')}` : '',
          opened.opened ? 'Approval email draft opened.' : 'Email app could not be opened. Use the fallback copy action.',
        ].filter(Boolean).join('\n\n'),
      );

      if (opened.opened && getOrderId(order)) {
        resetOrderForm();
        navigation.navigate('OrderDetails', { orderId: getOrderId(order), order });
      }
    } catch (error) {
      Alert.alert('Save failed', error.message);
    } finally {
      setSaving(false);
    }
  };

  const stepTitle = ['Account', 'Channel', 'Products', 'Summary'][step - 1];

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigateBack(navigation, 'Orders')} style={styles.iconButton}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
          </Pressable>
          <Text style={styles.title}>Create Order</Text>
          <View style={styles.iconButton} />
        </View>

        <View style={styles.stepRow}>
          {[1, 2, 3, 4].map((item) => (
            <View key={item} style={styles.stepItem}>
              <View style={[styles.stepCircle, step >= item && styles.stepCircleActive]}>
                <Text style={[styles.stepNumber, step >= item && styles.stepNumberActive]}>{item}</Text>
              </View>
              <Text style={styles.stepLabel}>{['Account', 'Channel', 'Products', 'Summary'][item - 1]}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>{stepTitle}</Text>

        {step === 1 ? (
          <>
            <View style={styles.searchBox}>
              <Ionicons color={colors.textMuted} name="search" size={18} />
              <TextInput
                onChangeText={setAccountSearch}
                placeholder="Search accounts..."
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
                value={accountSearch}
              />
            </View>
            {accounts.map((item) => (
              <Pressable key={getAccountId(item)} onPress={() => selectAccount(item)} style={styles.selectCard}>
                <View style={styles.avatar}><Text style={styles.avatarText}>{getAccountName(item).slice(0, 3).toUpperCase()}</Text></View>
                <Text style={styles.selectName}>{getAccountName(item)}</Text>
                <Ionicons color={colors.primary} name="checkmark-circle" size={20} />
              </Pressable>
            ))}
          </>
        ) : null}

        {step >= 2 && account ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{getAccountName(account)}</Text>
            <Text style={styles.helper}>Sales Hero</Text>
            {salesTeam.length ? salesTeam.map((member, index) => (
              <Text key={getPersonEmail(member) || index} style={styles.memberLine}>
                {getPersonName(member)} {getPersonEmail(member) ? `- ${getPersonEmail(member)}` : ''}
              </Text>
            )) : <Text style={styles.memberLine}>No sales team returned.</Text>}
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>CC Sales Team on Order Email</Text>
              <Switch
                onValueChange={setCcSalesTeam}
                trackColor={{ false: colors.border, true: colors.primaryLight }}
                thumbColor={ccSalesTeam ? colors.primary : colors.textMuted}
                value={ccSalesTeam}
              />
            </View>
          </View>
        ) : null}

        {step === 2 ? (
          <>
            {orderChannels.length ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Sales Channel</Text>
                <Pressable
                  onPress={() => setChannelDropdownOpen((current) => !current)}
                  style={styles.dropdownButton}
                >
                  <MaterialCommunityIcons color={colors.primary} name="truck-outline" size={22} />
                  <View style={styles.flex}>
                    <Text style={styles.dropdownTitle}>{channel ? getSalesChannelName(channel) : 'Select sales channel'}</Text>
                    <Text style={styles.helper}>
                      {channel ? getSalesChannelKey(channel) || 'Order enabled' : 'Choose an order-enabled channel'}
                    </Text>
                  </View>
                  <Ionicons color={colors.textPrimary} name={channelDropdownOpen ? 'chevron-up' : 'chevron-down'} size={20} />
                </Pressable>
                {channelDropdownOpen ? (
                  <View style={styles.dropdownList}>
                    {orderChannels.map((item) => {
                      const selected = getSalesChannelId(item) === getSalesChannelId(channel);
                      return (
                        <Pressable
                          key={getSalesChannelId(item)}
                          onPress={() => {
                            setChannel(item);
                            setChannelDropdownOpen(false);
                          }}
                          style={[styles.dropdownOption, selected && styles.dropdownOptionActive]}
                        >
                          <View style={styles.flex}>
                            <Text style={styles.dropdownOptionTitle}>{getSalesChannelName(item)}</Text>
                            <Text style={styles.helper}>{getSalesChannelKey(item) || 'Order enabled'}</Text>
                          </View>
                          <Ionicons color={selected ? colors.primary : colors.textMuted} name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={20} />
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            ) : (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No order channels available</Text>
                <Text style={styles.emptyText}>Ask your manager to enable Allow medical reps to create orders in a sales channel.</Text>
              </View>
            )}
          </>
        ) : null}

        {step === 3 ? rows.map((row, rowIndex) => {
          const pricing = row.product ? getPricing(row.product) : {};
          return (
            <View key={row.key} style={styles.card}>
              <View style={styles.rowTop}>
                <Text style={styles.cardTitle}>Product {rowIndex + 1}</Text>
                <Pressable onPress={() => removeRow(row.key)}>
                  <Ionicons color={colors.danger} name="trash-outline" size={18} />
                </Pressable>
              </View>
              <Pressable
                onPress={() => updateRow(row.key, { productDropdownOpen: !row.productDropdownOpen })}
                style={styles.dropdownButton}
              >
                <MaterialCommunityIcons color={colors.primary} name="package-variant-closed" size={22} />
                <View style={styles.flex}>
                  <Text style={styles.dropdownTitle}>{row.product ? getProductName(row.product) : 'Select product'}</Text>
                  <Text style={styles.helper}>{row.product ? getProductNickname(row.product) : `${products.length} available SKU${products.length === 1 ? '' : 's'}`}</Text>
                </View>
                <Ionicons color={colors.textPrimary} name={row.productDropdownOpen ? 'chevron-up' : 'chevron-down'} size={20} />
              </Pressable>
              {row.productDropdownOpen ? (
                <View style={styles.productDropdownList}>
                  <ScrollView nestedScrollEnabled style={styles.productDropdownScroll}>
                    {products.map((product) => {
                      const selected = getProductId(row.product) === getProductId(product);
                      return (
                        <Pressable
                          key={getProductId(product)}
                          onPress={() => updateRow(row.key, { product, productDropdownOpen: false })}
                          style={[styles.dropdownOption, selected && styles.dropdownOptionActive]}
                        >
                          <View style={styles.flex}>
                            <Text style={styles.dropdownOptionTitle}>{getProductName(product)}</Text>
                            <Text style={styles.helper}>{getProductNickname(product)}</Text>
                          </View>
                          <Ionicons color={selected ? colors.primary : colors.textMuted} name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={20} />
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}
              <TextInput
                keyboardType="numeric"
                onChangeText={(quantity) => updateRow(row.key, { quantity })}
                placeholder="Quantity"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
                value={row.quantity}
              />
              <View style={styles.focInputGroup}>
                <TextInput
                  keyboardType="numeric"
                  onChangeText={(focPercentage) => updateRow(row.key, { focPercentage })}
                  placeholder="Manual FOC % (optional)"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                  value={row.focPercentage}
                />
                <Text style={styles.helper}>
                  Leave empty to use account override or product default. Default shown below is only an estimate.
                </Text>
              </View>
              <View style={styles.metricGrid}>
                <Metric label="Unit CIF (USD)" value={money(pricing.cifUsd)} />
                <Metric label="Unit Wh. (AED)" value={money(pricing.wholesaleAed)} />
                <Metric label="Unit Retail (AED)" value={money(pricing.retailAed)} />
                <Metric label="FOC %" value={String(pricing.defaultFocPercentage ?? pricing.defaultFoc?.percentage ?? 0)} />
              </View>
            </View>
          );
        }) : null}

        {step === 3 ? (
          <AppButton
            disabled={loading}
            onPress={() => setRows((current) => [...current, newRow()])}
            title="+  Add Another Product"
            variant="outline"
            style={styles.outlineButton}
          />
        ) : null}

        {step === 4 ? (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Order Summary</Text>
              <MetricLine label="Total Quantity" value={formatNumber(totals.quantity)} />
              <MetricLine label="Total CIF (USD)" value={money(totals.cifUsd)} />
              <MetricLine label="Total Wholesale (AED)" value={money(totals.wholesaleAed)} />
              <MetricLine label="Total Retail (AED)" value={money(totals.retailAed)} />
            </View>
            <OrderTargetProgress
              channelId={getSalesChannelId(channel)}
              items={targetProgressItems}
              token={token}
              userDetails={userDetails}
            />
            <TextInput
              multiline
              onChangeText={setNotes}
              placeholder="Enter any notes for this order..."
              placeholderTextColor={colors.textMuted}
              style={styles.textArea}
              value={notes}
            />
            {emailFallback ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>Email fallback</Text>
                <Text style={styles.emptyText}>Recipient email: {emailFallback.to || 'Missing'}</Text>
                <Text style={styles.emptyText}>CC: {emailFallback.cc.join(', ') || '-'}</Text>
                <AppButton onPress={() => copyEmailToClipboard(emailFallback)} title="Copy Email Draft" variant="outline" style={styles.outlineButton} />
                {getOrderId(createdOrder) ? (
                  <AppButton
                    onPress={() => navigation.navigate('OrderDetails', { orderId: getOrderId(createdOrder), order: createdOrder })}
                    title="View Order"
                    style={styles.outlineButton}
                  />
                ) : null}
              </View>
            ) : null}
          </>
        ) : null}

        <View style={styles.actionRow}>
          {step > 1 ? <AppButton onPress={() => setStep((current) => current - 1)} title="Back" variant="outline" style={styles.actionButton} /> : null}
          {step < 4 ? (
            <AppButton
              disabled={(step === 2 && !orderChannels.length) || (step === 3 && !rows.some((row) => row.product))}
              onPress={() => setStep((current) => current + 1)}
              title={step === 1 ? 'Next: Select Channel' : step === 2 ? 'Next: Add Products' : 'Next: Summary'}
              style={styles.actionButton}
            />
          ) : (
            <AppButton disabled={saving} onPress={saveOrder} title={saving ? 'Saving...' : 'Save Order'} style={styles.actionButton} />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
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

function MetricLine({ label, value }) {
  return (
    <View style={styles.metricLine}>
      <Text style={styles.metricLineLabel}>{label}</Text>
      <Text style={styles.metricLineValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  iconButton: { alignItems: 'center', height: globalWidth('10.8%'), justifyContent: 'center', width: globalWidth('10.8%') },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  stepRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  stepItem: { alignItems: 'center', flex: 1, gap: 5 },
  stepCircle: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 15, borderWidth: 1, height: 30, justifyContent: 'center', width: 30 },
  stepCircleActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  stepNumber: { color: colors.textMuted, fontSize: scaleFont(11), fontWeight: '900' },
  stepNumberActive: { color: colors.white },
  stepLabel: { color: colors.textSecondary, fontSize: scaleFont(10), fontWeight: '800' },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  searchBox: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('2%'), minHeight: globalWidth('12.3%'), paddingHorizontal: globalWidth('3%') },
  searchInput: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13) },
  selectCard: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: globalWidth('3%'), padding: globalWidth('3.5%') },
  selectedCard: { borderColor: colors.primary, borderWidth: 1.4 },
  dropdownButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.primaryLight, borderRadius: 8, borderWidth: 1.2, flexDirection: 'row', gap: globalWidth('3%'), minHeight: globalWidth('14%'), padding: globalWidth('3%') },
  dropdownTitle: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  dropdownList: { borderColor: colors.border, borderRadius: 8, borderWidth: 1, overflow: 'hidden' },
  dropdownOption: { alignItems: 'center', backgroundColor: colors.white, borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', gap: globalWidth('2%'), minHeight: globalWidth('13%'), padding: globalWidth('3%') },
  dropdownOptionActive: { backgroundColor: colors.surfaceSoft },
  dropdownOptionTitle: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  avatar: { alignItems: 'center', backgroundColor: colors.primaryLight, borderRadius: 24, height: 48, justifyContent: 'center', width: 48 },
  avatarText: { color: colors.primary, fontSize: scaleFont(12), fontWeight: '900' },
  selectName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(14), fontWeight: '900' },
  flex: { flex: 1 },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: globalWidth('2.4%'), padding: globalWidth('3.5%') },
  cardTitle: { color: colors.textPrimary, fontSize: scaleFont(15), fontWeight: '900' },
  helper: { color: colors.textSecondary, fontSize: scaleFont(12) },
  memberLine: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '700' },
  switchRow: { alignItems: 'center', borderTopColor: colors.border, borderTopWidth: 1, flexDirection: 'row', justifyContent: 'space-between', paddingTop: globalWidth('2%') },
  switchLabel: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(12), fontWeight: '900' },
  rowTop: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  productDropdownList: { borderColor: colors.border, borderRadius: 8, borderWidth: 1, maxHeight: 260, overflow: 'hidden' },
  productDropdownScroll: { maxHeight: 260 },
  productChips: { gap: globalWidth('2%') },
  productChip: { backgroundColor: colors.surfaceSoft, borderRadius: 8, paddingHorizontal: globalWidth('3%'), paddingVertical: globalWidth('2%') },
  productChipActive: { backgroundColor: colors.primary },
  productChipText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800' },
  productChipTextActive: { color: colors.white },
  input: { backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, color: colors.textPrimary, fontSize: scaleFont(13), minHeight: globalWidth('11%'), paddingHorizontal: globalWidth('3%') },
  focInputGroup: { gap: globalWidth('1.2%') },
  textArea: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, color: colors.textPrimary, fontSize: scaleFont(13), minHeight: 132, padding: 12, textAlignVertical: 'top' },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: globalWidth('2%') },
  metric: { backgroundColor: colors.surfaceSoft, borderRadius: 8, minWidth: '47%', padding: globalWidth('2.4%') },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(10), fontWeight: '900' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '900', marginTop: 4 },
  metricLine: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  metricLineLabel: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  metricLineValue: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  emptyCard: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 8, padding: globalWidth('4%') },
  emptyTitle: { color: colors.textPrimary, fontSize: scaleFont(15), fontWeight: '900' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(12) },
  actionRow: { flexDirection: 'row', gap: globalWidth('3%'), marginTop: globalWidth('2%') },
  actionButton: { borderRadius: 8, flex: 1 },
  outlineButton: { borderRadius: 8, minHeight: globalWidth('10.5%') },
});
