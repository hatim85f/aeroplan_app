import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { navigateBack } from '../../navigation/navigationUtils';
import { getAccounts } from '../../store/accounts/accountActions';
import {
  addAccountForecast,
  deleteAccountForecast,
  getMyForecast,
  submitForecast,
  updateAccountForecast,
} from '../../store/forecasts/forecastApi';
import {
  channelTheme,
  coverageColor,
  formatMoney,
  formatNumber,
  getAccountForecastName,
  getAccountForecastQuantity,
  getAccountForecastStatus,
  getAccountForecastValue,
  getAccountList,
  getAccountName,
  getChannelAccountForecasts,
  getChannelId,
  getChannelName,
  getCoverage,
  getCurrency,
  getDeficitUnits,
  getDeficitValue,
  getForecastFromResult,
  getForecastItems,
  getForecastUnits,
  getForecastValue,
  getId,
  getItemChannels,
  getItemProductId,
  getItemProductName,
  getItemProductNickname,
  getMonthName,
  getPortfolioSummary,
  getTargetUnits,
  getTargetValue,
} from './forecastUtils';

const inputTypes = [
  { label: 'Units', value: 'units' },
  { label: 'Value', value: 'value' },
];

export default function ForecastProductDetailsScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const { forecastId: routeForecastId, month, productId, year } = route.params || {};
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [accounts, setAccounts] = useState([]);
  const [selectedChannelId, setSelectedChannelId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountSearch, setAccountSearch] = useState('');
  const [inputType, setInputType] = useState('units');
  const [quantity, setQuantity] = useState('');
  const [value, setValue] = useState('');
  const [notes, setNotes] = useState('');
  const [editingId, setEditingId] = useState('');

  const forecastId = getId(forecast) || routeForecastId;

  const loadForecast = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const result = await getMyForecast(token, { year, month });
      setForecast(getForecastFromResult(result));
    } catch (error) {
      Alert.alert('Forecast failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [month, token, year]);

  useEffect(() => { loadForecast(); }, [loadForecast]);

  useEffect(() => {
    if (!token) return;
    getAccounts(token, { page: 1, limit: 500 })
      .then((result) => setAccounts(getAccountList(result)))
      .catch(() => setAccounts([]));
  }, [token]);

  const items = useMemo(() => getForecastItems(forecast), [forecast]);
  const item = useMemo(
    () => items.find((entry) => (getItemProductId(entry) || getId(entry)) === productId) || null,
    [items, productId],
  );
  const summary = useMemo(() => getPortfolioSummary(forecast, items), [forecast, items]);
  const channels = useMemo(() => getItemChannels(item || {}), [item]);
  const selectedChannel = useMemo(
    () => channels.find((channel) => getChannelId(channel) === selectedChannelId) || null,
    [channels, selectedChannelId],
  );
  const accountForecasts = useMemo(
    () => getChannelAccountForecasts(selectedChannel || {}),
    [selectedChannel],
  );
  const currency = getCurrency(item || forecast || {});
  const itemCoverage = getCoverage(item || {});
  const channelCoverage = getCoverage(selectedChannel || {});

  useEffect(() => {
    if (!selectedChannelId && channels.length) {
      setSelectedChannelId(getChannelId(channels[0]));
    }
  }, [channels, selectedChannelId]);

  const filteredAccounts = useMemo(() => {
    const query = accountSearch.trim().toLowerCase();
    if (!query) return accounts;
    return accounts.filter((account) => getAccountName(account).toLowerCase().includes(query));
  }, [accountSearch, accounts]);

  const selectedAccount = useMemo(
    () => accounts.find((account) => getId(account) === accountId) || null,
    [accountId, accounts],
  );

  const preview = useMemo(() => {
    const amount = Number(inputType === 'units' ? quantity : value);
    if (!selectedChannel || !Number.isFinite(amount) || amount <= 0) return null;
    const targetValue = getTargetValue(selectedChannel);
    const targetUnits = getTargetUnits(selectedChannel);
    if (inputType === 'value' && targetValue > 0) {
      return ((getForecastValue(selectedChannel) + amount) / targetValue) * 100;
    }
    if (inputType === 'units' && targetUnits > 0) {
      return ((getForecastUnits(selectedChannel) + amount) / targetUnits) * 100;
    }
    return null;
  }, [inputType, quantity, selectedChannel, value]);

  const resetForm = () => {
    setAccountId('');
    setAccountOpen(false);
    setAccountSearch('');
    setInputType('units');
    setQuantity('');
    setValue('');
    setNotes('');
    setEditingId('');
  };

  const startEdit = (row) => {
    const rowAccount = row.accountId || row.account;
    setAccountId(typeof rowAccount === 'object' ? getId(rowAccount) : rowAccount || '');
    setInputType(row.inputType === 'value' ? 'value' : 'units');
    setQuantity(String(getAccountForecastQuantity(row) || ''));
    setValue(String(getAccountForecastValue(row) || ''));
    setNotes(row.notes || '');
    setEditingId(getId(row));
    setAccountOpen(false);
  };

  const saveEntry = async () => {
    if (!editingId && !accountId) {
      Alert.alert('Account required', 'Please select an account before adding a forecast.');
      return;
    }
    const raw = inputType === 'units' ? quantity : value;
    if (!String(raw).trim()) {
      Alert.alert(
        inputType === 'units' ? 'Quantity required' : 'Value required',
        inputType === 'units' ? 'Please enter the forecast quantity.' : 'Please enter the forecast value.',
      );
      return;
    }
    const amount = Number(raw);
    if (!Number.isFinite(amount)) {
      Alert.alert('Invalid input', 'Please enter a valid number.');
      return;
    }
    if (amount < 0) {
      Alert.alert('Invalid input', 'Cannot add a negative value.');
      return;
    }
    if (!forecastId || !selectedChannelId) {
      Alert.alert('Forecast unavailable', 'No forecast or channel found for this month.');
      return;
    }

    const payload = { inputType, notes: notes.trim() };
    if (accountId) payload.accountId = accountId;
    if (inputType === 'units') payload.forecastQuantity = amount;
    else payload.forecastValue = amount;

    try {
      setSaving(true);
      if (editingId) {
        await updateAccountForecast(token, forecastId, editingId, payload);
      } else {
        await addAccountForecast(token, forecastId, productId, selectedChannelId, payload);
      }
      resetForm();
      await loadForecast();
    } catch (error) {
      Alert.alert('Save failed', error.message);
    } finally {
      setSaving(false);
    }
  };

  const removeEntry = (row) => {
    Alert.alert('Delete forecast', `Remove the forecast for ${getAccountForecastName(row)}?`, [
      { style: 'cancel', text: 'Cancel' },
      {
        onPress: async () => {
          try {
            setSaving(true);
            await deleteAccountForecast(token, forecastId, getId(row));
            if (editingId === getId(row)) resetForm();
            await loadForecast();
          } catch (error) {
            Alert.alert('Delete failed', error.message);
          } finally {
            setSaving(false);
          }
        },
        style: 'destructive',
        text: 'Delete',
      },
    ]);
  };

  const handleSubmit = () => {
    if (!forecastId) {
      Alert.alert('Forecast unavailable', 'No forecast found for this month.');
      return;
    }
    Alert.alert('Submit forecast', 'Submit your forecast for this month?', [
      { style: 'cancel', text: 'Cancel' },
      {
        onPress: async () => {
          try {
            setSaving(true);
            await submitForecast(token, forecastId);
            Alert.alert('Forecast submitted', 'Your forecast has been submitted.', [
              { onPress: () => navigation.navigate('Forecast'), text: 'OK' },
            ]);
          } catch (error) {
            Alert.alert('Submit failed', error.message);
          } finally {
            setSaving(false);
          }
        },
        text: 'Submit',
      },
    ]);
  };

  const nickname = getItemProductNickname(item || {});

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={loadForecast} />} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Pressable onPress={() => navigateBack(navigation, 'Forecast')} style={styles.headerIcon}>
              <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
            </Pressable>
            <View style={styles.headerCopy}>
              <Text numberOfLines={1} style={styles.title}>{getItemProductName(item || {})}</Text>
              <Text style={styles.subtitle}>{getMonthName(month)} {year}{nickname && nickname !== '-' ? ` · ${nickname}` : ''}</Text>
            </View>
            <View style={styles.headerIcon} />
          </View>

          {!loading && !item ? (
            <Text style={styles.emptyText}>No target found for this month.</Text>
          ) : null}

          {item ? (
            <>
              <View style={styles.metricGrid}>
                <Metric label="Target Units" value={formatNumber(getTargetUnits(item))} />
                <Metric label="Target Value" value={formatMoney(getTargetValue(item), currency)} />
                <Metric label="Deficit Units" value={formatNumber(getDeficitUnits(item))} />
                <Metric label="Deficit Value" value={formatMoney(getDeficitValue(item), currency)} />
              </View>

              <View style={styles.card}>
                <ProgressRow color={coverageColor(itemCoverage)} label="Item Progress" value={itemCoverage} />
                <ProgressRow color={coverageColor(summary.coverage)} label="Portfolio Progress" value={summary.coverage} />
                {itemCoverage > 100 ? (
                  <View style={styles.overBadge}><Text style={styles.overBadgeText}>Over target</Text></View>
                ) : null}
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Channels</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choiceRow}>
                  {channels.map((channel) => {
                    const channelId = getChannelId(channel);
                    const selected = channelId === selectedChannelId;
                    return (
                      <Pressable key={channelId || getChannelName(channel)} onPress={() => { setSelectedChannelId(channelId); resetForm(); }} style={[styles.choice, selected && styles.choiceActive]}>
                        <Text style={[styles.choiceText, selected && styles.choiceTextActive]}>{getChannelName(channel)}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                {!channels.length ? <Text style={styles.emptyText}>No channels found for this product.</Text> : null}
              </View>

              {selectedChannel ? (
                <View style={[styles.card, { backgroundColor: channelTheme(getChannelName(selectedChannel)).bg }]}>
                  <View style={styles.channelHeader}>
                    <Ionicons color={channelTheme(getChannelName(selectedChannel)).fg} name={channelTheme(getChannelName(selectedChannel)).icon} size={22} />
                    <Text style={[styles.sectionTitle, { color: channelTheme(getChannelName(selectedChannel)).fg }]}>{getChannelName(selectedChannel)}</Text>
                    {channelCoverage > 100 ? (
                      <View style={styles.overBadge}><Text style={styles.overBadgeText}>Over target</Text></View>
                    ) : null}
                  </View>
                  <View style={styles.metricGrid}>
                    <Metric label="Target Units" value={formatNumber(getTargetUnits(selectedChannel))} />
                    <Metric label="Target Value" value={formatMoney(getTargetValue(selectedChannel), currency)} />
                    <Metric label="Forecast Units" value={formatNumber(getForecastUnits(selectedChannel))} />
                    <Metric label="Forecast Value" value={formatMoney(getForecastValue(selectedChannel), currency)} />
                    <Metric label="Deficit Value" value={formatMoney(getDeficitValue(selectedChannel), currency)} />
                    <Metric label="Coverage" value={`${formatNumber(channelCoverage)}%`} />
                  </View>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { backgroundColor: coverageColor(channelCoverage), width: `${Math.min(channelCoverage, 100)}%` }]} />
                  </View>
                </View>
              ) : null}

              {selectedChannel ? (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>{editingId ? 'Edit Account Forecast' : 'Add Account Forecast'}</Text>

                  <View style={styles.fieldBlock}>
                    <Text style={styles.fieldLabel}>Account</Text>
                    <Pressable onPress={() => setAccountOpen((current) => !current)} style={styles.dropdownButton}>
                      <Text numberOfLines={1} style={selectedAccount ? styles.dropdownTitle : styles.dropdownPlaceholder}>
                        {selectedAccount ? getAccountName(selectedAccount) : 'Select an account'}
                      </Text>
                      <Ionicons color={colors.textMuted} name={accountOpen ? 'chevron-up' : 'chevron-down'} size={18} />
                    </Pressable>
                    {accountOpen ? (
                      <View style={styles.dropdownList}>
                        <TextInput
                          onChangeText={setAccountSearch}
                          placeholder="Search accounts"
                          placeholderTextColor={colors.textMuted}
                          style={styles.dropdownSearch}
                          value={accountSearch}
                        />
                        <ScrollView nestedScrollEnabled style={styles.dropdownScroll}>
                          {filteredAccounts.map((account) => {
                            const id = getId(account);
                            return (
                              <Pressable key={id} onPress={() => { setAccountId(id); setAccountOpen(false); }} style={[styles.dropdownItem, accountId === id && styles.dropdownItemActive]}>
                                <Text style={styles.dropdownItemTitle}>{getAccountName(account)}</Text>
                              </Pressable>
                            );
                          })}
                          {!filteredAccounts.length ? <Text style={styles.emptyText}>No accounts found.</Text> : null}
                        </ScrollView>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.fieldBlock}>
                    <Text style={styles.fieldLabel}>Input Type</Text>
                    <View style={styles.segmentRow}>
                      {inputTypes.map((option) => {
                        const selected = inputType === option.value;
                        return (
                          <Pressable key={option.value} onPress={() => setInputType(option.value)} style={[styles.segment, selected && styles.segmentActive]}>
                            <Text style={[styles.segmentText, selected && styles.segmentTextActive]}>{option.label}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  <View style={styles.fieldBlock}>
                    <Text style={styles.fieldLabel}>{inputType === 'units' ? 'Quantity (units)' : `Value (${currency})`}</Text>
                    <TextInput
                      keyboardType="numeric"
                      onChangeText={inputType === 'units' ? setQuantity : setValue}
                      placeholder={inputType === 'units' ? 'e.g. 120' : 'e.g. 5000'}
                      placeholderTextColor={colors.textMuted}
                      style={styles.input}
                      value={inputType === 'units' ? quantity : value}
                    />
                  </View>

                  <View style={styles.fieldBlock}>
                    <Text style={styles.fieldLabel}>Notes</Text>
                    <TextInput
                      multiline
                      onChangeText={setNotes}
                      placeholder="Optional notes"
                      placeholderTextColor={colors.textMuted}
                      style={[styles.input, styles.inputMultiline]}
                      value={notes}
                    />
                  </View>

                  {preview !== null ? (
                    <Text style={styles.previewText}>
                      Preview: channel coverage becomes {formatNumber(preview)}%. Final totals refresh from the server after saving.
                    </Text>
                  ) : null}

                  <AppButton disabled={saving} onPress={saveEntry} title={editingId ? 'Update Forecast' : 'Add Forecast'} />
                  {editingId ? <AppButton disabled={saving} onPress={resetForm} title="Cancel Edit" variant="outline" /> : null}
                </View>
              ) : null}

              {selectedChannel ? (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Account Forecasts</Text>
                  {accountForecasts.map((row) => (
                    <View key={getId(row) || getAccountForecastName(row)} style={styles.accountRow}>
                      <View style={styles.accountCopy}>
                        <Text style={styles.accountName}>{getAccountForecastName(row)}</Text>
                        <Text style={styles.accountMeta}>
                          {row.inputType === 'value' ? 'Value' : 'Units'} · Qty {formatNumber(getAccountForecastQuantity(row))} · {formatMoney(getAccountForecastValue(row), currency)}
                        </Text>
                        <View style={styles.accountFooter}>
                          <View style={styles.statusPill}>
                            <Text style={styles.statusPillText}>{getAccountForecastStatus(row)}</Text>
                          </View>
                          {row.notes ? <Text numberOfLines={2} style={styles.accountNotes}>{row.notes}</Text> : null}
                        </View>
                      </View>
                      <Pressable onPress={() => startEdit(row)} style={styles.rowIcon}>
                        <Ionicons color={colors.primary} name="pencil-outline" size={20} />
                      </Pressable>
                      <Pressable onPress={() => removeEntry(row)} style={styles.rowIcon}>
                        <Ionicons color={colors.danger} name="trash-outline" size={20} />
                      </Pressable>
                    </View>
                  ))}
                  {!accountForecasts.length ? <Text style={styles.emptyText}>No forecast added yet.</Text> : null}
                </View>
              ) : null}

              <AppButton disabled={saving || loading} onPress={handleSubmit} title="Submit Forecast" />
            </>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Metric({ label, value }) {
  return <View style={styles.metric}><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}</Text></View>;
}

function ProgressRow({ color, label, value }) {
  return (
    <View style={styles.progressBlock}>
      <View style={styles.progressHeader}>
        <Text style={styles.progressLabel}>{label}</Text>
        <Text style={[styles.progressValue, { color }]}>{formatNumber(value)}%</Text>
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { backgroundColor: color, width: `${Math.min(value, 100)}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  flex: { flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  headerCopy: { alignItems: 'center', flex: 1, gap: 2 },
  title: { color: colors.textPrimary, fontSize: scaleFont(17), fontWeight: '900' },
  subtitle: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 12, padding: 14 },
  sectionTitle: { color: colors.textPrimary, fontSize: scaleFont(16), fontWeight: '900' },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { backgroundColor: colors.surfaceSoft, borderRadius: 8, flexBasis: '48%', flexGrow: 1, gap: 4, padding: 10 },
  metricLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  metricValue: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  progressBlock: { gap: 5 },
  progressHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  progressLabel: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '900' },
  progressValue: { fontSize: scaleFont(13), fontWeight: '900' },
  progressTrack: { backgroundColor: '#d9dce3', borderRadius: 8, height: 8, overflow: 'hidden' },
  progressFill: { borderRadius: 8, height: 8 },
  overBadge: { alignSelf: 'flex-start', backgroundColor: '#eafaf1', borderColor: '#8bd7ad', borderRadius: 9, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 5 },
  overBadgeText: { color: '#20a66a', fontSize: scaleFont(11), fontWeight: '900' },
  choiceRow: { gap: 8 },
  choice: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 18, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7 },
  choiceActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  choiceText: { color: colors.textPrimary, fontSize: scaleFont(12), fontWeight: '800' },
  choiceTextActive: { color: colors.white },
  channelHeader: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  fieldBlock: { gap: 6 },
  fieldLabel: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '700' },
  dropdownButton: { alignItems: 'center', backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', justifyContent: 'space-between', minHeight: 46, paddingHorizontal: 12 },
  dropdownTitle: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13), fontWeight: '900' },
  dropdownPlaceholder: { color: colors.textMuted, flex: 1, fontSize: scaleFont(13), fontWeight: '800' },
  dropdownList: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1 },
  dropdownSearch: { borderBottomColor: colors.border, borderBottomWidth: 1, color: colors.textPrimary, fontSize: scaleFont(13), minHeight: 44, paddingHorizontal: 12 },
  dropdownScroll: { maxHeight: 240 },
  dropdownItem: { borderBottomColor: colors.border, borderBottomWidth: 1, padding: 12 },
  dropdownItemActive: { backgroundColor: colors.primaryLight },
  dropdownItemTitle: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '900' },
  segmentRow: { backgroundColor: colors.surfaceSoft, borderColor: colors.border, borderRadius: 10, borderWidth: 1, flexDirection: 'row', padding: 3 },
  segment: { alignItems: 'center', borderRadius: 8, flex: 1, paddingVertical: 9 },
  segmentActive: { backgroundColor: colors.primary },
  segmentText: { color: colors.textPrimary, fontSize: scaleFont(13), fontWeight: '800' },
  segmentTextActive: { color: colors.white },
  input: { backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 8, borderWidth: 1, color: colors.textPrimary, fontSize: scaleFont(14), minHeight: 46, paddingHorizontal: 12 },
  inputMultiline: { minHeight: 70, paddingTop: 10, textAlignVertical: 'top' },
  previewText: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  accountRow: { alignItems: 'center', borderColor: colors.border, borderRadius: 8, borderWidth: 1, flexDirection: 'row', gap: 8, padding: 12 },
  accountCopy: { flex: 1, gap: 4 },
  accountName: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '900' },
  accountMeta: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  accountFooter: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  statusPill: { backgroundColor: '#f0f2f7', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  statusPillText: { color: '#6b7280', fontSize: scaleFont(10), fontWeight: '900', textTransform: 'capitalize' },
  accountNotes: { color: colors.textMuted, flex: 1, fontSize: scaleFont(11), fontWeight: '700' },
  rowIcon: { alignItems: 'center', height: 38, justifyContent: 'center', width: 38 },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center' },
});
