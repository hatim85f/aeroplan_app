import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { listStockAccounts } from '../../store/stockAccounts/stockApi';

const MOVEMENT_THEMES = {
  no_movement_yet: { bg: '#f0f2f7', fg: '#6b7280', label: 'No movement yet' },
  stable: { bg: '#f0f2f7', fg: '#475569', label: 'Stable' },
  positive: { bg: '#dff8ec', fg: '#087a45', label: 'Positive' },
  negative: { bg: '#fee2e2', fg: '#b91c1c', label: 'Negative' },
  needs_review: { bg: '#fff4d6', fg: '#a16207', label: 'Needs review' },
};

const formatDate = (value) => (value ? String(value).slice(0, 10) : '—');

export default function StockAccountsScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const [stockAccounts, setStockAccounts] = useState([]);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const loadList = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const result = await listStockAccounts(token, appliedSearch ? { search: appliedSearch } : {});
      setStockAccounts(Array.isArray(result?.data) ? result.data : []);
    } catch (error) {
      Alert.alert('Stock accounts failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, token]);

  useEffect(() => { loadList(); }, [loadList]);

  useEffect(() => {
    const timer = setTimeout(() => setAppliedSearch(search.trim()), 400);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={loadList} />} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.openDrawer()} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="menu" size={26} /></Pressable>
          <Text style={styles.title}>Stock Accounts</Text>
          <View style={styles.headerIcon} />
        </View>

        <View style={styles.searchBox}>
          <Ionicons color={colors.textMuted} name="search-outline" size={16} />
          <TextInput
            onChangeText={setSearch}
            placeholder="Search stock accounts…"
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            value={search}
          />
        </View>

        {stockAccounts.map((entry) => {
          const theme = MOVEMENT_THEMES[entry.movementStatus] || MOVEMENT_THEMES.no_movement_yet;
          return (
            <Pressable
              key={String(entry.stockAccountId)}
              onPress={() => navigation.navigate('StockAccountDetails', { stockAccountId: String(entry.stockAccountId) })}
              style={styles.card}
            >
              <View style={styles.cardTop}>
                <Text numberOfLines={1} style={styles.accountName}>{entry.accountName}</Text>
                <View style={styles.rowEnd}>
                  <View style={[styles.pill, { backgroundColor: theme.bg }]}>
                    <Text style={[styles.pillText, { color: theme.fg }]}>{theme.label}</Text>
                  </View>
                  <Ionicons color={colors.textMuted} name="chevron-forward" size={18} />
                </View>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaText}>{entry.linkedAccountsCount} linked</Text>
                <Text style={styles.metaText}>{entry.itemsCount} items</Text>
                <Text style={styles.metaText}>Updated {formatDate(entry.lastUpdatedAt)}</Text>
              </View>
              {entry.lastUpdatedBy ? <Text style={styles.metaSub}>By {entry.lastUpdatedBy}</Text> : null}
            </Pressable>
          );
        })}
        {!loading && !stockAccounts.length ? (
          <Text style={styles.emptyText}>No stock accounts yet. Ask your manager to create one on the web app, or pull to refresh.</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  searchBox: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 10, borderWidth: 1, flexDirection: 'row', gap: 8, minHeight: 46, paddingHorizontal: 12 },
  searchInput: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(13), paddingVertical: 10 },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 7, padding: 14 },
  cardTop: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'space-between' },
  accountName: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(15), fontWeight: '900' },
  rowEnd: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  pill: { borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4 },
  pillText: { fontSize: scaleFont(10), fontWeight: '900' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  metaText: { color: colors.textSecondary, fontSize: scaleFont(11), fontWeight: '800' },
  metaSub: { color: colors.textMuted, fontSize: scaleFont(11), fontWeight: '700' },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center' },
});
