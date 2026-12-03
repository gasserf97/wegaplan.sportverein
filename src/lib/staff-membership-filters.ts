export type AboFilterPlan = {
  id: string;
  title: string;
  sectionName: string | null;
};

export type AboFilterOption = {
  id: string;
  label: string;
};

export function aboFilterOptions(plans: AboFilterPlan[]): AboFilterOption[] {
  const titleCounts = new Map<string, number>();
  for (const plan of plans) {
    const title = plan.title.trim() || "Abo";
    titleCounts.set(title, (titleCounts.get(title) ?? 0) + 1);
  }

  return plans
    .map((plan) => {
      const title = plan.title.trim() || "Abo";
      const sectionName = plan.sectionName?.trim() ?? "";
      const label =
        (titleCounts.get(title) ?? 0) > 1 && sectionName
          ? `${title} (${sectionName})`
          : title;
      return { id: plan.id, label };
    })
    .sort((a, b) => a.label.localeCompare(b.label, "de", { sensitivity: "base" }));
}

export function memberPassesMembershipFilters(
  member: {
    hasClubMembership: boolean;
    hasTennisMembership: boolean;
    activePlanIds?: string[];
  },
  filters: {
    filterClub: boolean;
    filterNonMembers: boolean;
    filterTennis: boolean;
    showTennisMembership?: boolean;
    planId?: string;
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
  if (filters.planId && !(member.activePlanIds ?? []).includes(filters.planId)) {
    return false;
  }
  return true;
}
