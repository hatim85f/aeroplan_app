export const getAccountId = (account = {}) =>
  account._id || account.id || account.accountId;

export const getAccountName = (account = {}) =>
  account.accountName || account.name || 'Unnamed Account';

export const getAccountContact = (account = {}) =>
  account.keyContact || account.contactPerson || account.contactName || 'No contact added';

export const getContactPersonEmail = (account = {}) =>
  account.contactPersonEmail || account.keyContactEmail || account.contactEmail || account.email || '';

export const getAccountAddress = (account = {}) =>
  account.location?.address || account.address || 'No address added';

export const getAccountArea = (account = {}) =>
  account.area || account.location?.area || '';

export const getAccountTerritory = (account = {}) =>
  account.territory || account.location?.territory || '';

export const getGoogleMapsLink = (account = {}) =>
  account.location?.googleMapsLink || account.googleMapsLink || '';

export const getAssignedRepIds = (account = {}) => {
  const reps = account.assignedMedicalRepIds || account.assignedReps || account.medicalReps || [];

  if (!Array.isArray(reps)) {
    return [];
  }

  return reps
    .map((rep) => {
      if (typeof rep === 'string') {
        return rep;
      }

      return rep._id || rep.id || rep.userId || rep.fullName || rep.name || '';
    })
    .filter(Boolean);
};

export const isAccountSelectedForVisit = (account = {}) =>
  Boolean(
    account.selectedForVisit ||
      account.isSelectedForVisit ||
      account.isSelected ||
      account.selectedByCurrentUser ||
      account.visitSelected,
  );

export const formatVisitDate = (value) => {
  if (!value) {
    return 'No planned visit';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export const formatVisitTime = (value) => {
  if (!value) {
    return '-';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }

  return date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
};
