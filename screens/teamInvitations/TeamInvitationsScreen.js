import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppButton from '../../component/AppButton';
import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';
import { getCurrentUser, saveUserDetails } from '../../store/auth/authActions';
import {
  acceptTeamInvitation,
  getTeamInvitations,
  rejectTeamInvitation,
} from '../../store/teamInvitations/teamInvitationActions';
import { asList, formatDate, getInitials, getLineName } from '../teams/teamUtils';

const getInvitationLineLabel = (invitation, fallbackLine) =>
  invitation.lineName ||
  invitation.line?.lineName ||
  invitation.line?.name ||
  invitation.lineId ||
  getLineName(fallbackLine);

export default function TeamInvitationsScreen({
  highlightedInvitationId,
  navigation,
  onUserDetailsChanged,
  userDetails,
}) {
  const insets = useSafeAreaInsets();
  const token = userDetails?.token;
  const user = userDetails?.user || {};
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const loadInvitations = useCallback(async () => {
    if (!token) {
      return;
    }

    try {
      setLoading(true);
      const result = await getTeamInvitations(token, { status: 'pending' });
      setInvitations(asList(result, ['invitations']));
    } catch (error) {
      Alert.alert('Invitations failed', error.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadInvitations();
  }, [loadInvitations]);

  const pendingInvitations = useMemo(
    () => invitations.filter((invitation) => (invitation.status || 'pending') === 'pending'),
    [invitations],
  );

  const invitationHistory = useMemo(
    () => invitations.filter((invitation) => (invitation.status || 'pending') !== 'pending'),
    [invitations],
  );

  const currentLine = user.line || (user.lineId ? { lineId: user.lineId, lineName: user.lineName || user.lineId } : null);

  const refreshUser = async () => {
    const nextUser = await getCurrentUser(token);
    const nextUserDetails = {
      ...userDetails,
      user: nextUser,
    };

    await saveUserDetails(nextUserDetails);
    onUserDetailsChanged?.(nextUserDetails);
  };

  const handleAccept = async (invitationId) => {
    try {
      setBusyId(invitationId);
      await acceptTeamInvitation(token, invitationId);
      await refreshUser();
      await loadInvitations();
      Alert.alert('Invitation accepted', 'You have been assigned to the line.');
    } catch (error) {
      Alert.alert('Accept failed', error.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (invitationId) => {
    try {
      setBusyId(invitationId);
      await rejectTeamInvitation(token, invitationId);
      await loadInvitations();
      Alert.alert('Invitation rejected');
    } catch (error) {
      Alert.alert('Reject failed', error.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadInvitations} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.headerIcon}>
            <Ionicons color={colors.textPrimary} name="chevron-back" size={27} />
          </Pressable>
          <Text style={styles.title}>Line Invitations</Text>
          <Pressable onPress={loadInvitations} style={styles.headerIcon}>
            <Ionicons color={colors.textPrimary} name="notifications-outline" size={23} />
          </Pressable>
        </View>

        <View style={styles.currentTeamCard}>
          <Text style={styles.currentTitle}>Current Line Assignment</Text>
          {currentLine ? (
            <View style={styles.currentContent}>
              <View style={styles.teamAvatar}>
                <Text style={styles.teamAvatarText}>
                  {getInitials(currentLine.lineName || currentLine.lineId || 'L')}
                </Text>
              </View>
              <View style={styles.currentText}>
                <Text style={styles.teamName}>{getLineName(currentLine)}</Text>
                <Text style={styles.metaText}>Line ID: {currentLine.lineId || currentLine.lineName}</Text>
              </View>
              <Text style={styles.activePill}>Active</Text>
            </View>
          ) : (
            <Text style={styles.emptyText}>You are not assigned to a line yet.</Text>
          )}
        </View>

        <Text style={styles.sectionTitle}>Pending Invitations ({pendingInvitations.length})</Text>
        {pendingInvitations.map((invitation) => (
          <InvitationCard
            key={invitation._id || invitation.id}
            busy={busyId === (invitation._id || invitation.id)}
            highlighted={highlightedInvitationId === (invitation._id || invitation.id)}
            invitation={invitation}
            onAccept={() => handleAccept(invitation._id || invitation.id)}
            onReject={() => handleReject(invitation._id || invitation.id)}
          />
        ))}
        {!pendingInvitations.length && (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No pending invitations.</Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>Invitation History</Text>
        {invitationHistory.map((invitation) => (
          <HistoryCard key={invitation._id || invitation.id} invitation={invitation} />
        ))}
        {!invitationHistory.length && (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No invitation history yet.</Text>
          </View>
        )}

        <View style={styles.noteCard}>
          <Ionicons color={colors.primary} name="information-circle-outline" size={20} />
          <View style={styles.noteText}>
            <Text style={styles.noteTitle}>Note</Text>
            <Text style={styles.noteBody}>
              Accepting a line invitation assigns you to the line. Your manager will later add you to a team covering that line.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function InvitationCard({ busy, highlighted, invitation, onAccept, onReject }) {
  const manager = invitation.manager || {};

  return (
    <View style={[styles.invitationCard, highlighted && styles.highlighted]}>
      <View style={styles.invitationTop}>
        <View style={[styles.teamAvatar, styles.secondaryAvatar]}>
          <Text style={styles.teamAvatarText}>{getInitials(getInvitationLineLabel(invitation))}</Text>
        </View>
        <View style={styles.currentText}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.teamName}>{getInvitationLineLabel(invitation) || 'Line Invitation'}</Text>
            <Text style={styles.pendingPill}>Pending</Text>
          </View>
          <Text style={styles.metaText}>Line invitation</Text>
          <Text style={styles.metaText}>Manager: {manager.fullName || invitation.managerName || 'Manager'}</Text>
          <Text style={styles.metaText}>Invited: {formatDate(invitation.createdAt || invitation.invitedAt)}</Text>
        </View>
      </View>
      <View style={styles.actionRow}>
        <AppButton
          disabled={busy}
          onPress={onReject}
          title={busy ? 'Working...' : 'Reject'}
          variant="outline"
          style={styles.actionButton}
        />
        <AppButton
          disabled={busy}
          onPress={onAccept}
          title={busy ? 'Working...' : 'Accept'}
          style={styles.actionButton}
        />
      </View>
    </View>
  );
}

function HistoryCard({ invitation }) {
  const status = invitation.status || 'accepted';
  const accepted = status === 'accepted';

  return (
    <View style={styles.historyCard}>
      <View style={[styles.teamAvatar, accepted ? styles.historyGreen : styles.historyRed]}>
        <Text style={styles.teamAvatarText}>{getInitials(getInvitationLineLabel(invitation))}</Text>
      </View>
      <View style={styles.currentText}>
        <View style={styles.cardTitleRow}>
          <Text style={styles.teamName}>{getInvitationLineLabel(invitation) || 'Line'}</Text>
          <Text style={accepted ? styles.acceptedPill : styles.rejectedPill}>
            {accepted ? 'Accepted' : 'Rejected'}
          </Text>
        </View>
        <Text style={styles.metaText}>Manager: {invitation.manager?.fullName || invitation.managerName || 'Manager'}</Text>
        <Text style={styles.metaText}>
          {accepted ? 'Accepted' : 'Rejected'}: {formatDate(invitation.updatedAt || invitation.respondedAt)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: colors.backgroundColor,
    flex: 1,
  },
  container: {
    gap: 14,
    padding: 16,
    paddingBottom: 34,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  headerIcon: {
    alignItems: 'center',
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  title: {
    color: colors.textPrimary,
    fontSize: scaleFont(17),
    fontWeight: '900',
  },
  currentTeamCard: {
    backgroundColor: '#f4fbf7',
    borderColor: '#caead8',
    borderRadius: 8,
    borderWidth: 1,
    gap: 14,
    padding: 14,
  },
  currentTitle: {
    color: '#087a45',
    fontSize: scaleFont(14),
    fontWeight: '900',
  },
  currentContent: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  teamAvatar: {
    alignItems: 'center',
    backgroundColor: colors.primaryDark,
    borderRadius: 26,
    height: 52,
    justifyContent: 'center',
    width: 52,
  },
  secondaryAvatar: {
    backgroundColor: colors.secondary,
  },
  teamAvatarText: {
    color: colors.white,
    fontSize: scaleFont(16),
    fontWeight: '900',
  },
  currentText: {
    flex: 1,
    gap: 4,
  },
  teamName: {
    color: colors.textPrimary,
    fontSize: scaleFont(15),
    fontWeight: '900',
  },
  metaText: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
    lineHeight: 17,
  },
  activePill: {
    backgroundColor: '#dff8ec',
    borderRadius: 6,
    color: '#087a45',
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(16),
    fontWeight: '900',
    marginTop: 4,
  },
  invitationCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 14,
    padding: 14,
  },
  highlighted: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  invitationTop: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 12,
  },
  cardTitleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
  },
  pendingPill: {
    backgroundColor: '#fff0cf',
    borderRadius: 6,
    color: '#b26c00',
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 14,
  },
  actionButton: {
    flex: 1,
    minHeight: 44,
  },
  historyCard: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    padding: 14,
  },
  historyGreen: {
    backgroundColor: '#099c91',
  },
  historyRed: {
    backgroundColor: '#f02f55',
  },
  acceptedPill: {
    backgroundColor: '#dff8ec',
    borderRadius: 6,
    color: '#087a45',
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  rejectedPill: {
    backgroundColor: '#ffe1e5',
    borderRadius: 6,
    color: colors.danger,
    fontSize: scaleFont(11),
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  emptyCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    padding: 14,
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: scaleFont(13),
  },
  noteCard: {
    alignItems: 'flex-start',
    backgroundColor: colors.primaryLight,
    borderRadius: 8,
    flexDirection: 'row',
    gap: 10,
    padding: 14,
  },
  noteText: {
    flex: 1,
    gap: 4,
  },
  noteTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(14),
    fontWeight: '900',
  },
  noteBody: {
    color: colors.textPrimary,
    fontSize: scaleFont(12),
    lineHeight: 17,
  },
});
