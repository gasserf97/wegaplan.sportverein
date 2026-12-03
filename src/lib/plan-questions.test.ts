import assert from "node:assert/strict";
import test from "node:test";
import { invalidPlanAnswers, parsePlanQuestions } from "./plan-questions";

function form(entries: Array<[string, string]>) {
  const data = new FormData();
  for (const [name, value] of entries) data.append(name, value);
  return data;
}

test("leeres Formular hat keine Fragen", () => {
  const parsed = parsePlanQuestions(new FormData());
  assert.equal(parsed.ok, true);
  if (parsed.ok) assert.deepEqual(parsed.questions, []);
});

test("eine Frage braucht mindestens zwei Antworten", () => {
  const parsed = parsePlanQuestions(
    form([
      ["questionId", ""],
      ["questionPrompt", "Welche Farbe?"],
      ["questionRequired", "required"],
      ["questionOption-0", "Rot"],
    ]),
  );
  assert.deepEqual(parsed, {
    ok: false,
    error: "Bitte mindestens zwei Antworten angeben.",
  });
});

test("Pflicht und optional werden je Frage gelesen", () => {
  const parsed = parsePlanQuestions(
    form([
      ["questionId", "q1"],
      ["questionPrompt", "Erste Frage"],
      ["questionRequired", "optional"],
      ["questionOptionId-0", "a"],
      ["questionOption-0", "Ja"],
      ["questionOptionId-0", "b"],
      ["questionOption-0", "Nein"],
      ["questionId", ""],
      ["questionPrompt", "Zweite Frage"],
      ["questionRequired", "required"],
      ["questionOption-1", "Eins"],
      ["questionOption-1", "Zwei"],
    ]),
  );
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.questions[0]?.required, false);
  assert.equal(parsed.questions[1]?.required, true);
  assert.deepEqual(
    parsed.questions[1]?.options.map((option) => option.label),
    ["Eins", "Zwei"],
  );
});

test("Pflichtfragen müssen beantwortet sein", () => {
  const questions = [
    { id: "q1", required: true, options: [{ id: "a" }, { id: "b" }] },
    { id: "q2", required: false, options: [{ id: "c" }, { id: "d" }] },
  ];
  assert.equal(
    invalidPlanAnswers({
      questions,
      userIds: ["u1"],
      answers: [],
    }),
    "Bitte alle Pflichtfragen beantworten.",
  );
  assert.equal(
    invalidPlanAnswers({
      questions,
      userIds: ["u1"],
      answers: [{ userId: "u1", questionId: "q1", optionId: "a" }],
    }),
    null,
  );
});
