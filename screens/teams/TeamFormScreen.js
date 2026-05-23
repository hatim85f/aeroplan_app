import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { createTeam, getLines, getTeam, updateTeam } from '../../store/teams/teamActions';
import {
  asList,
  getLineId,
  getLineIds,
  getLineName,
  getTeamFromResult,
  getTeamId,
} from './teamUtils';

const defaultForm = {
  name: '',
  description: '',
  lineIds: [],
  territory: '',
  area: '',
  visibility: 'private',
  isActive: true,
  teamLogo: '',
};

const getSyncCount = (value) => {
  if (Array.isArray(value)) {
    return value.length;
  }

  const count = Number(value);
  return Number.isFinite(count) ? count : 0;
};

const getTeamSaveMessage = (result) => {
  const meta = result?.meta || result?.data?.meta || {};
  const added = getSyncCount(meta.autoAddedMembers);
  const skipped = getSyncCount(meta.skippedAssignedMembers);

  return `Team saved. ${added} reps added from selected lines. ${skipped} already assigned reps skipped.`;
};

export default function TeamFormScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const canEditTeams = canManageStructure(userDetails?.user);
  const teamId = route.params?.teamId;
  const isEditing = Boolean(teamId);
  const [form, setForm] = useState(defaultForm);
  const [lines, setLines] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const selectedLines = useMemo(
    () => lines.filter((line) => form.lineIds.includes(getLineId(line))),
    [form.lineIds, lines],
  );

  const updateField = (field) => (value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const toggleLine = (lineId) => {
    setForm((current) => ({
      ...current,
      lineIds: current.lineIds.includes(lineId)
        ? current.lineIds.filter((currentLineId) => currentLineId !== lineId)
        : [...current.lineIds, lineId],
    }));
  };

  const loadInitialData = useCallback(async () => {
    if (!token || !canEditTeams) {
      return;
    }

    try {
      setLoading(true);
      const lineResult = await getLines(token);
      const nextLines = asList(lineResult, ['lines']);
      setLines(nextLines);

      if (teamId) {
        const teamResult = await getTeam(token, teamId);
        const team = getTeamFromResult(teamResult);
        setForm({
          name: team.teamName || team.name || '',
          description: team.description || '',
          lineIds: getLineIds(team),
          territory: team.territory || '',
          area: team.area || '',
          visibility: team.visibility || (team.isPrivate === false ? 'public' : 'private'),
          isActive: team.isActive !== false,
          teamLogo: team.teamLogo || team.logo || team.logoUrl || '',
        });
      }
    } catch (error) {
      Alert.alert('Team setup failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [canEditTeams, teamId, token]);

  useEffect(() => {
    if (!canEditTeams) {
      Alert.alert('Access denied', 'Only managers can create or edit teams.');
      navigation.navigate('Teams');
      return;
    }

    loadInitialData();
  }, [canEditTeams, loadInitialData, navigation]);

  const handleSaveTeam = async () => {
    if (!canEditTeams) {
      Alert.alert('Access denied', 'Only managers can create or edit teams.');
      return;
    }

    const lineNames = form.lineIds.map((lineId) =>
      getLineName(lines.find((line) => getLineId(line) === lineId) || lineId),
    );
    const payload = {
      teamName: form.name.trim(),
      description: form.description.trim(),
      lineIds: [...form.lineIds],
      lineNames,
      territory: form.territory.trim(),
      area: form.area.trim(),
      visibility: form.visibility,
      isActive: form.isActive,
      ...(form.teamLogo ? { teamLogo: form.teamLogo } : {}),
    };

    if (!payload.teamName || !payload.lineIds.length || !payload.territory || !payload.area) {
      Alert.alert('Missing team details', 'Team name, at least one line, territory, and area are required.');
      return;
    }

    try {
      setSaving(true);

      if (isEditing) {
        const result = await updateTeam(token, teamId, payload);

        Alert.alert('Team saved', getTeamSaveMessage(result));
        navigation.navigate('Teams');
        return;
      } else {
        const result = await createTeam(token, payload);
        const createdTeam = getTeamFromResult(result);
        const createdTeamId = getTeamId(createdTeam);

        Alert.alert('Team saved', getTeamSaveMessage(result));
        if (createdTeamId) {
          navigation.navigate('TeamDetail', { teamId: createdTeamId });
        } else {
          navigation.navigate('Teams');
        }
        return;
      }
    } catch (error) {
      Alert.alert('Save team failed', error.message);
    } finally {
      setSaving(false);
    }
  };

  if (!canEditTeams) {
    return null;
  }

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={26} />
          </Pressable>
          <Text style={styles.title}>{isEditing ? 'Edit Team' : 'Create Team'}</Text>
          <View style={styles.backButton} />
        </View>

        <Text style={styles.sectionTitle}>Team Identity</Text>
        <Text style={styles.label}>Team Logo</Text>
        <View style={styles.logoRow}>
          <View style={styles.logoCircle}>
            {form.teamLogo ? (
              <Image source={{ uri: form.teamLogo }} style={styles.logoImage} />
            ) : (
              <MaterialCommunityIcons color={colors.primaryDark} name="camera" size={24} />
            )}
          </View>
          <View style={styles.logoPicker}>
            <CloudinaryImagePicker
              buttonTitle="Upload Logo"
              folder="aeroplan/team-logos"
              onUploaded={(result) => updateField('teamLogo')(result.secureUrl || result.url)}
              previewSize={70}
              showPreview={false}
            />
            <Text style={styles.helpText}>PNG, JPG or WebP. Max size 2MB</Text>
          </View>
        </View>

        <FormInput
          autoCapitalize="words"
          label="Team Name *"
          onChangeText={updateField('name')}
          placeholder="North Stars"
          value={form.name}
        />

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Description</Text>
          <TextInput
            multiline
            onChangeText={updateField('description')}
            placeholder="Medical representatives team covering North Region."
            placeholderTextColor={colors.textMuted}
            style={styles.textArea}
            value={form.description}
          />
          <Text style={styles.counter}>{form.description.length}/250</Text>
        </View>

        <Text style={styles.sectionTitle}>Line Coverage</Text>
        <Text style={styles.label}>Lines *</Text>
        <View style={styles.lineList}>
          {lines.map((line) => {
            const lineId = getLineId(line);
            const selected = form.lineIds.includes(lineId);

            return (
              <Pressable
                key={lineId}
                onPress={() => toggleLine(lineId)}
                style={[styles.lineOption, selected && styles.selectedLine]}
              >
                <MaterialCommunityIcons color={colors.textPrimary} name="stethoscope" size={20} />
                <View style={styles.lineCopy}>
                  <Text style={styles.lineText}>{getLineName(line)}</Text>
                  <Text style={styles.lineIdText}>{lineId}</Text>
                </View>
                {selected && <Ionicons color={colors.primary} name="checkmark" size={18} />}
              </Pressable>
            );
          })}
        </View>

        {selectedLines.length > 0 && (
          <View style={styles.infoBox}>
            <Ionicons color={colors.primary} name="information-circle-outline" size={19} />
            <Text style={styles.infoText}>
              Selected lines will be saved using their system Line IDs.
            </Text>
          </View>
        )}

        <AppButton
          onPress={() => navigation.navigate('CreateLine')}
          title="+  Add Line"
          variant="outline"
        />

        <Text style={styles.sectionTitle}>Territory / Area</Text>
        <View style={styles.twoColumn}>
          <FormInput
            label="Territory"
            onChangeText={updateField('territory')}
            placeholder="North Region"
            value={form.territory}
          />
          <FormInput
            label="Area"
            onChangeText={updateField('area')}
            placeholder="North Zone"
            value={form.area}
          />
        </View>

        <Text style={styles.sectionTitle}>Team Settings</Text>
        <View style={styles.settingsRow}>
          <Pressable
            onPress={() =>
              updateField('visibility')(form.visibility === 'private' ? 'public' : 'private')
            }
            style={styles.visibilityButton}
          >
            <MaterialCommunityIcons color={colors.textPrimary} name="lock-outline" size={18} />
            <Text style={styles.visibilityText}>{form.visibility}</Text>
            <Ionicons color={colors.textPrimary} name="chevron-down" size={16} />
          </Pressable>
          <View style={styles.switchBox}>
            <Text style={styles.label}>Active Status</Text>
            <Switch
              onValueChange={updateField('isActive')}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={form.isActive ? colors.primary : colors.textMuted}
              value={form.isActive}
            />
          </View>
        </View>

        <View style={styles.actionRow}>
          <AppButton onPress={() => navigation.goBack()} title="Cancel" variant="outline" style={styles.actionButton} />
          <AppButton
            disabled={loading || saving}
            onPress={handleSaveTeam}
            title={saving ? 'Saving...' : 'Save Team'}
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
    marginTop: 6,
  },
  label: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: '800',
  },
  logoRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 18,
  },
  logoCircle: {
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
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
    minHeight: 88,
    padding: 12,
    textAlignVertical: 'top',
  },
  counter: {
    alignSelf: 'flex-end',
    color: colors.textSecondary,
    fontSize: scaleFont(11),
  },
  lineList: {
    gap: 8,
  },
  lineOption: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  selectedLine: {
    borderColor: colors.primary,
  },
  lineText: {
    color: colors.textPrimary,
    fontSize: scaleFont(14),
    fontWeight: '800',
  },
  lineCopy: {
    flex: 1,
    gap: 2,
  },
  lineIdText: {
    color: colors.textSecondary,
    fontSize: scaleFont(11),
    fontWeight: '800',
  },
  infoBox: {
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: 8,
    flexDirection: 'row',
    gap: 8,
    padding: 12,
  },
  infoText: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(12),
    lineHeight: 17,
  },
  twoColumn: {
    gap: 12,
  },
  settingsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  visibilityButton: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    minHeight: 52,
    paddingHorizontal: 12,
  },
  visibilityText: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(14),
    fontWeight: '800',
    textTransform: 'capitalize',
  },
  switchBox: {
    flex: 1,
    gap: 7,
    justifyContent: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 18,
  },
  actionButton: {
    flex: 1,
  },
});
