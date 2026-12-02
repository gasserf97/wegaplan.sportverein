import assert from "node:assert/strict";
import test from "node:test";
import {
  CLUB_SAMPLE_AMOUNT_CENTS,
  CLUB_SAMPLE_COURSE_TITLE,
  CLUB_SAMPLE_MAIL_TO,
  CLUB_SAMPLE_MEMBER_NAME,
  CLUB_SAMPLE_PLAN_TITLE,
  clubSampleConfirmationLetterInput,
  clubSampleConfirmationSubject,
  clubSampleMembershipCardData,
  clubSampleMembershipCardSubject,
  clubSamplePeriod,
} from "./club-sample-mails-shared";

test("Beispiel-Mails gehen an fabian@wegaplan.com", () => {
  assert.equal(CLUB_SAMPLE_MAIL_TO, "fabian@wegaplan.com");
});

test("Beispiel-Mitgliedskarte trägt Vereinsname und Kalenderjahr", () => {
  const card = clubSampleMembershipCardData({
    clubName: "SC Beispiel",
    year: 2026,
  });
  const period = clubSamplePeriod(2026);
  assert.equal(card.name, CLUB_SAMPLE_MEMBER_NAME);
  assert.equal(card.clubName, "SC Beispiel");
  assert.equal(card.planTitle, CLUB_SAMPLE_PLAN_TITLE);
  assert.equal(card.memberNo, "TEST01");
  assert.equal(card.interval, "YEARLY_CALENDAR");
  assert.equal(card.periodStart?.toISOString(), period.periodStart.toISOString());
  assert.equal(card.periodEnd?.toISOString(), period.periodEnd.toISOString());
  assert.match(card.cardTitle, /2026/);
  assert.match(
    clubSampleMembershipCardSubject("SC Beispiel"),
    /Beispiel:.*SC Beispiel/,
  );
});

test("Beispiel-Einzahlungsbestätigung ist als Kursbeleg erkennbar", () => {
  const paidAt = new Date("2026-06-15T10:00:00.000Z");
  const letter = clubSampleConfirmationLetterInput(paidAt);
  assert.equal(letter.memberName, CLUB_SAMPLE_MEMBER_NAME);
  assert.equal(letter.courseTitle, CLUB_SAMPLE_COURSE_TITLE);
  assert.equal(letter.amountCents, CLUB_SAMPLE_AMOUNT_CENTS);
  assert.equal(letter.paidAt.toISOString(), paidAt.toISOString());
  assert.match(
    clubSampleConfirmationSubject(),
    /^Beispiel: Einzahlungsbestätigung/,
  );
  assert.match(
    clubSampleConfirmationSubject(),
    new RegExp(CLUB_SAMPLE_COURSE_TITLE),
  );
});
