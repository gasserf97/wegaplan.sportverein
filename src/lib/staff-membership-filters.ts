export function memberPassesMembershipFilters(
  member: { hasClubMembership: boolean; hasTennisMembership: boolean },
  filters: {
    filterClub: boolean;
    filterNonMembers: boolean;
    filterTennis: boolean;
    showTennisMembership?: boolean;
  },
) {
  if (filters.filterClub && !member.hasClubMembership) return false;
  if (filters.filterNonMembers && member.hasClubMembership) return false;
  if (
    filters.showTennisMembership &&
    filters.filterTennis &&
    !member.hasTennisMembership
  ) {
    return false;
  }
  return true;
}
