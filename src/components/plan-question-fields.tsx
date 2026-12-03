"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PlanQuestionInput } from "@/lib/plan-questions";

type DraftQuestion = {
  id: string;
  prompt: string;
  required: boolean;
  options: { id: string; label: string }[];
};

function emptyQuestion(): DraftQuestion {
  return {
    id: "",
    prompt: "",
    required: false,
    options: [
      { id: "", label: "" },
      { id: "", label: "" },
    ],
  };
}

function fromInput(questions: PlanQuestionInput[]): DraftQuestion[] {
  return questions.map((question) => ({
    id: question.id ?? "",
    prompt: question.prompt,
    required: question.required,
    options:
      question.options.length >= 2
        ? question.options.map((option) => ({
            id: option.id ?? "",
            label: option.label,
          }))
        : emptyQuestion().options,
  }));
}

export function PlanQuestionFields({
  initial,
}: {
  initial: PlanQuestionInput[];
}) {
  const [questions, setQuestions] = useState<DraftQuestion[]>(() =>
    fromInput(initial),
  );

  function update(index: number, next: DraftQuestion) {
    setQuestions((current) =>
      current.map((question, itemIndex) => (itemIndex === index ? next : question)),
    );
  }

  return (
    <div className="grid gap-4">
      {questions.map((question, index) => (
        <fieldset
          key={`${question.id}-${index}`}
          className="grid gap-3 rounded-xl border border-border p-4"
        >
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked
              onChange={() =>
                setQuestions((current) =>
                  current.filter((_, itemIndex) => itemIndex !== index),
                )
              }
              className="size-4 accent-primary"
            />
            Weitere Frage hinzufügen?
          </label>
          <input type="hidden" name="questionId" value={question.id} />
          <div className="grid gap-2">
            <Label htmlFor={`question-prompt-${index}`}>Frage</Label>
            <Input
              id={`question-prompt-${index}`}
              name="questionPrompt"
              value={question.prompt}
              onChange={(event) =>
                update(index, { ...question, prompt: event.target.value })
              }
            />
          </div>
          <label className="grid max-w-xs gap-1 text-sm">
            <span className="text-xs text-muted-foreground">Feld</span>
            <select
              name="questionRequired"
              value={question.required ? "required" : "optional"}
              onChange={(event) =>
                update(index, {
                  ...question,
                  required: event.target.value === "required",
                })
              }
              className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
            >
              <option value="optional">Optional</option>
              <option value="required">Pflicht</option>
            </select>
          </label>
          <div className="grid gap-2">
            <span className="text-sm font-medium">Antworten</span>
            {question.options.map((option, optionIndex) => (
              <div key={optionIndex} className="flex items-center gap-2">
                <input
                  type="hidden"
                  name={`questionOptionId-${index}`}
                  value={option.id}
                />
                <Input
                  name={`questionOption-${index}`}
                  value={option.label}
                  aria-label={`Antwort ${optionIndex + 1}`}
                  onChange={(event) => {
                    const options = question.options.map((item, itemIndex) =>
                      itemIndex === optionIndex
                        ? { ...item, label: event.target.value }
                        : item,
                    );
                    update(index, { ...question, options });
                  }}
                />
                {question.options.length > 2 ? (
                  <button
                    type="button"
                    className="text-xs underline"
                    onClick={() =>
                      update(index, {
                        ...question,
                        options: question.options.filter(
                          (_, itemIndex) => itemIndex !== optionIndex,
                        ),
                      })
                    }
                  >
                    Entfernen
                  </button>
                ) : null}
              </div>
            ))}
            <button
              type="button"
              className="justify-self-start text-sm underline"
              onClick={() =>
                update(index, {
                  ...question,
                  options: [...question.options, { id: "", label: "" }],
                })
              }
            >
              Antwort hinzufügen
            </button>
          </div>
        </fieldset>
      ))}
      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={false}
          onChange={(event) => {
            if (!event.target.checked) return;
            setQuestions((current) => [...current, emptyQuestion()]);
          }}
          className="size-4 accent-primary"
        />
        Weitere Frage hinzufügen?
      </label>
    </div>
  );
}
