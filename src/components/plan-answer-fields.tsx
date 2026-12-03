"use client";

import { useState, useTransition } from "react";
import { savePlanAnswersAction } from "@/app/actions/subscriptions";
import { Button } from "@/components/ui/button";
import type { PlanAnswerInput } from "@/lib/plan-questions";

export type PublicPlanQuestion = {
  id: string;
  prompt: string;
  required: boolean;
  options: { id: string; label: string }[];
};

export function answerKey(userId: string, questionId: string) {
  return `${userId}:${questionId}`;
}

export function PlanAnswerChoices({
  questions,
  people,
  value,
  onChange,
}: {
  questions: PublicPlanQuestion[];
  people: { id: string; name: string }[];
  value: Record<string, string>;
  onChange: (key: string, optionId: string) => void;
}) {
  if (questions.length === 0 || people.length === 0) return null;
  return (
    <div className="grid gap-4">
      {people.map((person) => (
        <div key={person.id} className="grid gap-3">
          {people.length > 1 ? (
            <p className="text-sm font-medium">{person.name}</p>
          ) : null}
          {questions.map((question) => (
            <fieldset key={question.id} className="grid gap-1">
              <legend className="text-sm font-medium">
                {question.prompt}
                {question.required ? " *" : ""}
              </legend>
              {questions.length > 0 && !question.required ? (
                <span className="text-xs text-muted-foreground">Optional</span>
              ) : null}
              {question.options.map((option) => {
                const key = answerKey(person.id, question.id);
                return (
                  <label key={option.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name={key}
                      value={option.id}
                      checked={value[key] === option.id}
                      onChange={() => onChange(key, option.id)}
                      className="size-4 accent-primary"
                    />
                    {option.label}
                  </label>
                );
              })}
            </fieldset>
          ))}
        </div>
      ))}
    </div>
  );
}

export function answersFromSelection(
  questions: PublicPlanQuestion[],
  people: { id: string }[],
  value: Record<string, string>,
): PlanAnswerInput[] {
  const answers: PlanAnswerInput[] = [];
  for (const person of people) {
    for (const question of questions) {
      const optionId = value[answerKey(person.id, question.id)];
      if (!optionId) continue;
      answers.push({ userId: person.id, questionId: question.id, optionId });
    }
  }
  return answers;
}

export function PlanAnswerSave({
  planId,
  questions,
  people,
  initial,
}: {
  planId: string;
  questions: PublicPlanQuestion[];
  people: { id: string; name: string }[];
  initial: PlanAnswerInput[];
}) {
  const [value, setValue] = useState<Record<string, string>>(() => {
    const next: Record<string, string> = {};
    for (const answer of initial) {
      next[answerKey(answer.userId, answer.questionId)] = answer.optionId;
    }
    return next;
  });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  if (questions.length === 0 || people.length === 0) return null;

  return (
    <div className="mb-4 grid gap-3">
      <PlanAnswerChoices
        questions={questions}
        people={people}
        value={value}
        onChange={(key, optionId) => {
          setSaved(false);
          setValue((current) => ({ ...current, [key]: optionId }));
        }}
      />
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={() => {
          setError(null);
          setSaved(false);
          start(async () => {
            const result = await savePlanAnswersAction(
              planId,
              answersFromSelection(questions, people, value),
            );
            if ("error" in result) {
              setError(result.error);
              return;
            }
            setSaved(true);
          });
        }}
      >
        {pending ? "Speichern…" : "Antwort speichern"}
      </Button>
      {saved ? (
        <p className="text-sm text-muted-foreground">Antwort gespeichert.</p>
      ) : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
