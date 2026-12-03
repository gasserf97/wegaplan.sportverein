import assert from "node:assert/strict";
import test from "node:test";
import {
  aboFilterOptions,
  memberPassesMembershipFilters,
} from "./staff-membership-filters";

const member = { hasClubMembership: true, hasTennisMembership: false };
const guest = { hasClubMembership: false, hasTennisMembership: true };

test("Nicht-Mitglieder-Filter blendet Vereinsmitglieder aus", () => {
  assert.equal(
    memberPassesMembershipFilters(member, {
      filterClub: false,
      filterNonMembers: true,
      filterTennis: false,
    }),
    false,
  );
  assert.equal(
    memberPassesMembershipFilters(guest, {
      filterClub: false,
      filterNonMembers: true,
      filterTennis: false,
    }),
    true,
  );
});

test("Sportvereinsmitglied und Nicht Mitglieder schließen sich aus", () => {
  assert.equal(
    memberPassesMembershipFilters(member, {
      filterClub: true,
      filterNonMembers: false,
      filterTennis: false,
    }),
    true,
  );
  assert.equal(
    memberPassesMembershipFilters(guest, {
      filterClub: true,
      filterNonMembers: false,
      filterTennis: false,
    }),
    false,
  );
});

test("Abo-Filter zeigt nur Personen mit diesem aktuellen Abo", () => {
  const holder = {
    hasClubMembership: false,
    hasTennisMembership: false,
    activePlanIds: ["fiski"],
  };
  const other = {
    hasClubMembership: true,
    hasTennisMembership: false,
    activePlanIds: ["verein"],
  };
  const filters = {
    filterClub: false,
    filterNonMembers: false,
    filterTennis: false,
    planId: "fiski",
  };
  assert.equal(memberPassesMembershipFilters(holder, filters), true);
  assert.equal(memberPassesMembershipFilters(other, filters), false);
  assert.equal(
    memberPassesMembershipFilters(holder, { ...filters, planId: "" }),
    true,
  );
});

test("Abo-Liste ist sortiert und unterscheidet gleiche Namen", () => {
  assert.deepEqual(
    aboFilterOptions([
      { id: "2", title: "Fiski", sectionName: "Volleyball" },
      { id: "1", title: "  Fiski ", sectionName: "Tennis" },
      { id: "3", title: "Sportverein", sectionName: null },
    ]),
    [
      { id: "1", label: "Fiski (Tennis)" },
      { id: "2", label: "Fiski (Volleyball)" },
      { id: "3", label: "Sportverein" },
    ],
  );
});

test("Tennis-Filter gilt nur, wenn Tennisplätze existieren", () => {
  assert.equal(
    memberPassesMembershipFilters(guest, {
      filterClub: false,
      filterNonMembers: false,
      filterTennis: true,
      showTennisMembership: false,
    }),
    true,
  );
  assert.equal(
    memberPassesMembershipFilters(member, {
      filterClub: false,
      filterNonMembers: false,
      filterTennis: true,
      showTennisMembership: true,
    }),
    false,
  );
});
