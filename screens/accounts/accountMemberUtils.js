import { getDisplayName } from '../../constants/profile';
import { getMyTeams, getTeamMembers } from '../../store/teams/teamActions';
import { asList, getTeamId } from '../teams/teamUtils';

export const getMemberId = (member = {}) =>
  member._id || member._Id || member.id || member.userId || '';

export const getMemberLabel = (member = {}, fallback = 'Representative') =>
  getDisplayName(member, fallback);

export const getRepLabel = (repId, members = []) => {
  const member = members.find((item) => getMemberId(item) === repId);
  return member ? getMemberLabel(member) : repId;
};

export const loadAccessibleTeamMembers = async (token) => {
  const teamsResult = await getMyTeams(token);
  const teams = asList(teamsResult, ['teams', 'myTeams']);
  const memberGroups = await Promise.all(
    teams.map(async (team) => {
      const inlineMembers = Array.isArray(team.members) ? team.members : [];

      if (inlineMembers.length) {
        return inlineMembers;
      }

      const teamId = getTeamId(team);
      if (!teamId) {
        return [];
      }

      const membersResult = await getTeamMembers(token, teamId).catch(() => null);
      return asList(membersResult, ['members']);
    }),
  );

  const uniqueMembers = [];
  const seenIds = new Set();

  memberGroups.flat().forEach((member) => {
    const memberId = getMemberId(member);
    if (!memberId || seenIds.has(memberId)) return;

    seenIds.add(memberId);
    uniqueMembers.push(member);
  });

  return uniqueMembers;
};
