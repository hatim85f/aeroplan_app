import { useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';
import { APP_VERSION, BUILD_NUMBER, COPYRIGHT, SUPPORT_EMAIL } from '../../constants/legal';
import { deleteMyAccount } from '../../store/auth/authActions';

function SettingRow({ icon, iconColor, label, labelColor, onPress, value, valueTag, right, last }) {
  const content = (
    <>
      {icon ? (
        <Ionicons color={iconColor || colors.primary} name={icon} size={20} style={styles.rowIcon} />
      ) : null}
      <Text style={[styles.rowLabel, labelColor && { color: labelColor }]}>{label}</Text>
      {value ? <Text style={styles.rowValue}>{value}</Text> : null}
      {valueTag ? (
        <View style={styles.tag}>
          <Text style={styles.tagText}>{valueTag}</Text>
        </View>
      ) : null}
      {right !== undefined
        ? right
        : onPress
          ? <Ionicons color={colors.textMuted} name="chevron-forward" size={20} style={styles.chevron} />
          : null}
    </>
  );

  if (!onPress) {
    return <View style={[styles.row, last && styles.rowLast]}>{content}</View>;
  }

  return (
    <Pressable onPress={onPress} style={[styles.row, last && styles.rowLast]}>
      {content}
    </Pressable>
  );
}

export default function SettingsScreen({ navigation, userDetails, onLogout }) {
  const insets = useSafeAreaInsets();
  const [deleting, setDeleting] = useState(false);

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete My Account',
      'This will deactivate your account and sign you out. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteMyAccount(userDetails.token);
              onLogout?.();
            } catch (error) {
              setDeleting(false);
              Alert.alert('Could not delete account', error?.message || 'Please try again.');
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.openDrawer()} style={styles.headerIcon}>
          <Ionicons color={colors.textPrimary} name="menu" size={26} />
        </Pressable>
        <Text style={styles.title}>Settings</Text>
        <View style={styles.headerIcon} />
      </View>

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <Text style={styles.cardLabel}>Account</Text>
        <View style={styles.card}>
          <SettingRow
            icon="key-outline"
            label="Change Password"
            onPress={() => navigation.navigate('ChangePassword')}
          />
          <SettingRow
            icon="trash-outline"
            iconColor={colors.danger}
            label="Delete My Account"
            labelColor={colors.danger}
            onPress={deleting ? undefined : handleDeleteAccount}
            right={
              deleting ? (
                <ActivityIndicator color={colors.danger} style={styles.chevron} />
              ) : (
                <Ionicons color={colors.danger} name="chevron-forward" size={20} style={styles.chevron} />
              )
            }
            last
          />
        </View>

        <Text style={styles.cardLabel}>Preferences</Text>
        <View style={styles.card}>
          <SettingRow
            icon="color-palette-outline"
            label="Theme"
            valueTag="Coming Soon"
            last
          />
        </View>

        <Text style={styles.cardLabel}>Support</Text>
        <View style={styles.card}>
          <SettingRow
            icon="mail-outline"
            label="Contact Support"
            onPress={() => Linking.openURL('mailto:' + SUPPORT_EMAIL)}
          />
          <SettingRow
            icon="bug-outline"
            label="Report a Problem"
            onPress={() => navigation.navigate('Feedback', { type: 'problem' })}
          />
          <SettingRow
            icon="chatbubble-ellipses-outline"
            label="Send Feedback"
            onPress={() => navigation.navigate('Feedback', { type: 'feedback' })}
            last
          />
        </View>

        <Text style={styles.cardLabel}>About</Text>
        <View style={styles.card}>
          <SettingRow icon="information-circle-outline" label="App Version" value={APP_VERSION} />
          <SettingRow icon="construct-outline" label="Build Number" value={BUILD_NUMBER} last />
        </View>

        <Text style={styles.cardLabel}>Legal</Text>
        <View style={styles.card}>
          <SettingRow
            icon="shield-checkmark-outline"
            label="Privacy Policy"
            onPress={() => navigation.navigate('PrivacyPolicy')}
          />
          <SettingRow
            icon="document-text-outline"
            label="Terms & Conditions"
            onPress={() => navigation.navigate('Terms')}
            last
          />
        </View>

        <View style={styles.footer}>
          <Text style={styles.copyright}>{COPYRIGHT}</Text>
          <Text style={styles.footerVersion}>
            AeroPlan · v{APP_VERSION} (build {BUILD_NUMBER})
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 6 },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  container: { gap: 8, padding: 16, paddingBottom: 40 },
  cardLabel: { color: colors.textMuted, fontSize: scaleFont(11), fontWeight: '900', marginTop: 12, textTransform: 'uppercase' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
  row: { alignItems: 'center', borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 14 },
  rowLast: { borderBottomWidth: 0 },
  rowIcon: { marginRight: 12 },
  rowLabel: { color: colors.textPrimary, flex: 1, fontSize: scaleFont(14), fontWeight: '800' },
  rowValue: { color: colors.textSecondary, fontSize: scaleFont(14), fontWeight: '800' },
  chevron: { marginLeft: 8 },
  tag: { backgroundColor: colors.surfaceSoft, borderRadius: 8, marginLeft: 8, paddingHorizontal: 8, paddingVertical: 3 },
  tagText: { color: colors.textMuted, fontSize: scaleFont(10), fontWeight: '900', textTransform: 'uppercase' },
  footer: { alignItems: 'center', gap: 4, marginTop: 28 },
  copyright: { color: colors.textMuted, fontSize: scaleFont(12), fontWeight: '800', textAlign: 'center' },
  footerVersion: { color: colors.textMuted, fontSize: scaleFont(11), fontWeight: '700', textAlign: 'center' },
});
