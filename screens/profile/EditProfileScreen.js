import { useMemo, useState } from "react";
import {
  Alert,
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import AppButton from "../../component/AppButton";
import FormInput from "../../component/FormInput";
import useCloudinaryUpload from "../../hooks/useCloudinaryUpload";
import { colors } from "../../constants/colors";
import { scaleFont } from '../../constants/globalWidth';
import { getDisplayName, getProfileInitials, getProfilePicture } from "../../constants/profile";
import {
  saveUserDetails,
  updateUserProfile,
} from "../../store/auth/authActions";

const roleOptions = [
  { label: "Manager", value: "manager" },
  { label: "Senior Manager", value: "senior_manager" },
  { label: "Medical Representative", value: "representative" },
  { label: "Admin", value: "admin" },
];

const firstValue = (...values) =>
  values.find((value) => value !== null && value !== undefined && value !== "") ?? "";

const roleLabel = (value) =>
  roleOptions.find((option) => option.value === value)?.label || "Medical Representative";

const parseDateValue = (value) => {
  const date = value ? new Date(value) : new Date();
  return Number.isNaN(date.getTime()) ? new Date() : date;
};

const formatDateLabel = (value) => {
  if (!value) {
    return "";
  }

  return parseDateValue(value).toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDatePayload = (date) => date.toISOString().split("T")[0];

export default function EditProfileScreen({
  navigation,
  onUserDetailsChanged,
  userDetails,
}) {
  const insets = useSafeAreaInsets();
  const user = userDetails?.user || {};
  const token = userDetails?.token;
  const initialImage = getProfilePicture(user);
  const [form, setForm] = useState({
    fullName: firstValue(user.displayName, user.fullName),
    userName: firstValue(user.userName),
    phone: firstValue(user.phone),
    position: firstValue(user.position),
    designation: firstValue(user.designation),
    joinDate: firstValue(user.joinDate),
    territory: firstValue(user.territory),
    area: firstValue(user.area),
    managerAppId: firstValue(user.managerAppId, user.manager?.appId),
    role: firstValue(user.role, "representative"),
    profilePicture: initialImage,
  });
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const { asset, imageUrl, pickAndUploadImage, uploading } = useCloudinaryUpload({
    folder: "aeroplan/profile",
  });

  const previewImage = imageUrl || asset?.uri || form.profilePicture;
  const status = firstValue(user.status, "pending");
  const appId = firstValue(user.appId, "-");
  const currentTeam = firstValue(user.team?.name, user.teamName, user.teamId, "-");

  const updateField = (field) => (value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleCopyAppId = async () => {
    if (appId === "-") {
      return;
    }

    await Clipboard.setStringAsync(appId);
    Alert.alert("Copied", "App ID copied.");
  };

  const handlePickPhoto = async () => {
    try {
      const result = await pickAndUploadImage();

    if (result?.secureUrl || result?.url) {
        updateField("profilePicture")(result.secureUrl || result.url);
      }
    } catch (error) {
      Alert.alert("Upload failed", error.message);
    }
  };

  const profilePayload = useMemo(
    () => ({
      fullName: form.fullName.trim(),
      userName: form.userName.trim(),
      phone: form.phone.trim(),
      position: form.position.trim(),
      designation: form.designation.trim(),
      joinDate: form.joinDate.trim(),
      territory: form.territory.trim(),
      area: form.area.trim(),
      managerAppId: form.managerAppId.trim(),
      role: form.role,
      profilePicture: form.profilePicture,
    }),
    [form],
  );

  const handleSave = async () => {
    if (!token) {
      Alert.alert("Missing session", "Please log in again.");
      return;
    }

    try {
      setSaving(true);
      const updatedUser = await updateUserProfile(token, profilePayload);
      const nextUserDetails = {
        ...userDetails,
        user: {
          ...user,
          ...updatedUser,
        },
      };

      await saveUserDetails(nextUserDetails);
      onUserDetailsChanged?.(nextUserDetails);
      Alert.alert("Profile updated", "Your changes were saved.");
      navigation.goBack();
    } catch (error) {
      Alert.alert("Update failed", error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDateChange = (event, selectedDate) => {
    setShowDatePicker(false);

    if (event.type === "dismissed" || !selectedDate) {
      return;
    }

    updateField("joinDate")(formatDatePayload(selectedDate));
  };

  return (
    <SafeAreaView style={[styles.safeArea, { paddingTop: Math.max(insets.top, 22) }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons color={colors.textPrimary} name="arrow-back" size={24} />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.title}>Edit Profile</Text>
            <Text style={styles.subtitle}>Update your personal and work information.</Text>
          </View>
        </View>

        <View style={styles.photoBlock}>
          <View style={styles.avatarWrap}>
            {previewImage ? (
              <Image source={{ uri: previewImage }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarText}>
                  {getProfileInitials(form.fullName || getDisplayName(user))}
                </Text>
              </View>
            )}
            <Pressable onPress={handlePickPhoto} style={styles.cameraButton}>
              <Ionicons color={colors.white} name="camera" size={22} />
            </Pressable>
          </View>
          <Text style={styles.photoText}>
            {uploading ? "Uploading profile photo..." : "Upload or change your profile photo"}
          </Text>
        </View>

        <View style={styles.card}>
          <SectionTitle icon="account-outline" title="Personal & Work Information" />
          <FormInput
            autoCapitalize="words"
            label="Full Name"
            onChangeText={updateField("fullName")}
            placeholder="Ahmed Hassan"
            value={form.fullName}
          />
          <FormInput
            label="Username"
            onChangeText={updateField("userName")}
            placeholder="ahmed.hassan"
            value={form.userName}
          />
          <FormInput
            keyboardType="phone-pad"
            label="Phone Number"
            onChangeText={updateField("phone")}
            placeholder="+20 100 123 4567"
            value={form.phone}
          />
          <FormInput
            autoCapitalize="words"
            label="Position"
            onChangeText={updateField("position")}
            placeholder="Medical Representative"
            value={form.position}
          />
          <FormInput
            autoCapitalize="words"
            label="Designation"
            onChangeText={updateField("designation")}
            placeholder="Senior Medical Representative"
            value={form.designation}
          />
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Joining Date</Text>
            <Pressable onPress={() => setShowDatePicker(true)} style={styles.dateInput}>
              <Text style={[styles.dateText, !form.joinDate && styles.datePlaceholder]}>
                {formatDateLabel(form.joinDate) || "Select joining date"}
              </Text>
              <Ionicons color={colors.textSecondary} name="calendar-outline" size={20} />
            </Pressable>
          </View>
          {showDatePicker ? (
            <DateTimePicker
              mode="date"
              onChange={handleDateChange}
              value={parseDateValue(form.joinDate)}
            />
          ) : null}
          <FormInput
            autoCapitalize="words"
            label="Territory"
            onChangeText={updateField("territory")}
            placeholder="Cairo North"
            value={form.territory}
          />
          <FormInput
            autoCapitalize="words"
            label="Area"
            onChangeText={updateField("area")}
            placeholder="Nasr City"
            value={form.area}
          />
          <FormInput
            label="Manager App ID"
            onChangeText={updateField("managerAppId")}
            placeholder="Enter manager App ID"
            value={form.managerAppId}
          />

          <Text style={styles.fieldLabel}>Role</Text>
          <View style={styles.roleGrid}>
            {roleOptions.map((option) => {
              const selected = form.role === option.value;

              return (
                <Pressable
                  key={option.value}
                  onPress={() => updateField("role")(option.value)}
                  style={[styles.roleOption, selected && styles.roleOptionActive]}
                >
                  <Text style={[styles.roleOptionText, selected && styles.roleOptionTextActive]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.card}>
          <SectionTitle icon="lock-outline" title="Read-Only Information" variant="purple" />
          <ReadOnlyRow icon="email-outline" label="Email" value={firstValue(user.email, "-")} />
          <ReadOnlyRow
            actionLabel="Copy"
            icon="identifier"
            label="App ID"
            onAction={handleCopyAppId}
            value={appId}
          />
          <ReadOnlyRow icon="account-outline" label="Current Role" value={roleLabel(user.role)} />
          <ReadOnlyRow icon="shield-check-outline" label="Status" value={status} />
          <ReadOnlyRow icon="account-group-outline" label="Current Team" value={currentTeam} />
        </View>

        <View style={styles.footer}>
          <AppButton
            onPress={() => navigation.goBack()}
            style={styles.footerButton}
            title="Cancel"
            variant="outline"
          />
          <AppButton
            disabled={saving || uploading}
            onPress={handleSave}
            style={styles.footerButton}
            title={saving ? "Saving..." : "Save Changes"}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function SectionTitle({ icon, title, variant = "blue" }) {
  return (
    <View style={styles.sectionTitleRow}>
      <View style={[styles.sectionIcon, variant === "purple" && styles.sectionIconPurple]}>
        <MaterialCommunityIcons
          color={variant === "purple" ? colors.secondary : colors.primary}
          name={icon}
          size={24}
        />
      </View>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

function ReadOnlyRow({ actionLabel, icon, label, onAction, value }) {
  return (
    <View style={styles.readOnlyRow}>
      <MaterialCommunityIcons color={colors.primary} name={icon} size={22} />
      <Text style={styles.readOnlyLabel}>{label}</Text>
      <Text style={styles.readOnlyValue}>{value}</Text>
      {actionLabel ? (
        <Pressable onPress={onAction} style={styles.copyButton}>
          <Text style={styles.copyText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.backgroundColor,
    flex: 1,
  },
  container: {
    gap: 16,
    padding: 18,
    paddingBottom: 28,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    gap: 14,
  },
  backButton: {
    alignItems: "center",
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    height: 50,
    justifyContent: "center",
    width: 50,
  },
  headerText: {
    flex: 1,
  },
  title: {
    color: colors.textPrimary,
    fontSize: scaleFont(28),
    fontWeight: "900",
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: scaleFont(14),
    marginTop: 3,
  },
  photoBlock: {
    alignItems: "center",
    paddingVertical: 10,
  },
  avatarWrap: {
    height: 132,
    width: 132,
  },
  avatar: {
    backgroundColor: colors.surfaceSoft,
    borderColor: colors.white,
    borderRadius: 66,
    borderWidth: 4,
    height: 132,
    width: 132,
  },
  avatarFallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: colors.primary,
    fontSize: scaleFont(32),
    fontWeight: "900",
  },
  cameraButton: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderColor: colors.white,
    borderRadius: 26,
    borderWidth: 3,
    bottom: 4,
    height: 52,
    justifyContent: "center",
    position: "absolute",
    right: -5,
    width: 52,
  },
  photoText: {
    color: colors.textSecondary,
    fontSize: scaleFont(14),
    fontWeight: "700",
    marginTop: 12,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    gap: 14,
    padding: 16,
  },
  sectionTitleRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    marginBottom: 2,
  },
  sectionIcon: {
    alignItems: "center",
    backgroundColor: colors.primaryLight,
    borderRadius: 12,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  sectionIconPurple: {
    backgroundColor: "#efe9ff",
  },
  sectionTitle: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(18),
    fontWeight: "900",
  },
  fieldLabel: {
    color: colors.textPrimary,
    fontSize: scaleFont(13),
    fontWeight: "700",
  },
  fieldGroup: {
    gap: 7,
    width: "100%",
  },
  dateInput: {
    alignItems: "center",
    backgroundColor: colors.inputBackground,
    borderColor: colors.border,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 50,
    paddingHorizontal: 14,
  },
  dateText: {
    color: colors.textPrimary,
    fontSize: scaleFont(14),
    fontWeight: "700",
  },
  datePlaceholder: {
    color: colors.textMuted,
    fontWeight: "400",
  },
  roleGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  roleOption: {
    alignItems: "center",
    backgroundColor: colors.surfaceSoft,
    borderColor: colors.border,
    borderRadius: 11,
    borderWidth: 1,
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  roleOptionActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  roleOptionText: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: "800",
  },
  roleOptionTextActive: {
    color: colors.white,
  },
  readOnlyRow: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: "row",
    gap: 10,
    minHeight: 50,
    paddingHorizontal: 12,
  },
  readOnlyLabel: {
    color: colors.textSecondary,
    flex: 0.8,
    fontSize: scaleFont(13),
    fontWeight: "700",
  },
  readOnlyValue: {
    color: colors.textPrimary,
    flex: 1.2,
    fontSize: scaleFont(13),
    fontWeight: "800",
    textAlign: "right",
  },
  copyButton: {
    backgroundColor: "#f3edff",
    borderColor: "#cdb7ff",
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  copyText: {
    color: colors.secondary,
    fontSize: scaleFont(12),
    fontWeight: "900",
  },
  footer: {
    flexDirection: "row",
    gap: 12,
  },
  footerButton: {
    flex: 1,
    width: "auto",
  },
});
