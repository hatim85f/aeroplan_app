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
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import FormInput from '../../component/FormInput';
import { colors } from '../../constants/colors';
import { globalWidth, scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { navigateBack } from '../../navigation/navigationUtils';
import {
  createSalesChannel,
  getSalesChannelById,
  updateSalesChannel,
} from '../../store/salesChannels/salesChannelActions';
import {
  emptySalesChannelForm,
  getSalesChannelFromResult,
  getSalesChannelId,
  salesChannelFormToPayload,
  salesChannelToForm,
} from './salesChannelUtils';

export default function SalesChannelFormScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const isManager = canManageStructure(userDetails?.user);
  const channelId = route?.params?.channelId || getSalesChannelId(route?.params?.channel);
  const isEditing = Boolean(channelId);
  const inputRefs = useRef({});
  const [form, setForm] = useState(emptySalesChannelForm());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadChannel = useCallback(async () => {
    if (!token || !isManager || !isEditing) return;

    try {
      setLoading(true);
      const result = await getSalesChannelById(token, channelId);
      setForm(salesChannelToForm(getSalesChannelFromResult(result)));
    } catch (error) {
      Alert.alert('Sales channel failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [channelId, isEditing, isManager, token]);

  useEffect(() => {
    if (!isManager) {
      Alert.alert('Access denied', 'Only managers can create or edit sales channels.');
      navigation.navigate('SalesChannels');
      return;
    }

    if (route?.params?.channel) {
      setForm(salesChannelToForm(route.params.channel));
    }
    loadChannel();
  }, [isManager, loadChannel, navigation, route?.params?.channel]);

  const updateField = (field) => (value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const setInputRef = (key) => (node) => {
    inputRefs.current[key] = node;
  };

  const focusInput = (key) => {
    inputRefs.current[key]?.focus?.();
  };

  const handleSave = async () => {
    if (!form.channelName.trim()) {
      Alert.alert('Missing channel name', 'Channel name is required.');
      return;
    }

    const payload = salesChannelFormToPayload(form);

    try {
      setSaving(true);
      if (isEditing) {
        await updateSalesChannel(token, channelId, payload);
        Alert.alert('Sales channel updated');
        navigation.navigate('SalesChannelDetail', { channelId, channel: { ...payload, _id: channelId } });
        return;
      }

      const result = await createSalesChannel(token, payload);
      const channel = getSalesChannelFromResult(result);
      Alert.alert('Sales channel created');
      navigation.navigate('SalesChannels');
      if (getSalesChannelId(channel)) {
        navigation.navigate('SalesChannelDetail', { channelId: getSalesChannelId(channel), channel });
      }
    } catch (error) {
      Alert.alert(isEditing ? 'Update failed' : 'Create failed', error.message);
    } finally {
      setSaving(false);
    }
  };

  if (!isManager) {
    return null;
  }

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigateBack(navigation, isEditing ? 'SalesChannelDetail' : 'SalesChannels', { channelId })} style={styles.backButton}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
          </Pressable>
          <Text style={styles.title}>{isEditing ? 'Edit Channel' : 'Add Channel'}</Text>
          <View style={styles.backButton} />
        </View>

        <View style={styles.card}>
          <FormInput
            autoCapitalize="words"
            label="Channel Name *"
            onChangeText={updateField('channelName')}
            onSubmitEditing={() => focusInput('channelKey')}
            placeholder="Direct"
            ref={setInputRef('channelName')}
            value={form.channelName}
          />
          <FormInput
            autoCapitalize="none"
            label="Channel Key"
            onChangeText={updateField('channelKey')}
            onSubmitEditing={() => focusInput('description')}
            placeholder="Leave empty to auto-generate"
            ref={setInputRef('channelKey')}
            value={form.channelKey}
          />
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Description</Text>
            <TextInput
              blurOnSubmit
              multiline
              onChangeText={updateField('description')}
              placeholder="Private direct sales channel"
              placeholderTextColor={colors.textMuted}
              ref={setInputRef('description')}
              returnKeyType="done"
              style={styles.textArea}
              value={form.description}
            />
          </View>

          <View style={styles.switchRow}>
            <View style={styles.switchCopy}>
              <Text style={styles.label}>FOC applicable for this channel</Text>
              <Text style={styles.helperText}>{form.focEnabled ? 'Product FOC defaults can be configured.' : 'Backend will force FOC to 0.'}</Text>
            </View>
            <Switch
              onValueChange={updateField('focEnabled')}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={form.focEnabled ? colors.primary : colors.textMuted}
              value={form.focEnabled}
            />
          </View>

          <View style={styles.switchRow}>
            <View style={styles.switchCopy}>
              <Text style={styles.label}>Allow medical reps to create orders in this channel</Text>
              <Text style={styles.helperText}>When enabled, this channel appears in order creation.</Text>
            </View>
            <Switch
              onValueChange={updateField('allowRepOrders')}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={form.allowRepOrders ? colors.primary : colors.textMuted}
              value={form.allowRepOrders}
            />
          </View>

          <View style={styles.switchRow}>
            <View style={styles.switchCopy}>
              <Text style={styles.label}>Active Status</Text>
              <Text style={styles.helperText}>{form.isActive ? 'Channel is active' : 'Channel is inactive'}</Text>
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

        <View style={styles.actions}>
          <AppButton
            onPress={() => navigation.navigate(isEditing ? 'SalesChannelDetail' : 'SalesChannels', { channelId })}
            title="Cancel"
            variant="outline"
            style={styles.actionButton}
          />
          <AppButton
            disabled={loading || saving}
            onPress={handleSave}
            title={saving ? 'Saving...' : isEditing ? 'Update Channel' : 'Save Channel'}
            style={styles.actionButton}
          />
        </View>
      </ScrollView>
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
  switchRow: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: globalWidth('3%'),
  },
  switchCopy: {
    flex: 1,
    paddingRight: 12,
  },
  helperText: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
    marginTop: 3,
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
