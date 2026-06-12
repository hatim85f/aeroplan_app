import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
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
  deleteSalesChannel,
  getSalesChannelById,
  updateSalesChannelStatus,
} from '../../store/salesChannels/salesChannelActions';
import {
  getSalesChannelFromResult,
  getSalesChannelId,
  getSalesChannelKey,
  getSalesChannelName,
  isSalesChannelActive,
} from './salesChannelUtils';

export default function SalesChannelDetailsScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const isManager = canManageStructure(userDetails?.user);
  const initialChannel = route?.params?.channel || {};
  const channelId = route?.params?.channelId || getSalesChannelId(initialChannel);
  const [channel, setChannel] = useState(initialChannel);
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);

  const loadChannel = useCallback(async () => {
    if (!token || !channelId || !isManager) return;

    try {
      setLoading(true);
      const result = await getSalesChannelById(token, channelId);
      setChannel(getSalesChannelFromResult(result));
    } catch (error) {
      Alert.alert('Sales channel failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [channelId, isManager, token]);

  useEffect(() => {
    if (!isManager) {
      Alert.alert('Access denied', 'Only managers can manage sales channels.');
      navigation.navigate('Products');
      return;
    }

    loadChannel();
  }, [isManager, loadChannel, navigation]);

  const active = isSalesChannelActive(channel);

  const handleStatusToggle = async () => {
    const nextActive = !active;
    try {
      setUpdating(true);
      await updateSalesChannelStatus(token, channelId, {
        status: nextActive ? 'active' : 'inactive',
        isActive: nextActive,
      });
      setChannel((current) => ({
        ...current,
        status: nextActive ? 'active' : 'inactive',
        isActive: nextActive,
      }));
      Alert.alert('Sales channel updated', `Channel is now ${nextActive ? 'active' : 'inactive'}.`);
    } catch (error) {
      Alert.alert('Status update failed', error.message);
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = () => {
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
              setUpdating(true);
              await deleteSalesChannel(token, channelId);
              Alert.alert('Sales channel deleted');
              navigation.navigate('SalesChannels');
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

  if (!isManager) {
    return null;
  }

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadChannel} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable onPress={() => navigateBack(navigation, 'SalesChannels')} style={styles.headerIcon}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={28} />
          </Pressable>
          <Text style={styles.title}>Channel Details</Text>
          <Pressable
            onPress={() => navigation.navigate('CreateSalesChannel', { channel, channelId })}
            style={styles.editHeaderButton}
          >
            <Text style={styles.editHeaderText}>Edit Channel</Text>
          </Pressable>
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.channelIcon}>
            <MaterialCommunityIcons color={colors.primary} name="tag-outline" size={42} />
          </View>
          <View style={styles.summaryCopy}>
            <Text style={styles.channelName}>{getSalesChannelName(channel)}</Text>
            <Text style={styles.channelKey}>{getSalesChannelKey(channel) || 'Auto key'}</Text>
            <Text style={styles.description}>{channel.description || 'No description available.'}</Text>
            <View style={styles.badgeRow}>
              <Text style={active ? styles.activePill : styles.inactivePill}>{active ? 'Active' : 'Inactive'}</Text>
              <Text style={channel.allowRepOrders ? styles.orderPill : styles.inactivePill}>
                {channel.allowRepOrders ? 'Rep Orders' : 'No Orders'}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.metricCard}>
          <Metric label="FOC applicable" value={channel.focEnabled === false ? 'No' : 'Yes'} />
          <Metric label="Rep orders" value={channel.allowRepOrders ? 'Allowed' : 'Blocked'} />
          <Metric label="Status" value={active ? 'Active' : 'Inactive'} />
        </View>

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
    justifyContent: 'center',
    minHeight: globalWidth('10%'),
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
  channelIcon: {
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: 8,
    height: globalWidth('24%'),
    justifyContent: 'center',
    width: globalWidth('24%'),
  },
  summaryCopy: {
    flex: 1,
    gap: 7,
  },
  channelName: {
    color: colors.textPrimary,
    fontSize: scaleFont(24),
    fontWeight: '900',
  },
  channelKey: {
    color: colors.primary,
    fontSize: scaleFont(13),
    fontWeight: '800',
  },
  description: {
    color: colors.textSecondary,
    fontSize: scaleFont(13),
    lineHeight: 18,
  },
  metricCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    padding: globalWidth('4%'),
  },
  badgeRow: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metric: {
    flex: 1,
    gap: 5,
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
  orderPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#e9ddff',
    borderRadius: 7,
    color: colors.secondary,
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
});
