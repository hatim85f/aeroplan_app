import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { deleteTargetPhasing, listTargetPhasing, updateTargetPhasingStatus } from '../../store/targets/targetPhasingApi';
import { formatNumber, getId, getPhasingList, getStatus, statusColor } from './targetUtils';

export default function TargetPhasingListScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const [phasings, setPhasings] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadPhasing = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const result = await listTargetPhasing(token);
      setPhasings(getPhasingList(result));
    } catch (error) {
      Alert.alert('Target phasing failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { loadPhasing(); }, [loadPhasing]);

  const toggleStatus = async (item) => {
    const status = getStatus(item) === 'active' ? 'inactive' : 'active';
    try {
      await updateTargetPhasingStatus(token, getId(item), { status });
      await loadPhasing();
    } catch (error) {
      Alert.alert('Status update failed', error.message);
    }
  };

  const deletePhasing = (item) => {
    Alert.alert('Delete Target Phasing', 'Delete this phasing record?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteTargetPhasing(token, getId(item));
            await loadPhasing();
          } catch (error) {
            Alert.alert('Delete failed', error.message);
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={loadPhasing} />} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.openDrawer()} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="menu" size={26} /></Pressable>
          <Text style={styles.title}>Target Phasing</Text>
          <Pressable onPress={() => navigation.navigate('TargetPhasingForm')} style={styles.headerIcon}><Ionicons color={colors.textPrimary} name="add" size={25} /></Pressable>
        </View>
        <AppButton onPress={() => navigation.navigate('TargetPhasingForm')} title="+ Add Target Phasing" />
        {phasings.map((item) => <PhasingCard key={getId(item)} item={item} onDelete={() => deletePhasing(item)} onEdit={() => navigation.navigate('TargetPhasingForm', { phasing: item })} onStatus={() => toggleStatus(item)} />)}
        {!phasings.length ? <Text style={styles.emptyText}>No phasing records found.</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function PhasingCard({ item, onDelete, onEdit, onStatus }) {
  const total = (item.months || []).reduce((sum, row) => sum + Number(row.percentage || 0), 0);
  const badge = statusColor(getStatus(item));
  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.copy}>
          <Text style={styles.name}>{item.name || 'Target Phasing'}</Text>
          <Text style={styles.meta}>Year {item.year || '-'} · Total {formatNumber(total)}%</Text>
        </View>
        <Text style={[styles.badge, { backgroundColor: badge.bg, color: badge.fg }]}>{getStatus(item)}</Text>
      </View>
      {item.isDefault ? <Text style={styles.defaultBadge}>Default</Text> : null}
      <View style={styles.actions}>
        <SmallButton label="Edit" onPress={onEdit} />
        <SmallButton label={getStatus(item) === 'active' ? 'Deactivate' : 'Activate'} onPress={onStatus} />
        <SmallButton danger label="Delete" onPress={onDelete} />
      </View>
    </View>
  );
}

function SmallButton({ danger, label, onPress }) {
  return <Pressable onPress={onPress} style={[styles.smallButton, danger && styles.smallButtonDanger]}><Text style={[styles.smallButtonText, danger && styles.smallButtonDangerText]}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  container: { gap: globalWidth('3%'), padding: globalWidth('4.1%'), paddingBottom: globalWidth('8.7%') },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 8, borderWidth: 1, gap: 10, padding: 14 },
  topRow: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  copy: { flex: 1, gap: 4 },
  name: { color: colors.textPrimary, fontSize: scaleFont(15), fontWeight: '900' },
  meta: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '800' },
  badge: { borderRadius: 6, fontSize: scaleFont(11), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 5, textTransform: 'capitalize' },
  defaultBadge: { alignSelf: 'flex-start', backgroundColor: '#e9ddff', borderRadius: 6, color: colors.secondary, fontSize: scaleFont(11), fontWeight: '900', overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 5 },
  actions: { flexDirection: 'row', gap: 8 },
  smallButton: { alignItems: 'center', borderColor: colors.primary, borderRadius: 7, borderWidth: 1, flex: 1, minHeight: 36, justifyContent: 'center' },
  smallButtonDanger: { borderColor: colors.danger },
  smallButtonText: { color: colors.primary, fontSize: scaleFont(11), fontWeight: '900' },
  smallButtonDangerText: { color: colors.danger },
  emptyText: { color: colors.textSecondary, fontSize: scaleFont(13), textAlign: 'center' },
});
