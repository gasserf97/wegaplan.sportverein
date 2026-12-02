import assert from "node:assert/strict";
import test from "node:test";
import { memberPassesMembershipFilters } from "./staff-membership-filters";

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
