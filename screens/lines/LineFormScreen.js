import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import CloudinaryImagePicker from '../../component/CloudinaryImagePicker';
import FormInput from '../../component/FormInput';
import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';
import { canManageStructure } from '../../constants/roles';
import { navigateBack } from '../../navigation/navigationUtils';
import { createLine, updateLine } from '../../store/teams/teamActions';

const emptyForm = {
  lineId: '',
  lineName: '',
  lineLogo: '',
  description: '',
  isActive: true,
};

export default function LineFormScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const canCreateLines = canManageStructure(userDetails?.user);
  const existingLine = route?.params?.line ?? null;
  const isEditing = Boolean(existingLine);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const generatedLineId = useMemo(
    () =>
      form.lineName
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 24),
    [form.lineName],
  );

  const updateField = (field) => (value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  useEffect(() => {
    if (!canCreateLines) {
      Alert.alert('Access denied', 'Only managers can manage lines.');
      navigation.navigate('Lines');
    }
  }, [canCreateLines, navigation]);

  useEffect(() => {
    if (existingLine) {
      setForm({
        lineId: existingLine.lineId || existingLine._id || '',
        lineName: existingLine.lineName || existingLine.name || '',
        lineLogo: existingLine.lineLogo || existingLine.logo || existingLine.logoUrl || '',
        description: existingLine.description || '',
        isActive: existingLine.isActive !== false,
      });
    }
  }, [existingLine]);

  const handleSave = async () => {
    if (!canCreateLines) {
      Alert.alert('Access denied', 'Only managers can manage lines.');
      return;
    }

    if (isEditing) {
      const payload = {
        lineName: form.lineName.trim(),
        lineLogo: form.lineLogo,
        description: form.description.trim(),
        isActive: form.isActive,
      };

      if (!payload.lineName) {
        Alert.alert('Missing details', 'Line Name is required.');
        return;
      }

      try {
        setSaving(true);
        await updateLine(token, existingLine.lineId || existingLine._id, payload);
        Alert.alert('Line updated', 'Line details have been saved.');
        navigation.navigate('Lines');
      } catch (error) {
        Alert.alert('Update failed', error.message);
      } finally {
        setSaving(false);
      }
      return;
    }

    const payload = {
      lineId: (form.lineId || generatedLineId).trim().toUpperCase(),
      lineName: form.lineName.trim(),
      lineLogo: form.lineLogo,
      description: form.description.trim(),
      isActive: form.isActive,
    };

    if (!payload.lineId || !payload.lineName) {
      Alert.alert('Missing line details', 'Line ID and Line Name are required.');
      return;
    }

    try {
      setSaving(true);
      await createLine(token, payload);
      setForm(emptyForm);
      Alert.alert('Line created');
      navigation.navigate('Lines');
    } catch (error) {
      Alert.alert('Create line failed', error.message);
    } finally {
      setSaving(false);
    }
  };

  if (!canCreateLines) {
    return null;
  }

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigateBack(navigation, 'Lines')} style={styles.backButton}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
          </Pressable>
          <Text style={styles.title}>{isEditing ? 'Edit Line' : 'Add Line'}</Text>
          <View style={styles.backButton} />
        </View>

        <Text style={styles.sectionTitle}>Line Identity</Text>
        <Text style={styles.label}>Line Logo</Text>
        <View style={styles.logoRow}>
          <View style={styles.logoCircle}>
            {form.lineLogo ? (
              <Image source={{ uri: form.lineLogo }} style={styles.logoImage} />
            ) : (
              <MaterialCommunityIcons color={colors.primary} name="image-plus" size={28} />
            )}
          </View>
          <View style={styles.logoPicker}>
            <CloudinaryImagePicker
              buttonTitle="Upload Logo"
              folder="aeroplan/line-logos"
              onUploaded={(result) => updateField('lineLogo')(result.secureUrl || result.url)}
              showPreview={false}
            />
            <Text style={styles.helpText}>This logo appears in line lists and line details.</Text>
          </View>
        </View>

        {isEditing ? (
          <View style={styles.readOnlyBox}>
            <Text style={styles.label}>Line ID</Text>
            <Text style={styles.readOnlyValue}>{form.lineId}</Text>
            <Text style={styles.readOnlyHint}>Line ID cannot be changed after creation.</Text>
          </View>
        ) : (
          <FormInput
            autoCapitalize="characters"
            label="Line ID *"
            onChangeText={(value) => updateField('lineId')(value.toUpperCase())}
            placeholder={generatedLineId || 'CARDIO'}
            value={form.lineId}
          />
        )}

        <FormInput
          autoCapitalize="words"
          label="Line Name *"
          onChangeText={updateField('lineName')}
          placeholder="Cardiology"
          value={form.lineName}
        />

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Description</Text>
          <TextInput
            multiline
            onChangeText={updateField('description')}
            placeholder="Cardiology product line"
            placeholderTextColor={colors.textMuted}
            style={styles.textArea}
            value={form.description}
          />
        </View>

        <View style={styles.switchRow}>
          <Text style={styles.label}>Active Status</Text>
          <Switch
            onValueChange={updateField('isActive')}
            trackColor={{ false: colors.border, true: colors.primaryLight }}
            thumbColor={form.isActive ? colors.primary : colors.textMuted}
            value={form.isActive}
          />
        </View>

        <View style={styles.actions}>
          <AppButton onPress={() => navigation.navigate('Lines')} title="Cancel" variant="outline" style={styles.actionButton} />
          <AppButton
            disabled={saving}
            onPress={handleSave}
            title={saving ? 'Saving...' : isEditing ? 'Update Line' : 'Save Line'}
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
    gap: 14,
    padding: 18,
    paddingBottom: 34,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  backButton: {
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
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(16),
    fontWeight: '900',
  },
  label: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: '800',
  },
  logoRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 16,
  },
  logoCircle: {
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderColor: colors.border,
    borderRadius: 42,
    borderWidth: 1,
    height: 84,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 84,
  },
  logoImage: {
    height: '100%',
    width: '100%',
  },
  logoPicker: {
    flex: 1,
    gap: 8,
  },
  helpText: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
  },
  inputGroup: {
    gap: 7,
  },
  textArea: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    color: colors.textPrimary,
    fontSize: scaleFont(14),
    minHeight: 90,
    padding: 12,
    textAlignVertical: 'top',
  },
  readOnlyBox: {
    backgroundColor: colors.surfaceSoft,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 4,
    padding: 12,
  },
  readOnlyValue: {
    color: colors.textPrimary,
    fontSize: scaleFont(14),
    fontWeight: '800',
  },
  readOnlyHint: {
    color: colors.textSecondary,
    fontSize: scaleFont(11),
  },
  switchRow: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 18,
  },
  actionButton: {
    flex: 1,
  },
});
