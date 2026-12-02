import {
  membershipPeriodYear,
  resolveMembershipCardTitle,
} from "@/lib/confirmation-title";
import type { MembershipCardData } from "@/lib/membership-card-data";

export const CLUB_SAMPLE_MAIL_TO = "fabian@wegaplan.com";
export const CLUB_SAMPLE_MEMBER_NAME = "Fabian Wegaplan";
export const CLUB_SAMPLE_PLAN_TITLE = "Vereinsmitgliedschaft";
export const CLUB_SAMPLE_COURSE_TITLE = "Beispielkurs";
export const CLUB_SAMPLE_AMOUNT_CENTS = 5_000;
export const CLUB_SAMPLE_MAIL_NOTICE =
  "Dies ist eine Beispiel-Mail aus der Vereineverwaltung.";

export function clubSamplePeriod(year: number) {
  return {
    periodStart: new Date(Date.UTC(year, 0, 1, 12, 0, 0)),
    periodEnd: new Date(Date.UTC(year, 11, 31, 12, 0, 0)),
  };
}

export function clubSampleMembershipCardData(input: {
  clubName: string;
  year: number;
}): MembershipCardData {
  const { periodStart, periodEnd } = clubSamplePeriod(input.year);
  return {
    name: CLUB_SAMPLE_MEMBER_NAME,
    memberNo: "TEST01",
    birthDate: new Date(Date.UTC(1990, 0, 15)),
    clubName: input.clubName.trim() || "Sportverein",
    cardTitle: resolveMembershipCardTitle(
      null,
      "Mitgliedskarte",
      membershipPeriodYear(periodStart, periodEnd),
    ),
    planTitle: CLUB_SAMPLE_PLAN_TITLE,
    periodStart,
    periodEnd,
    interval: "YEARLY_CALENDAR",
  };
}

export function clubSampleConfirmationLetterInput(paidAt = new Date()) {
  return {
    memberName: CLUB_SAMPLE_MEMBER_NAME,
    memberTaxId: "",
    street: "Beispielweg 1",
    postalCode: "39100",
    city: "Bozen",
    courseTitle: CLUB_SAMPLE_COURSE_TITLE,
    amountCents: CLUB_SAMPLE_AMOUNT_CENTS,
    paidAt,
  };
}

export function clubSampleMembershipCardSubject(clubName: string) {
  const suffix = clubName.trim() ? ` – ${clubName.trim()}` : "";
  return `Beispiel: Vereinsmitgliedschaft für ${CLUB_SAMPLE_MEMBER_NAME}${suffix}`;
}

export function clubSampleConfirmationSubject() {
  return `Beispiel: Einzahlungsbestätigung für ${CLUB_SAMPLE_MEMBER_NAME}: ${CLUB_SAMPLE_COURSE_TITLE}`;
}
