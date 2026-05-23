import { getProfileInitials } from "../../constants/profile";

export const asList = (result, keys = []) => {
  if (Array.isArray(result)) {
    return result;
  }

  if (Array.isArray(result?.data)) {
    return result.data;
  }

  for (const key of keys) {
    if (Array.isArray(result?.[key])) {
      return result[key];
    }

    if (Array.isArray(result?.data?.[key])) {
      return result.data[key];
    }
  }

  return [];
};

export const getTeamFromResult = (result) =>
  result?.data?.team ||
  result?.data?.teamDetails ||
  result?.data?.teamInfo ||
  result?.team ||
  result?.teamDetails ||
  result?.teamInfo ||
  result?.data ||
  result ||
  {};

export const getId = (item) => item?._id || item?.id || item?.lineId || item?.teamId || item;

export const getTeamId = (team) => team?._id || team?.id || team?.teamId;

export const getLineId = (line) => line?.lineId || line?.id || line?._id || line;

export const getLineIds = (source) => {
  if (Array.isArray(source?.lineIds)) {
    return source.lineIds.filter(Boolean);
  }

  if (Array.isArray(source?.lines)) {
    return source.lines.map(getLineId).filter(Boolean);
  }

  const singleLineId = getLineId(source?.line || source?.lineId);
  return singleLineId ? [singleLineId] : [];
};

export const getLineNames = (source) => {
  if (Array.isArray(source?.lineNames)) {
    return source.lineNames.filter(Boolean);
  }

  if (Array.isArray(source?.lines)) {
    return source.lines.map(getLineName).filter(Boolean);
  }

  const singleLineName = source?.lineName || getLineName(source?.line);
  return singleLineName && singleLineName !== 'No line' ? [singleLineName] : [];
};

export const getTeamLines = (team) => {
  const lineIds = getLineIds(team);
  const lineNames = getLineNames(team);

  return lineIds.map((lineId, index) => ({
    lineId,
    lineName: lineNames[index] || lineId,
  }));
};

export const getTeamLineId = (team) =>
  getLineIds(team)[0] ||
  team?.lineInfo?.lineId ||
  team?.lineDetails?.lineId ||
  null;

export const getLineName = (line) => {
  if (!line) {
    return 'No line';
  }

  return line.lineName || line.name || line.title || line;
};

export const getTeamLineName = (team) => {
  const names = getLineNames(team);

  return names.length ? names.join(', ') : 'No line';
};

export const getInitials = (value) => getProfileInitials(value, "T");

export const getMemberCount = (team) => {
  if (Array.isArray(team?.members)) {
    return team.members.length;
  }

  const count = team?.numberOfMembers ?? team?.memberCount ?? team?.membersCount;
  const numericCount = Number(count);

  return Number.isFinite(numericCount) ? numericCount : 0;
};

export const getTeamName = (team) =>
  team?.teamName || team?.name || team?.team?.teamName || team?.team?.name || 'Unnamed Team';

export const getLineLogo = (line) => line?.lineLogo || line?.logo || line?.logoUrl || null;

export const getTeamLogo = (team) =>
  team?.teamLogo || team?.logo || team?.logoUrl || team?.team?.teamLogo || team?.team?.logo || null;

export const formatDate = (value) => {
  if (!value) {
    return 'No date';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};
