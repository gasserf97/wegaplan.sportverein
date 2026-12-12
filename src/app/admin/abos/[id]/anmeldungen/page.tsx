import type { Metadata } from "next";
import type { EnrollmentDocumentKind, PaymentMethod } from "@/generated/prisma/client";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  AdminDocumentPreview,
  DocumentsFilterLinks,
} from "@/components/admin-document-preview";
import { RemoveSubscriptionUserButton } from "@/components/remove-subscription-user-button";
import { ResendMembershipCardButton } from "@/components/resend-membership-card-button";
import { SubscriptionCheckoff } from "@/components/subscription-checkoff";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  tableCellActions,
  tableCellTruncate,
  tableHeadActions,
} from "@/components/ui/table";
import { requireCourseManager } from "@/lib/auth";
import { expireStalePendingSubscriptions } from "@/lib/expire-pending";
import {
  stopEndedStripeRecurring,
  syncActiveStripeRecurringPeriods,
} from "@/lib/stripe-subscription-cancel";
import { formatDate, formatDateTime, formatEuro, formatShortDate } from "@/lib/format";
import { getServerI18n } from "@/lib/i18n";
import type { Locale, TFunction } from "@/lib/i18n/types";
import { canManagePlan } from "@/lib/permissions";
import {
  DOCUMENT_KIND_LABELS,
  planDocumentRequirements,
  subscriptionHasAllRequiredDocuments,
  type DocumentRequirement,
} from "@/lib/plan-documents";
import { prisma } from "@/lib/prisma";
import { registrationContactPhone } from "@/lib/registration-contact";
import { registrationPaymentLabel } from "@/lib/registration-payment";
import { isSubscriptionCheckedOff } from "@/lib/subscription-checkoff";
import {
  currentAdminSubscriptionFilter,
  isSubscriptionPeriodValid,
} from "@/lib/subscriptions";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type DocumentsFilter = "alle" | "vollstaendig" | "fehlt";

function parseDocumentsFilter(value: string | undefined): DocumentsFilter {
  if (value === "vollstaendig" || value === "fehlt") return value;
  return "alle";
}

type EnrollmentRow = {
  id: string;
  status: string;
  autoRenew: boolean;
  periodEnd: Date | null;
  paidAt: Date | null;
  createdAt: Date;
  paymentMethod: PaymentMethod | null;
  creditAppliedCents: number;
  paidCents: number | null;
  bankTransferApprovedAt: Date | null;
  stripeSessionId: string | null;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string;
    birthDate: Date;
  };
  answersByQuestionId: Map<string, string>;
  purchasedBy: { name: string; phone: string } | null;
  payments: Array<{ amountCents: number; source: string }>;
  checkedOffAt: Date | null;
  checkedOffPeriodEnd: Date | null;
  checkedOffBy: { name: string } | null;
  documents: Array<{
    id: string;
    kind: EnrollmentDocumentKind;
    mimeType: string;
    originalName: string;
  }>;
  allDocumentsComplete: boolean;
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { t } = await getServerI18n();
  const { id } = await params;
  const plan = await prisma.subscriptionPlan.findUnique({
    where: { id },
    select: { title: true },
  });
  return {
    title: plan
      ? `${t("admin.attestations")} · ${plan.title}`
      : t("admin.attestations"),
  };
}

export default async function PlanEnrollmentsAdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dokumente?: string }>;
}) {
  const { locale, t } = await getServerI18n();
  const manager = await requireCourseManager();
  if (!manager) redirect("/anmelden?next=/admin/abos");

  await expireStalePendingSubscriptions();
  await stopEndedStripeRecurring();
  await syncActiveStripeRecurringPeriods();

  const { id } = await params;
  const { dokumente: dokumenteParam } = await searchParams;
  const planRow = await prisma.subscriptionPlan.findUnique({
    where: { id },
    include: {
      questions: {
        orderBy: { sortOrder: "asc" },
        select: { id: true, prompt: true, required: true },
      },
    },
  });
  if (!planRow) notFound();
  const plan = planRow;
  if (!(await canManagePlan(manager.id, plan))) redirect("/admin/abos");

  const questions = plan.questions;
  const documentRequirements = planDocumentRequirements(plan);
  const showDocuments = documentRequirements.length > 0;
  const documentsFilter = showDocuments
    ? parseDocumentsFilter(dokumenteParam)
    : "alle";

  const now = new Date();
  const include = {
    user: {
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        birthDate: true,
      },
    },
    purchasedBy: { select: { name: true, phone: true } },
    checkedOffBy: { select: { name: true } },
    documents: {
      select: {
        id: true,
        kind: true,
        mimeType: true,
        originalName: true,
      },
    },
    payments: {
      orderBy: { paidAt: "desc" as const },
      take: 1,
      select: { amountCents: true, source: true },
    },
  } as const;
  const orderBy = [
    { paidAt: { sort: "desc" as const, nulls: "last" as const } },
    { createdAt: "desc" as const },
  ];

  const [currentRows, expiredRows] = await Promise.all([
    prisma.subscription.findMany({
      where: {
        planId: plan.id,
        ...currentAdminSubscriptionFilter(now),
      },
      orderBy,
      include,
    }),
    prisma.subscription.findMany({
      where: {
        planId: plan.id,
        status: "ACTIVE",
        periodEnd: { lt: now },
      },
      orderBy,
      include,
    }),
  ]);
  const answerRows = await prisma.planQuestionAnswer.findMany({
    where: { question: { planId: plan.id } },
    select: {
      userId: true,
      questionId: true,
      option: { select: { label: true } },
    },
  });
  const answersByUser = new Map<string, Map<string, string>>();
  for (const answer of answerRows) {
    const byQuestion = answersByUser.get(answer.userId) ?? new Map();
    byQuestion.set(answer.questionId, answer.option.label);
    answersByUser.set(answer.userId, byQuestion);
  }
  function decorateRows(
    rows: Array<
      (typeof currentRows)[number] & {
        user: { id: string };
        documents: EnrollmentRow["documents"];
      }
    >,
  ): EnrollmentRow[] {
    return rows.map((row) => ({
      ...row,
      answersByQuestionId: answersByUser.get(row.user.id) ?? new Map(),
      allDocumentsComplete: subscriptionHasAllRequiredDocuments(
        plan,
        row.documents,
      ),
    }));
  }
  const current = decorateRows(currentRows);
  const expired = decorateRows(expiredRows);

  const completeCount = current.filter((item) => item.allDocumentsComplete).length;
  const incompleteCount = current.length - completeCount;
  const visibleCurrent =
    !showDocuments || documentsFilter === "alle"
      ? current
      : documentsFilter === "vollstaendig"
        ? current.filter((item) => item.allDocumentsComplete)
        : current.filter((item) => !item.allDocumentsComplete);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <Link href="/admin/abos" className="text-sm underline">
        ← {t("admin.subscriptionsTitle")}
      </Link>
      {" · "}
      <Link href={`/admin/abos/${plan.id}`} className="text-sm underline">
        {t("admin.edit")}
      </Link>
      <h1 className="mt-4 text-4xl">{t("admin.attestations")}</h1>
      <p className="mt-2 text-muted-foreground">{plan.title}</p>

      {showDocuments ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Dokumente erforderlich – {completeCount} von {current.length}{" "}
          Anmeldungen vollständig.
        </p>
      ) : null}

      {showDocuments ? (
        <DocumentsFilterLinks
          planId={plan.id}
          active={documentsFilter}
          completeCount={completeCount}
          incompleteCount={incompleteCount}
          totalCount={current.length}
        />
      ) : null}

      {plan.kind === "ADDON" && visibleCurrent.length > 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">
          {t("admin.checkedOffCount", {
            done: visibleCurrent.filter(isSubscriptionCheckedOff).length,
            total: visibleCurrent.length,
          })}
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-2">
        {current.length > 0 ? (
          <a
            href={`/api/admin/abos/${plan.id}/export`}
            className="inline-flex h-9 items-center justify-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground"
          >
            {showDocuments
              ? "Exportieren (Excel + Dateien)"
              : "Excel exportieren"}
          </a>
        ) : null}
        {current.length > 0 && showDocuments ? (
          <a
            href={`/api/admin/abos/${plan.id}/dokumente.zip`}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted"
          >
            Nur Dokumente (ZIP)
          </a>
        ) : null}
      </div>

      {current.length === 0 ? (
        <p className="mt-8 rounded-2xl bg-card p-8 text-muted-foreground ring-1 ring-foreground/10">
          {t("admin.planEnrollmentsEmpty")}
        </p>
      ) : visibleCurrent.length === 0 ? (
        <p className="mt-8 rounded-2xl bg-card p-8 text-muted-foreground ring-1 ring-foreground/10">
          Keine Anmeldungen für diesen Filter.
        </p>
      ) : (
        <EnrollmentTable
          rows={visibleCurrent}
          planId={plan.id}
          planPriceCents={plan.priceCents}
          showMembershipCardActions={plan.kind === "MEMBERSHIP"}
          showCheckoff={plan.kind === "ADDON"}
          questions={questions}
          documentRequirements={documentRequirements}
          locale={locale}
          t={t}
        />
      )}

      {expired.length > 0 ? (
        <details className="mt-8">
          <summary className="cursor-pointer text-sm text-muted-foreground">
            {t("admin.planEnrollmentsPast", { n: expired.length })}
          </summary>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("admin.planEnrollmentsPastHint")}
          </p>
          <EnrollmentTable
            rows={expired}
            planId={plan.id}
            planPriceCents={plan.priceCents}
            showMembershipCardActions={plan.kind === "MEMBERSHIP"}
            showCheckoff={plan.kind === "ADDON"}
            questions={questions}
            documentRequirements={documentRequirements}
            locale={locale}
            t={t}
          />
        </details>
      ) : null}

      <p className="mt-4 text-sm text-muted-foreground">
        {plan.priceCents === 0
          ? t("common.free")
          : t("admin.planPricePerPerson", {
              price: formatEuro(plan.priceCents, locale),
            })}
      </p>
    </div>
  );
}

function EnrollmentTable({
  rows,
  planId,
  planPriceCents,
  showMembershipCardActions,
  showCheckoff,
  questions,
  documentRequirements,
  locale,
  t,
}: {
  rows: EnrollmentRow[];
  planId: string;
  planPriceCents: number;
  showMembershipCardActions: boolean;
  showCheckoff: boolean;
  questions: Array<{ id: string; prompt: string; required: boolean }>;
  documentRequirements: DocumentRequirement[];
  locale: Locale;
  t: TFunction;
}) {
  const showDocuments = documentRequirements.length > 0;
  const showQuestions = questions.length > 0;

  function pendingRefundCents(item: EnrollmentRow) {
    if (item.status !== "ACTIVE") return 0;
    const latestPayment = item.payments[0];
    if (latestPayment) return latestPayment.amountCents;
    return Math.max(
      0,
      (item.paidCents ?? planPriceCents) - item.creditAppliedCents,
    );
  }

  return (
    <div className="mt-8 overflow-x-auto rounded-2xl bg-card ring-1 ring-foreground/10">
      <Table>
        <TableHeader>
          <TableRow>
            {showCheckoff ? <TableHead>{t("admin.checkedOff")}</TableHead> : null}
            <TableHead>{t("common.member")}</TableHead>
            <TableHead className={tableCellTruncate}>
              {t("admin.tableBookedBy")}
            </TableHead>
            <TableHead className="whitespace-nowrap">
              {t("common.phone")}
            </TableHead>
            <TableHead>{t("admin.tableStatus")}</TableHead>
            <TableHead>{t("admin.tablePayment")}</TableHead>
            <TableHead>{t("admin.tableAutoRenew")}</TableHead>
            <TableHead>{t("admin.tableValidUntil")}</TableHead>
            {showQuestions
              ? questions.map((question) => (
                  <TableHead
                    key={question.id}
                    className="max-w-[12rem] whitespace-normal"
                    title={question.prompt}
                  >
                    {question.prompt}
                    {question.required ? (
                      <span className="text-destructive"> *</span>
                    ) : null}
                  </TableHead>
                ))
              : null}
            {showDocuments ? (
              <TableHead className="whitespace-nowrap">
                Alle Dateien hinterlegt
              </TableHead>
            ) : null}
            {showDocuments
              ? documentRequirements.map((requirement) => (
                  <TableHead
                    key={requirement.kind}
                    className="hidden whitespace-nowrap lg:table-cell"
                  >
                    {DOCUMENT_KIND_LABELS[requirement.kind]}
                  </TableHead>
                ))
              : null}
            <TableHead>{t("common.date")}</TableHead>
            <TableHead className={tableHeadActions}>
              {t("admin.tableActions")}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((item) => {
            const valid = isSubscriptionPeriodValid(item.periodEnd);
            const settled = item.status === "ACTIVE";
            const statusLabel = settled
              ? valid
                ? t("subscriptions.badgeActive")
                : t("subscriptions.badgeExpired")
              : item.status === "SCHEDULED"
                ? t("subscriptions.badgeScheduled")
              : t("courses.catalogBadgePaymentUnconfirmed");
            const when = item.paidAt ?? item.createdAt;
            const checkedOff = isSubscriptionCheckedOff(item);
            const docsByKind = new Map(
              item.documents.map((doc) => [doc.kind, doc]),
            );
            return (
              <TableRow key={item.id}>
                {showCheckoff ? (
                  <TableCell>
                    <SubscriptionCheckoff
                      subscriptionId={item.id}
                      checked={checkedOff}
                      memberName={item.user.name}
                      checkLabel={t("admin.checkedOff")}
                      detail={
                        checkedOff && item.checkedOffAt
                          ? t("admin.checkedOffDetail", {
                              date: formatDateTime(item.checkedOffAt, locale),
                              name: item.checkedOffBy?.name ?? "—",
                            })
                          : null
                      }
                    />
                  </TableCell>
                ) : null}
                <TableCell className="font-medium">
                  <div>{item.user.name}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {item.user.email}
                  </div>
                </TableCell>
                <TableCell className={tableCellTruncate}>
                  {item.purchasedBy?.name ?? "—"}
                </TableCell>
                <TableCell className="text-sm whitespace-nowrap">
                  {registrationContactPhone({
                    birthDate: item.user.birthDate,
                    phone: item.user.phone,
                    purchasedByPhone: item.purchasedBy?.phone,
                  }) ?? "—"}
                </TableCell>
                <TableCell>
                  <Badge variant={settled && valid ? "default" : "secondary"}>
                    {statusLabel}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm">
                  {registrationPaymentLabel(
                    {
                      paymentMethod: item.paymentMethod,
                      creditAppliedCents: item.creditAppliedCents,
                      paidCents: item.paidCents,
                      listPriceCents: planPriceCents,
                      bankTransferApprovedAt: item.bankTransferApprovedAt,
                      stripeSessionId: item.stripeSessionId,
                      settled,
                    },
                    t,
                  ) ?? "—"}
                </TableCell>
                <TableCell className="text-sm">
                  {item.autoRenew ? t("common.yes") : t("common.no")}
                </TableCell>
                <TableCell className="text-sm">
                  {item.periodEnd ? formatDate(item.periodEnd, locale) : "—"}
                </TableCell>
                {showQuestions
                  ? questions.map((question) => {
                      const answer =
                        item.answersByQuestionId.get(question.id) ?? null;
                      return (
                        <TableCell
                          key={question.id}
                          className={
                            answer
                              ? "max-w-[12rem] text-sm"
                              : "max-w-[12rem] text-sm text-muted-foreground"
                          }
                        >
                          {answer ?? "—"}
                        </TableCell>
                      );
                    })
                  : null}
                {showDocuments ? (
                  <TableCell>
                    <span
                      className={cn(
                        "inline-flex size-7 items-center justify-center rounded-full text-base font-semibold",
                        item.allDocumentsComplete
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-orange-100 text-orange-700",
                      )}
                      title={
                        item.allDocumentsComplete
                          ? "Alle Dateien hinterlegt"
                          : "Es fehlen noch Dateien"
                      }
                      aria-label={
                        item.allDocumentsComplete
                          ? "Alle Dateien hinterlegt"
                          : "Es fehlen noch Dateien"
                      }
                    >
                      {item.allDocumentsComplete ? "✓" : "!"}
                    </span>
                  </TableCell>
                ) : null}
                {showDocuments
                  ? documentRequirements.map((requirement) => {
                      const doc = docsByKind.get(requirement.kind) ?? null;
                      return (
                        <TableCell
                          key={requirement.kind}
                          className="hidden lg:table-cell"
                        >
                          <AdminDocumentPreview
                            planId={planId}
                            subscriptionId={item.id}
                            kind={requirement.kind}
                            document={
                              doc
                                ? {
                                    id: doc.id,
                                    mimeType: doc.mimeType,
                                    originalName: doc.originalName,
                                  }
                                : null
                            }
                          />
                        </TableCell>
                      );
                    })
                  : null}
                <TableCell title={formatDateTime(when, locale)}>
                  {formatShortDate(when, locale)}
                </TableCell>
                <TableCell className={tableCellActions}>
                  <div className="flex flex-wrap justify-end gap-2">
                    {(settled && valid) ||
                    item.status === "SCHEDULED" ||
                    item.status === "PENDING" ? (
                      <RemoveSubscriptionUserButton
                        subscriptionId={item.id}
                        memberName={item.user.name}
                        pendingRefundCents={pendingRefundCents(item)}
                      />
                    ) : null}
                    {showMembershipCardActions &&
                    (item.status === "ACTIVE" ||
                      item.status === "SCHEDULED") ? (
                      <ResendMembershipCardButton
                        subscriptionId={item.id}
                        compact
                      />
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
