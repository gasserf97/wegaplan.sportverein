"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import type { EnrollmentDocumentKind } from "@/generated/prisma/client";
import { preparePlanSubscriptionsAction } from "@/app/actions/plan-subscription";
import { startSubscriptionCheckoutAction } from "@/app/actions/checkout";
import { rememberSubscriptionPendingCheckout } from "@/components/court-checkout-cleanup";
import {
  FamilyPurchase,
  type FamilyBundleConfig,
  type FamilyBuyer,
} from "@/components/family-purchase";
import {
  PlanAnswerChoices,
  answerKey,
  answersFromSelection,
  type PublicPlanQuestion,
} from "@/components/plan-answer-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/components/locale-provider";
import type { CheckoutPaymentChoice } from "@/lib/bank-transfer";
import type { PlanAnswerInput } from "@/lib/plan-questions";
import {
  DOCUMENT_KIND_LABELS,
  type DocumentRequirement,
} from "@/lib/course-documents";
import { formatEuro } from "@/lib/format";
import { quoteFamilySelection } from "@/lib/pricing";

type PreparedSubscription = {
  subscriptionId: string;
  userId: string;
  userName: string;
  priceCents: number;
  uploadedKinds: EnrollmentDocumentKind[];
};

const FILE_ACCEPT =
  ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp";

async function uploadSubscriptionDocument(
  subscriptionId: string,
  kind: EnrollmentDocumentKind,
  file: File,
): Promise<{ ok: true; kind: EnrollmentDocumentKind } | { error: string }> {
  const formData = new FormData();
  formData.set("file", file);
  formData.set("kind", kind);
  const response = await fetch(
    `/api/subscriptions/${subscriptionId}/documents`,
    {
      method: "POST",
      body: formData,
    },
  );
  const result = (await response.json()) as
    | { ok: true; fileName: string; kind: EnrollmentDocumentKind }
    | { error: string };
  if (!response.ok || "error" in result) {
    return {
      error: "error" in result ? result.error : "Upload fehlgeschlagen.",
    };
  }
  return { ok: true, kind: result.kind };
}

export function PlanRegistrationPanel({
  planId,
  people,
  requireMembership = true,
  requirements = [],
  autoRenewOffered = false,
  intervalLabel,
  submitLabel,
  familyBundle,
  stripeAvailable,
  bankTransferAvailable,
  creditBalanceCents = 0,
  questions = [],
  initialAnswers = [],
}: {
  planId: string;
  people: FamilyBuyer[];
  requireMembership?: boolean;
  requirements?: DocumentRequirement[];
  autoRenewOffered?: boolean;
  intervalLabel?: string;
  submitLabel: string;
  familyBundle?: FamilyBundleConfig;
  stripeAvailable: boolean;
  bankTransferAvailable: boolean;
  creditBalanceCents?: number;
  questions?: PublicPlanQuestion[];
  initialAnswers?: PlanAnswerInput[];
}) {
  if (requirements.length > 0) {
    return (
      <DocumentsPlanRegistration
        planId={planId}
        people={people}
        requireMembership={requireMembership}
        requirements={requirements}
        autoRenewOffered={autoRenewOffered}
        intervalLabel={intervalLabel}
        familyBundle={familyBundle}
        stripeAvailable={stripeAvailable}
        bankTransferAvailable={bankTransferAvailable}
        creditBalanceCents={creditBalanceCents}
        questions={questions}
        initialAnswers={initialAnswers}
      />
    );
  }

  return (
    <FamilyPurchase
      kind="plan"
      itemId={planId}
      people={people}
      requireMembership={requireMembership}
      autoRenewOffered={autoRenewOffered}
      intervalLabel={intervalLabel}
      familyBundle={familyBundle}
      stripeAvailable={stripeAvailable}
      bankTransferAvailable={bankTransferAvailable}
      creditBalanceCents={creditBalanceCents}
      questions={questions}
      initialAnswers={initialAnswers}
      submitLabel={submitLabel}
    />
  );
}

function DocumentsPlanRegistration({
  planId,
  people,
  requireMembership,
  requirements,
  autoRenewOffered,
  intervalLabel,
  familyBundle,
  stripeAvailable,
  bankTransferAvailable,
  creditBalanceCents,
  questions,
  initialAnswers,
}: {
  planId: string;
  people: FamilyBuyer[];
  requireMembership: boolean;
  requirements: DocumentRequirement[];
  autoRenewOffered: boolean;
  intervalLabel?: string;
  familyBundle?: FamilyBundleConfig;
  stripeAvailable: boolean;
  bankTransferAvailable: boolean;
  creditBalanceCents: number;
  questions: PublicPlanQuestion[];
  initialAnswers: PlanAnswerInput[];
}) {
  const { t } = useI18n();
  const mandatoryKinds = requirements
    .filter((item) => item.mandatory)
    .map((item) => item.kind);
  const optionalLabels = requirements
    .filter((item) => !item.mandatory)
    .map((item) => DOCUMENT_KIND_LABELS[item.kind]);
  const selectable = people.filter((person) => {
    if (person.alreadyHas) return false;
    if (person.ineligibleReason) return false;
    if (requireMembership && !person.hasMembership) return false;
    return true;
  });
  const defaultIds = selectable.map((person) => person.id);
  const [selected, setSelected] = useState<string[]>(defaultIds);
  const [step, setStep] = useState<"select" | "documents" | "pay">("select");
  const [subscriptions, setSubscriptions] = useState<PreparedSubscription[]>(
    [],
  );
  const [paymentMethod, setPaymentMethod] = useState<CheckoutPaymentChoice>(
    stripeAvailable ? "stripe" : "bank_transfer",
  );
  const [autoRenew, setAutoRenew] = useState(false);
  const creditAllowed = creditBalanceCents > 0;
  const [useCredit, setUseCredit] = useState(creditBalanceCents > 0);
  const [answerValue, setAnswerValue] = useState<Record<string, string>>(
    () => {
      const next: Record<string, string> = {};
      for (const answer of initialAnswers) {
        next[answerKey(answer.userId, answer.questionId)] = answer.optionId;
      }
      return next;
    },
  );
  const [savedAnswers, setSavedAnswers] = useState<PlanAnswerInput[]>(
    initialAnswers,
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [uploadPending, startUpload] = useTransition();
  const fileInputRefs = useRef<Map<string, HTMLInputElement | null>>(new Map());

  function inputKey(subscriptionId: string, kind: EnrollmentDocumentKind) {
    return `${subscriptionId}:${kind}`;
  }

  const allMandatoryReady =
    subscriptions.length > 0 &&
    (mandatoryKinds.length === 0 ||
      subscriptions.every((item) =>
        mandatoryKinds.every((kind) => item.uploadedKinds.includes(kind)),
      ));

  function toggle(id: string) {
    setSelected((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

  function markUploaded(subscriptionId: string, kind: EnrollmentDocumentKind) {
    setSubscriptions((current) =>
      current.map((row) =>
        row.subscriptionId === subscriptionId
          ? {
              ...row,
              uploadedKinds: [...new Set([...row.uploadedKinds, kind])],
            }
          : row,
      ),
    );
  }

  async function uploadOne(
    subscriptionId: string,
    kind: EnrollmentDocumentKind,
    file: File,
  ) {
    const result = await uploadSubscriptionDocument(subscriptionId, kind, file);
    if ("error" in result) {
      throw new Error(`${DOCUMENT_KIND_LABELS[kind]}: ${result.error}`);
    }
    markUploaded(subscriptionId, result.kind);
  }

  async function uploadSelectedForSubscription(
    subscription: PreparedSubscription,
  ) {
    const pendingUploads = requirements
      .filter(
        (requirement) =>
          !subscription.uploadedKinds.includes(requirement.kind),
      )
      .map((requirement) => {
        const input = fileInputRefs.current.get(
          inputKey(subscription.subscriptionId, requirement.kind),
        );
        const file = input?.files?.[0] ?? null;
        return file
          ? { kind: requirement.kind, file, input }
          : null;
      })
      .filter(
        (
          item,
        ): item is {
          kind: EnrollmentDocumentKind;
          file: File;
          input: HTMLInputElement | null;
        } => Boolean(item),
      );

    if (pendingUploads.length === 0) {
      setError(
        "Bitte zuerst Dateien auswählen, die hochgeladen werden sollen.",
      );
      return;
    }

    for (const item of pendingUploads) {
      await uploadOne(subscription.subscriptionId, item.kind, item.file);
      if (item.input) item.input.value = "";
    }
  }

  async function uploadAllSelected() {
    let uploadedAny = false;
    for (const subscription of subscriptions) {
      const pendingUploads = requirements
        .filter(
          (requirement) =>
            !subscription.uploadedKinds.includes(requirement.kind),
        )
        .map((requirement) => {
          const input = fileInputRefs.current.get(
            inputKey(subscription.subscriptionId, requirement.kind),
          );
          const file = input?.files?.[0] ?? null;
          return file
            ? { kind: requirement.kind, file, input }
            : null;
        })
        .filter(
          (
            item,
          ): item is {
            kind: EnrollmentDocumentKind;
            file: File;
            input: HTMLInputElement | null;
          } => Boolean(item),
        );

      for (const item of pendingUploads) {
        uploadedAny = true;
        await uploadOne(subscription.subscriptionId, item.kind, item.file);
        if (item.input) item.input.value = "";
      }
    }
    if (!uploadedAny) {
      setError(
        "Bitte zuerst Dateien auswählen, die hochgeladen werden sollen.",
      );
    }
  }

  const selectedPeople = useMemo(
    () => people.filter((person) => selected.includes(person.id)),
    [people, selected],
  );

  const familyQuote = useMemo(() => {
    if (!familyBundle || selected.length === 0) return null;
    const members = selectedPeople.map((person) => ({
      id: person.id,
      age: person.age,
    }));
    return quoteFamilySelection(members, familyBundle.plan);
  }, [familyBundle, selected, selectedPeople]);

  const totalLabel = useMemo(() => {
    if (familyBundle) return familyQuote?.totalCents ?? 0;
    return selectedPeople.reduce((sum, person) => sum + person.priceCents, 0);
  }, [familyBundle, familyQuote, selectedPeople]);

  const subscriptionTotal = useMemo(() => {
    if (familyBundle) {
      const members = subscriptions.map((item) => {
        const person = people.find((row) => row.id === item.userId);
        return { id: item.userId, age: person?.age ?? 0 };
      });
      return quoteFamilySelection(members, familyBundle.plan).totalCents;
    }
    return subscriptions.reduce((sum, item) => sum + item.priceCents, 0);
  }, [familyBundle, people, subscriptions]);

  const creditApplied =
    creditAllowed && useCredit
      ? Math.min(creditBalanceCents, subscriptionTotal)
      : 0;
  const amountDue = Math.max(0, subscriptionTotal - creditApplied);

  async function payNow() {
    const renew =
      paymentMethod !== "bank_transfer" && autoRenew && autoRenewOffered;
    const result = await startSubscriptionCheckoutAction(
      planId,
      renew,
      subscriptions.map((item) => item.userId),
      paymentMethod,
      useCredit && creditAllowed,
      savedAnswers,
    );
    if (result && "error" in result && result.error) {
      setError(result.error);
      return;
    }
    if (result && "url" in result) {
      if (paymentMethod !== "bank_transfer") {
        rememberSubscriptionPendingCheckout(planId);
      }
      window.location.assign(result.url);
    }
  }

  if (step === "pay" && allMandatoryReady) {
    return (
      <div className="grid gap-4">
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900 ring-1 ring-emerald-200">
          {mandatoryKinds.length > 0
            ? "Pflicht-Dokumente vollständig. Bitte schließen Sie die Zahlung ab."
            : "Bitte schließen Sie die Zahlung ab."}
        </p>
        {subscriptionTotal > 0 ? (
          <p className="text-sm">
            {creditApplied > 0 ? (
              <>
                Summe {formatEuro(subscriptionTotal)} · Guthaben −
                {formatEuro(creditApplied)} ·{" "}
                <span className="font-heading text-xl">
                  zu zahlen {formatEuro(amountDue)}
                </span>
              </>
            ) : (
              <>
                Summe:{" "}
                <span className="font-heading text-xl">
                  {formatEuro(subscriptionTotal)}
                </span>
              </>
            )}
          </p>
        ) : null}
        {amountDue > 0 && (stripeAvailable || bankTransferAvailable) ? (
          <fieldset className="grid gap-2">
            <legend className="text-sm font-medium">
              {t("common.paymentMethod")}
            </legend>
            {stripeAvailable ? (
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="radio"
                  checked={paymentMethod === "stripe"}
                  onChange={() => setPaymentMethod("stripe")}
                  className="mt-1 size-4 accent-primary"
                />
                <span>{t("common.stripe")}</span>
              </label>
            ) : null}
            {bankTransferAvailable ? (
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="radio"
                  checked={paymentMethod === "bank_transfer"}
                  onChange={() => setPaymentMethod("bank_transfer")}
                  className="mt-1 size-4 accent-primary"
                />
                <span>{t("common.bankTransfer")}</span>
              </label>
            ) : null}
          </fieldset>
        ) : null}
        {autoRenewOffered && paymentMethod === "bank_transfer" ? (
          <p className="text-xs text-muted-foreground">
            Automatische Verlängerung ist bei Überweisung nicht verfügbar.
          </p>
        ) : null}
        {autoRenewOffered && paymentMethod !== "bank_transfer" ? (
          <label className="flex items-start gap-2 text-sm leading-6">
            <input
              type="checkbox"
              checked={autoRenew}
              onChange={(event) => setAutoRenew(event.target.checked)}
              className="mt-1 size-4 accent-primary"
            />
            <span>
              Automatisch {intervalLabel} verlängern. Ich stimme der
              Verlängerung bei dieser ersten Anmeldung zu.
            </span>
          </label>
        ) : !autoRenewOffered ? (
          <p className="text-sm text-muted-foreground">
            Diese Mitgliedschaft gilt für eine Periode ({intervalLabel}) ohne
            automatische Verlängerung.
          </p>
        ) : null}
        {creditAllowed ? (
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1 size-4 accent-primary"
              checked={useCredit}
              onChange={(event) => setUseCredit(event.target.checked)}
            />
            <span>
              Guthaben dieser Sektion verwenden (
              {formatEuro(creditBalanceCents)} verfügbar)
            </span>
          </label>
        ) : null}
        <Button
          type="button"
          size="lg"
          disabled={pending}
          onClick={() => {
            setError(null);
            start(async () => {
              await payNow();
            });
          }}
        >
          {pending
            ? t("common.redirecting")
            : subscriptionTotal === 0
              ? t("common.completeRegistration")
              : t("common.payNow")}
        </Button>
        <button
          type="button"
          className="justify-self-start text-xs underline"
          onClick={() => setStep("documents")}
        >
          Dokumente bearbeiten
        </button>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>
    );
  }

  if (step === "documents") {
    return (
      <div className="grid gap-4">
        <p className="text-sm text-muted-foreground">
          Bitte laden Sie die erforderlichen Dateien hoch (PDF, JPG oder PNG,
          max. 10 MB).
          {optionalLabels.length > 0
            ? ` Optional und später nachreichbar: ${optionalLabels.join(", ")}.`
            : null}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={uploadPending}
            onClick={() => {
              setError(null);
              startUpload(async () => {
                try {
                  await uploadAllSelected();
                } catch (uploadError) {
                  setError(
                    uploadError instanceof Error
                      ? uploadError.message
                      : t("errors.courses.uploadFailed"),
                  );
                }
              });
            }}
          >
            {uploadPending ? t("courses.uploading") : "Alle hochladen"}
          </Button>
        </div>
        <ul className="grid gap-4">
          {subscriptions.map((item) => {
            const missingForPerson = requirements.filter(
              (requirement) =>
                !item.uploadedKinds.includes(requirement.kind),
            );
            return (
              <li
                key={item.subscriptionId}
                className="rounded-lg border border-border px-3 py-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium">{item.userName}</p>
                  {missingForPerson.length > 0 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={uploadPending}
                      onClick={() => {
                        setError(null);
                        startUpload(async () => {
                          try {
                            await uploadSelectedForSubscription(item);
                          } catch (uploadError) {
                            setError(
                              uploadError instanceof Error
                                ? uploadError.message
                                : t("errors.courses.uploadFailed"),
                            );
                          }
                        });
                      }}
                    >
                      {uploadPending
                        ? t("courses.uploading")
                        : "Alle hochladen"}
                    </Button>
                  ) : (
                    <span className="text-xs font-medium text-emerald-700">
                      Alle Dateien hochgeladen
                    </span>
                  )}
                </div>
                <ul className="mt-3 grid gap-3">
                  {requirements.map((requirement) => {
                    const uploaded = item.uploadedKinds.includes(
                      requirement.kind,
                    );
                    return (
                      <li key={requirement.kind} className="grid gap-2">
                        <p className="text-xs font-medium text-muted-foreground">
                          {DOCUMENT_KIND_LABELS[requirement.kind]}
                          {requirement.mandatory ? " · Pflicht" : " · optional"}
                          {uploaded ? " · hochgeladen" : " · fehlt"}
                        </p>
                        {uploaded ? null : (
                          <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-center">
                            <Input
                              type="file"
                              accept={FILE_ACCEPT}
                              ref={(node) => {
                                fileInputRefs.current.set(
                                  inputKey(
                                    item.subscriptionId,
                                    requirement.kind,
                                  ),
                                  node,
                                );
                              }}
                            />
                            <Button
                              type="button"
                              size="sm"
                              disabled={uploadPending}
                              onClick={() => {
                                const input = fileInputRefs.current.get(
                                  inputKey(
                                    item.subscriptionId,
                                    requirement.kind,
                                  ),
                                );
                                const file = input?.files?.[0];
                                if (!file) {
                                  setError(
                                    `Bitte eine Datei für ${DOCUMENT_KIND_LABELS[requirement.kind]} auswählen.`,
                                  );
                                  return;
                                }
                                setError(null);
                                startUpload(async () => {
                                  try {
                                    await uploadOne(
                                      item.subscriptionId,
                                      requirement.kind,
                                      file,
                                    );
                                    if (input) input.value = "";
                                  } catch (uploadError) {
                                    setError(
                                      uploadError instanceof Error
                                        ? uploadError.message
                                        : t("errors.courses.uploadFailed"),
                                    );
                                  }
                                });
                              }}
                            >
                              {uploadPending
                                ? t("courses.uploading")
                                : "Hochladen"}
                            </Button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={!allMandatoryReady || pending}
            onClick={() => {
              setError(null);
              if (subscriptionTotal === 0) {
                start(async () => {
                  await payNow();
                });
                return;
              }
              setStep("pay");
            }}
          >
            {subscriptionTotal === 0
              ? t("common.completeRegistration")
              : t("common.continuePayment")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setStep("select")}
          >
            {t("common.back")}
          </Button>
        </div>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        {mandatoryKinds.length > 0
          ? `Pflicht vor der Zahlung: ${mandatoryKinds
              .map((kind) => DOCUMENT_KIND_LABELS[kind])
              .join(", ")}.`
          : "Für diese Mitgliedschaft sind keine Pflicht-Dokumente hinterlegt."}
        {optionalLabels.length > 0
          ? ` Optional: ${optionalLabels.join(", ")}.`
          : null}
      </p>
      <ul className="grid gap-2">
        {people.map((person) => {
          const blocked =
            person.alreadyHas ||
            Boolean(person.ineligibleReason) ||
            (requireMembership && !person.hasMembership);
          return (
            <li key={person.id}>
              <label
                className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${
                  blocked
                    ? "border-border bg-muted/40 text-muted-foreground"
                    : "border-border"
                }`}
              >
                <input
                  type="checkbox"
                  className="mt-1 size-4 accent-primary"
                  checked={selected.includes(person.id)}
                  disabled={blocked}
                  onChange={() => toggle(person.id)}
                />
                <span className="font-medium">
                  {person.name}
                  {person.isSelf ? ` ${t("common.you")}` : ""}
                  {" · "}
                  {person.priceCents === 0
                    ? t("common.free")
                    : formatEuro(person.priceCents)}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-muted-foreground">
        Zwischensumme: {formatEuro(totalLabel)}
      </p>
      {questions.length > 0 ? (
        <PlanAnswerChoices
          questions={questions}
          people={selectedPeople}
          value={answerValue}
          onChange={(key, optionId) =>
            setAnswerValue((current) => ({ ...current, [key]: optionId }))
          }
        />
      ) : null}
      <Button
        type="button"
        size="lg"
        disabled={pending || selected.length === 0}
        onClick={() => {
          setError(null);
          start(async () => {
            const answers = answersFromSelection(
              questions,
              selectedPeople,
              answerValue,
            );
            const result = await preparePlanSubscriptionsAction(
              planId,
              selected,
              answers,
            );
            if (result && "error" in result && result.error) {
              setError(result.error);
              return;
            }
            if (result && "subscriptions" in result) {
              setSavedAnswers(answers);
              setSubscriptions(result.subscriptions);
              setStep("documents");
            }
          });
        }}
      >
        {pending ? t("courses.preparing") : "Weiter zu den Dokumenten"}
      </Button>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
