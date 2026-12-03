import { prisma } from "@/lib/prisma";

export type PlanQuestionOptionInput = {
  id?: string;
  label: string;
};

export type PlanQuestionInput = {
  id?: string;
  prompt: string;
  required: boolean;
  options: PlanQuestionOptionInput[];
};

export type PlanAnswerInput = {
  userId: string;
  questionId: string;
  optionId: string;
};

const MAX_QUESTIONS = 10;
const MAX_OPTIONS = 12;
const MAX_PROMPT = 200;
const MAX_OPTION = 80;

function clean(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export function planQuestionsFromForm(formData: FormData): PlanQuestionInput[] {
  const prompts = formData.getAll("questionPrompt").map((value) => String(value));
  const requiredFlags = formData.getAll("questionRequired").map((value) => String(value));
  const ids = formData.getAll("questionId").map((value) => String(value));
  return prompts.map((prompt, index) => {
    const labels = formData.getAll(`questionOption-${index}`).map((value) => String(value));
    const optionIds = formData
      .getAll(`questionOptionId-${index}`)
      .map((value) => String(value));
    return {
      id: ids[index] || undefined,
      prompt,
      required: requiredFlags[index] === "required",
      options: labels.map((label, optionIndex) => ({
        id: optionIds[optionIndex] || undefined,
        label,
      })),
    };
  });
}

export function parsePlanQuestions(
  formData: FormData,
): { ok: true; questions: PlanQuestionInput[] } | { ok: false; error: string } {
  const raw = planQuestionsFromForm(formData);
  if (raw.length > MAX_QUESTIONS) {
    return { ok: false, error: "Höchstens 10 Fragen." };
  }
  const questions: PlanQuestionInput[] = [];
  for (const question of raw) {
    const prompt = clean(question.prompt);
    const options = question.options
      .map((option) => ({ ...option, label: clean(option.label) }))
      .filter((option) => option.label.length > 0);
    if (!prompt && options.length === 0) continue;
    if (!prompt) return { ok: false, error: "Bitte die Frage angeben." };
    if (prompt.length > MAX_PROMPT) {
      return { ok: false, error: "Eine Frage darf höchstens 200 Zeichen haben." };
    }
    if (options.length < 2) {
      return { ok: false, error: "Bitte mindestens zwei Antworten angeben." };
    }
    if (options.length > MAX_OPTIONS) {
      return { ok: false, error: "Höchstens 12 Antworten pro Frage." };
    }
    if (options.some((option) => option.label.length > MAX_OPTION)) {
      return { ok: false, error: "Eine Antwort darf höchstens 80 Zeichen haben." };
    }
    const unique = new Set(options.map((option) => option.label.toLocaleLowerCase("de")));
    if (unique.size !== options.length) {
      return { ok: false, error: "Antworten dürfen sich nicht wiederholen." };
    }
    questions.push({
      id: question.id,
      prompt,
      required: question.required,
      options,
    });
  }
  return { ok: true, questions };
}

export function invalidPlanAnswers(input: {
  questions: Array<{
    id: string;
    required: boolean;
    options: Array<{ id: string }>;
  }>;
  userIds: string[];
  answers: PlanAnswerInput[];
}): string | null {
  const questions = new Map(input.questions.map((question) => [question.id, question]));
  for (const answer of input.answers) {
    const question = questions.get(answer.questionId);
    if (!question || !input.userIds.includes(answer.userId)) {
      return "Diese Antwort gehört nicht zu diesem Abo.";
    }
    if (!question.options.some((option) => option.id === answer.optionId)) {
      return "Bitte eine der Antworten auswählen.";
    }
  }
  for (const userId of input.userIds) {
    for (const question of input.questions) {
      if (!question.required) continue;
      const chosen = input.answers.find(
        (answer) => answer.userId === userId && answer.questionId === question.id,
      );
      if (!chosen) return "Bitte alle Pflichtfragen beantworten.";
    }
  }
  return null;
}

export async function replacePlanQuestions(
  planId: string,
  questions: PlanQuestionInput[],
) {
  const existing = await prisma.planQuestion.findMany({
    where: { planId },
    include: { options: true },
  });
  const keepIds = new Set(questions.map((question) => question.id).filter(Boolean));
  const removeIds = existing
    .filter((question) => !keepIds.has(question.id))
    .map((question) => question.id);
  if (removeIds.length > 0) {
    await prisma.planQuestion.deleteMany({ where: { id: { in: removeIds } } });
  }

  for (const [index, question] of questions.entries()) {
    const current = question.id
      ? existing.find((item) => item.id === question.id)
      : undefined;
    if (!current) {
      await prisma.planQuestion.create({
        data: {
          planId,
          prompt: question.prompt,
          required: question.required,
          sortOrder: index,
          options: {
            create: question.options.map((option, optionIndex) => ({
              label: option.label,
              sortOrder: optionIndex,
            })),
          },
        },
      });
      continue;
    }
    await prisma.planQuestion.update({
      where: { id: current.id },
      data: {
        prompt: question.prompt,
        required: question.required,
        sortOrder: index,
      },
    });
    const keepOptionIds = new Set(
      question.options.map((option) => option.id).filter(Boolean),
    );
    const dropOptionIds = current.options
      .filter((option) => !keepOptionIds.has(option.id))
      .map((option) => option.id);
    if (dropOptionIds.length > 0) {
      await prisma.planQuestionOption.deleteMany({
        where: { id: { in: dropOptionIds } },
      });
    }
    for (const [optionIndex, option] of question.options.entries()) {
      const known = option.id && current.options.some((item) => item.id === option.id);
      if (known && option.id) {
        await prisma.planQuestionOption.update({
          where: { id: option.id },
          data: { label: option.label, sortOrder: optionIndex },
        });
      } else {
        await prisma.planQuestionOption.create({
          data: {
            questionId: current.id,
            label: option.label,
            sortOrder: optionIndex,
          },
        });
      }
    }
  }
}

export async function upsertPlanAnswers(answers: PlanAnswerInput[]) {
  for (const answer of answers) {
    await prisma.planQuestionAnswer.upsert({
      where: {
        questionId_userId: {
          questionId: answer.questionId,
          userId: answer.userId,
        },
      },
      create: answer,
      update: { optionId: answer.optionId },
    });
  }
}
