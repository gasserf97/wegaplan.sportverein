import assert from "node:assert/strict";
import test from "node:test";
import { parseOptionalCourseSchedule } from "@/lib/course-schedule";

test("Kurszeit darf leer bleiben", () => {
  assert.deepEqual(
    parseOptionalCourseSchedule({ weekdays: [], start: "", end: "" }),
    { ok: true, weekdays: [], startMinute: null, endMinute: null },
  );
});

test("Zeit ohne Wochentag bleibt optional", () => {
  assert.deepEqual(
    parseOptionalCourseSchedule({
      weekdays: [],
      start: "00:00",
      end: "00:00",
    }),
    { ok: true, weekdays: [], startMinute: null, endMinute: null },
  );
  assert.deepEqual(
    parseOptionalCourseSchedule({
      weekdays: [],
      start: "19:30",
      end: "21:00",
    }),
    { ok: true, weekdays: [], startMinute: null, endMinute: null },
  );
});

test("Mit Wochentag braucht die Kurszeit Beginn und Ende", () => {
  assert.equal(
    parseOptionalCourseSchedule({ weekdays: [3], start: "", end: "" }).ok,
    false,
  );
  assert.deepEqual(
    parseOptionalCourseSchedule({
      weekdays: [3],
      start: "19:30",
      end: "21:00",
    }),
    { ok: true, weekdays: [3], startMinute: 19 * 60 + 30, endMinute: 21 * 60 },
  );
});
