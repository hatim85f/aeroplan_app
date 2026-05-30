import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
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
import {
  deleteSalesChannel,
  listSalesChannels,
  updateSalesChannelStatus,
} from '../../store/salesChannels/salesChannelActions';
import {
  asSalesChannelList,
  getSalesChannelId,
  getSalesChannelKey,
  getSalesChannelName,
  isSalesChannelActive,
} from './salesChannelUtils';

export default function SalesChannelsListScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const isManager = canManageStructure(userDetails?.user);
  const [channels, setChannels] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState('');

  const loadChannels = useCallback(async () => {
    if (!token || !isManager) return;

    try {
      setLoading(true);
      const result = await listSalesChannels(token);
      setChannels(asSalesChannelList(result));
    } catch (error) {
      Alert.alert('Sales channels failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [isManager, token]);

  useFocusEffect(useCallback(() => {
    loadChannels();
  }, [loadChannels]));

  const handleStatusToggle = async (channel) => {
    const channelId = getSalesChannelId(channel);
    const nextActive = !isSalesChannelActive(channel);

    try {
      setUpdatingId(channelId);
      await updateSalesChannelStatus(token, channelId, {
        status: nextActive ? 'active' : 'inactive',
        isActive: nextActive,
      });
      setChannels((current) =>
        current.map((item) =>
          getSalesChannelId(item) === channelId
            ? { ...item, status: nextActive ? 'active' : 'inactive', isActive: nextActive }
            : item,
        ),
      );
    } catch (error) {
      Alert.alert('Status update failed', error.message);
    } finally {
      setUpdatingId('');
    }
  };

  const handleDelete = (channel) => {
    const channelId = getSalesChannelId(channel);
    Alert.alert(
      'Delete Sales Channel',
      `Delete "${getSalesChannelName(channel)}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setUpdatingId(channelId);
              await deleteSalesChannel(token, channelId);
              setChannels((current) => current.filter((item) => getSalesChannelId(item) !== channelId));
            } catch (error) {
              Alert.alert('Delete failed', error.message);
            } finally {
              setUpdatingId('');
            }
          },
        },
      ],
    );
  };

  const visibleChannels = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const source = normalized
      ? channels.filter((channel) =>
          [getSalesChannelName(channel), getSalesChannelKey(channel), channel.description]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(normalized),
        )
      : channels;

    return [...source].sort((a, b) => getSalesChannelName(a).localeCompare(getSalesChannelName(b)));
  }, [channels, query]);

  if (!isManager) {
    return (
      <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Pressable onPress={() => navigation.openDrawer()} style={styles.iconButton}>
              <Ionicons color={colors.textPrimary} name="menu" size={27} />
            </Pressable>
            <View style={styles.headerCopy}>
              <Text style={styles.title}>Sales Channels</Text>
              <Text style={styles.subtitle}>Only managers can manage channels</Text>
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <FlatList
        contentContainerStyle={styles.container}
        data={visibleChannels}
        keyExtractor={(item, index) => getSalesChannelId(item) || `${getSalesChannelName(item)}-${index}`}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Pressable onPress={() => navigation.openDrawer()} style={styles.iconButton}>
                <Ionicons color={colors.textPrimary} name="menu" size={27} />
              </Pressable>
              <View style={styles.headerCopy}>
                <Text style={styles.title}>Sales Channels</Text>
                <Text style={styles.subtitle}>Manage product pricing channels</Text>
              </View>
              <AppButton
                onPress={() => navigation.navigate('CreateSalesChannel')}
                title="+  Add"
                style={styles.addButton}
              />
            </View>

            <View style={styles.searchBox}>
              <Ionicons color={colors.textMuted} name="search" size={19} />
              <TextInput
                onChangeText={setQuery}
                placeholder="Search channels..."
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
                value={query}
              />
              {query ? (
                <Pressable onPress={() => setQuery('')}>
                  <Ionicons color={colors.textMuted} name="close-circle" size={19} />
                </Pressable>
              ) : null}
            </View>
          </>
        }
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadChannels} />}
        renderItem={({ item }) => {
          const channelId = getSalesChannelId(item);
          const active = isSalesChannelActive(item);
          const updating = updatingId === channelId;

          return (
            <View style={styles.channelCard}>
              <Pressable
                onPress={() => navigation.navigate('SalesChannelDetail', { channel: item, channelId })}
                style={styles.channelMain}
              >
                <View style={styles.channelIcon}>
                  <MaterialCommunityIcons color={colors.primary} name="tag-outline" size={25} />
                </View>
                <View style={styles.channelInfo}>
                  <Text numberOfLines={1} style={styles.channelName}>{getSalesChannelName(item)}</Text>
                  <Text numberOfLines={1} style={styles.channelKey}>{getSalesChannelKey(item) || 'Auto key'}</Text>
                  <View style={styles.badgeRow}>
                    <Text style={item.focEnabled === false ? styles.mutedPill : styles.focPill}>
                      {item.focEnabled === false ? 'No FOC' : 'FOC'}
                    </Text>
                    <Text style={item.allowRepOrders ? styles.orderPill : styles.mutedPill}>
                      {item.allowRepOrders ? 'Rep Orders' : 'No Orders'}
                    </Text>
                    <Text style={active ? styles.activePill : styles.inactivePill}>
                      {active ? 'Active' : 'Inactive'}
                    </Text>
                  </View>
                </View>
                <Ionicons color={colors.textPrimary} name="chevron-forward" size={22} />
              </Pressable>
              <View style={styles.actionRow}>
                <Pressable
                  disabled={updating}
                  onPress={() => navigation.navigate('CreateSalesChannel', { channel: item, channelId })}
                  style={styles.actionButton}
                >
                  <Ionicons color={colors.primary} name="create-outline" size={16} />
                  <Text style={styles.actionText}>Edit</Text>
                </Pressable>
                <Pressable
                  disabled={updating}
                  onPress={() => handleStatusToggle(item)}
                  style={styles.actionButton}
                >
                  <Ionicons color={colors.primary} name={active ? 'pause-circle-outline' : 'play-circle-outline'} size={16} />
                  <Text style={styles.actionText}>{active ? 'Deactivate' : 'Activate'}</Text>
                </Pressable>
                <Pressable
                  disabled={updating}
                  onPress={() => handleDelete(item)}
                  style={styles.deleteActionButton}
                >
                  <Ionicons color={colors.danger} name="trash-outline" size={16} />
                  <Text style={styles.deleteActionText}>Delete</Text>
                </Pressable>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No sales channels found</Text>
              <Text style={styles.emptyText}>Create a channel before adding product pricing.</Text>
            </View>
          ) : null
        }
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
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
    width: globalWidth('24%'),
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
  channelCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: globalWidth('2.5%'),
    padding: globalWidth('3%'),
  },
  channelMain: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: globalWidth('3%'),
  },
  channelIcon: {
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: 8,
    height: globalWidth('14%'),
    justifyContent: 'center',
    width: globalWidth('14%'),
  },
  channelInfo: {
    flex: 1,
    gap: 4,
  },
  channelName: {
    color: colors.textPrimary,
    fontSize: scaleFont(16),
    fontWeight: '900',
  },
  channelKey: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
    fontWeight: '800',
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionRow: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: globalWidth('2%'),
    paddingTop: globalWidth('2.5%'),
  },
  actionButton: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderRadius: 8,
    flex: 1,
    flexDirection: 'row',
    gap: 5,
    justifyContent: 'center',
    minHeight: globalWidth('9%'),
  },
  actionText: {
    color: colors.primary,
    fontSize: scaleFont(11),
    fontWeight: '900',
  },
  deleteActionButton: {
    alignItems: 'center',
    backgroundColor: '#fff0f0',
    borderRadius: 8,
    flex: 1,
    flexDirection: 'row',
    gap: 5,
    justifyContent: 'center',
    minHeight: globalWidth('9%'),
  },
  deleteActionText: {
    color: colors.danger,
    fontSize: scaleFont(11),
    fontWeight: '900',
  },
  focPill: {
    backgroundColor: colors.primaryLight,
    borderRadius: 7,
    color: colors.primary,
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: globalWidth('2%'),
    paddingVertical: globalWidth('1.1%'),
  },
  orderPill: {
    backgroundColor: '#e9ddff',
    borderRadius: 7,
    color: colors.secondary,
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: globalWidth('2%'),
    paddingVertical: globalWidth('1.1%'),
  },
  mutedPill: {
    backgroundColor: colors.surfaceSoft,
    borderRadius: 7,
    color: colors.textSecondary,
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: globalWidth('2%'),
    paddingVertical: globalWidth('1.1%'),
  },
  activePill: {
    backgroundColor: '#dff8ec',
    borderRadius: 7,
    color: '#087a45',
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: globalWidth('2%'),
    paddingVertical: globalWidth('1.1%'),
  },
  inactivePill: {
    backgroundColor: '#f0f2f7',
    borderRadius: 7,
    color: colors.textSecondary,
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: globalWidth('2%'),
    paddingVertical: globalWidth('1.1%'),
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
});
