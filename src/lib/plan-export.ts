import { formatBirthDate, formatDate, formatDateTime } from "@/lib/format";
import { genderLabel } from "@/lib/gender";
import {
  contentDispositionAttachment,
  exportTimestamp,
  sanitizeZipEntryName,
  slugifyExportName,
  uniqueZipFolderName,
  XLSX_CONTENT_TYPE,
} from "@/lib/course-export";
import {
  DOCUMENT_KIND_FILE_PREFIX,
  DOCUMENT_KIND_LABELS,
} from "@/lib/course-documents";
import {
  planDocumentRequirements,
  subscriptionHasAllRequiredDocuments,
  type PlanDocumentFlags,
} from "@/lib/plan-documents";
import {
  displayUserEmail,
  displayUserName,
  displayUserTaxId,
} from "@/lib/profile";
import { ageFromBirthDate } from "@/lib/pricing";
import { prisma } from "@/lib/prisma";
import { isSubscriptionCheckedOff } from "@/lib/subscription-checkoff";
import { currentAdminSubscriptionFilter } from "@/lib/subscriptions";
import { readStoredFile } from "@/lib/uploads";
import {
  buildXlsx,
  buildZipBuffer,
  type XlsxCell,
  type XlsxSheet,
} from "@/lib/xlsx-workbook";
import type { EnrollmentDocumentKind } from "@/generated/prisma/client";

export { contentDispositionAttachment, XLSX_CONTENT_TYPE };

export function planExportBasename(planTitle: string, now = new Date()) {
  return `${slugifyExportName(planTitle)}-${exportTimestamp(now)}`;
}

function yesNo(value: boolean) {
  return value ? "Ja" : "Nein";
}

function compareName(a: string, b: string) {
  return a.localeCompare(b, "de", { sensitivity: "base" });
}

function planKindLabel(kind: string) {
  return kind === "MEMBERSHIP" ? "Mitgliedschaft" : "Zusatzmitgliedschaft";
}

function subscriptionStatusLabel(status: string) {
  if (status === "ACTIVE") return "Aktiv";
  if (status === "SCHEDULED") return "Vorgemerkt";
  if (status === "PENDING") return "Zahlung noch nicht bestätigt";
  if (status === "CANCELLED") return "Storniert";
  return status;
}

function paymentChannelLabel(item: {
  paymentMethod: string | null;
  creditAppliedCents: number;
  paidCents: number | null;
  listPriceCents: number;
  bankTransferApprovedAt: Date | null;
  stripeSessionId: string | null;
  settled: boolean;
}) {
  const credit = Math.max(0, item.creditAppliedCents);
  const booked = item.paidCents ?? (item.settled ? item.listPriceCents : 0);
  const external = Math.max(0, booked - credit);
  let channel: string | null = null;
  if (item.paymentMethod === "FREE_ASSIGN") {
    channel = "Kostenlos zuweisen";
  } else if (item.paymentMethod === "BANK_TRANSFER") {
    channel =
      item.settled || item.bankTransferApprovedAt
        ? "Überweisung bestätigt"
        : "Überweisung noch nicht bestätigt";
  } else if (item.paymentMethod === "STRIPE" || item.stripeSessionId) {
    channel = "Kreditkarte";
  }
  if (credit > 0 && (external > 0 || Boolean(channel))) {
    return channel ? `${channel} + Guthaben` : "Guthaben";
  }
  if (credit > 0) return "Guthaben";
  if (channel) return channel;
  if (item.settled && item.listPriceCents === 0) return "Kostenlos";
  return "";
}

function uniqueZipFileName(name: string, used: Set<string>) {
  const sanitized = sanitizeZipEntryName(name);
  const key = sanitized.toLowerCase();
  if (!used.has(key)) {
    used.add(key);
    return sanitized;
  }
  const dot = sanitized.lastIndexOf(".");
  const stem = dot > 0 ? sanitized.slice(0, dot) : sanitized;
  const ext = dot > 0 ? sanitized.slice(dot) : "";
  let n = 2;
  let candidate = `${stem}-${n}${ext}`;
  while (used.has(candidate.toLowerCase())) {
    n += 1;
    candidate = `${stem}-${n}${ext}`;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

const subscriptionUserSelect = {
  id: true,
  name: true,
  username: true,
  email: true,
  phone: true,
  taxId: true,
  street: true,
  postalCode: true,
  city: true,
  birthDate: true,
  gender: true,
  managedBy: { select: { name: true, email: true, username: true } },
} as const;

function planFlagsFromPlan(plan: {
  requiresDocuments: boolean;
  requiresMedicalCertificate: boolean;
  requiresPassportPhoto: boolean;
  requiresIdFront: boolean;
  requiresIdBack: boolean;
  requiresHealthCard: boolean;
  passportPhotoOptional?: boolean;
  idFrontOptional?: boolean;
  idBackOptional?: boolean;
  healthCardOptional?: boolean;
  medicalCertificateOptional?: boolean;
}): PlanDocumentFlags {
  return {
    requiresDocuments: plan.requiresDocuments,
    requiresMedicalCertificate: plan.requiresMedicalCertificate,
    requiresPassportPhoto: plan.requiresPassportPhoto,
    requiresIdFront: plan.requiresIdFront,
    requiresIdBack: plan.requiresIdBack,
    requiresHealthCard: plan.requiresHealthCard,
    passportPhotoOptional: plan.passportPhotoOptional,
    idFrontOptional: plan.idFrontOptional,
    idBackOptional: plan.idBackOptional,
    healthCardOptional: plan.healthCardOptional,
    medicalCertificateOptional: plan.medicalCertificateOptional,
  };
}

export async function buildPlanEnrollmentsWorkbook(
  planId: string,
  now = new Date(),
) {
  const plan = await prisma.subscriptionPlan.findUnique({
    where: { id: planId },
    include: {
      section: { select: { name: true } },
      questions: {
        orderBy: { sortOrder: "asc" },
        select: { id: true, prompt: true },
      },
      subscriptions: {
        where: currentAdminSubscriptionFilter(now),
        include: {
          user: { select: subscriptionUserSelect },
          purchasedBy: { select: { name: true } },
          documents: true,
          payments: {
            orderBy: { paidAt: "desc" },
            take: 1,
            select: { amountCents: true },
          },
          checkedOffBy: { select: { name: true } },
        },
      },
    },
  });
  if (!plan) return null;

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

  const documentRequirements = planDocumentRequirements(plan);
  const documentKinds = documentRequirements.map((item) => item.kind);
  const documentHeaders = documentKinds.flatMap((kind) => [
    `${DOCUMENT_KIND_LABELS[kind]} vorhanden`,
    `${DOCUMENT_KIND_LABELS[kind]} Datei`,
    `${DOCUMENT_KIND_LABELS[kind]} hochgeladen am`,
  ]);
  const questionHeaders = plan.questions.map((question) => question.prompt);

  const rows: XlsxCell[][] = [...plan.subscriptions]
    .sort((a, b) => compareName(a.user.name, b.user.name))
    .map((item) => {
      const settled = item.status === "ACTIVE";
      const listPriceCents = plan.priceCents;
      const paidCents = item.paidCents ?? (settled ? listPriceCents : null);
      const familyOf = item.user.managedBy
        ? displayUserName(item.user.managedBy.name) ||
          displayUserEmail(item.user.managedBy.email) ||
          item.user.managedBy.username
        : "";
      const bookedBy =
        item.purchasedBy?.name && item.purchasedBy.name !== item.user.name
          ? displayUserName(item.purchasedBy.name)
          : "";
      const age = ageFromBirthDate(item.user.birthDate, now);
      const userAnswers = answersByUser.get(item.user.id);
      const questionCells: XlsxCell[] = plan.questions.map(
        (question) => userAnswers?.get(question.id) ?? "",
      );
      const docsByKind = new Map(
        item.documents.map((doc) => [doc.kind, doc] as const),
      );
      const allDocumentsComplete =
        documentKinds.length === 0
          ? null
          : subscriptionHasAllRequiredDocuments(plan, item.documents);
      const documentCells: XlsxCell[] = documentKinds.flatMap((kind) => {
        const doc = docsByKind.get(kind);
        return [
          yesNo(Boolean(doc)),
          doc?.originalName ?? "",
          doc ? formatDateTime(doc.uploadedAt) : "",
        ];
      });
      const checkedOffCell =
        plan.kind === "MEMBERSHIP"
          ? ""
          : yesNo(isSubscriptionCheckedOff(item));

      return [
        displayUserName(item.user.name) || item.user.username,
        item.user.username,
        displayUserEmail(item.user.email),
        item.user.phone,
        displayUserTaxId(item.user.taxId),
        item.user.street,
        item.user.postalCode,
        item.user.city,
        formatBirthDate(item.user.birthDate),
        genderLabel(item.user.gender),
        age,
        familyOf,
        bookedBy,
        subscriptionStatusLabel(item.status),
        paymentChannelLabel({
          paymentMethod: item.paymentMethod,
          creditAppliedCents: item.creditAppliedCents,
          paidCents: item.paidCents,
          listPriceCents,
          bankTransferApprovedAt: item.bankTransferApprovedAt,
          stripeSessionId: item.stripeSessionId,
          settled,
        }),
        paidCents != null ? paidCents / 100 : null,
        item.creditAppliedCents > 0 ? item.creditAppliedCents / 100 : null,
        item.paidAt ? formatDateTime(item.paidAt) : "",
        formatDateTime(item.createdAt),
        item.periodEnd ? formatDate(item.periodEnd) : "",
        yesNo(item.autoRenew),
        checkedOffCell,
        ...questionCells,
        ...(documentKinds.length > 0
          ? [yesNo(Boolean(allDocumentsComplete)), ...documentCells]
          : []),
      ];
    });

  const sheet: XlsxSheet = {
    name: "Anmeldungen",
    headers: [
      "Name",
      "Benutzername",
      "E-Mail",
      "Telefon",
      "Steuernummer",
      "Straße",
      "PLZ",
      "Ort",
      "Geburtsdatum",
      "Geschlecht",
      "Alter",
      "Familienkonto von",
      "Gebucht von",
      "Status",
      "Zahlungsart",
      "Betrag (€)",
      "Guthaben (€)",
      "Bezahlt am",
      "Angemeldet am",
      "Gültig bis",
      "Auto-Verlängerung",
      "Abgehakt",
      ...questionHeaders,
      ...(documentKinds.length > 0
        ? ["Alle Dateien hinterlegt", ...documentHeaders]
        : []),
    ],
    rows,
    numberColumns: [10, 15, 16],
  };

  const overviewRows: XlsxCell[][] = [
    ["Mitgliedschaft", plan.title],
    ["Sektion", plan.section?.name ?? ""],
    ["Art", planKindLabel(plan.kind)],
    ["Exportiert am", formatDateTime(now)],
    ["Anmeldungen", rows.length],
    ["Dokumente erforderlich", yesNo(plan.requiresDocuments)],
  ];
  for (const requirement of documentRequirements) {
    overviewRows.push([
      DOCUMENT_KIND_LABELS[requirement.kind],
      requirement.mandatory ? "Pflicht" : "Optional (nachreichbar)",
    ]);
  }

  const overview: XlsxSheet = {
    name: "Mitgliedschaft",
    headers: ["Feld", "Wert"],
    rows: overviewRows,
  };

  return {
    buffer: buildXlsx([overview, sheet]),
    filename: `${planExportBasename(plan.title, now)}.xlsx`,
    planTitle: plan.title,
    enrollmentCount: rows.length,
    hasDocumentRequirements: documentKinds.length > 0,
  };
}

export async function loadPlanDocumentExport(planId: string, now = new Date()) {
  const plan = await prisma.subscriptionPlan.findUnique({
    where: { id: planId },
    include: {
      subscriptions: {
        where: currentAdminSubscriptionFilter(now),
        include: {
          user: { select: { name: true } },
          documents: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!plan) return null;

  const requiredKinds = new Set(
    planDocumentRequirements(planFlagsFromPlan(plan)).map((item) => item.kind),
  );
  const usedFolders = new Map<string, number>();
  const entries: Array<{
    zipPath: string;
    storageKey: string;
    kind: EnrollmentDocumentKind;
  }> = [];

  for (const subscription of plan.subscriptions) {
    const docs =
      requiredKinds.size > 0
        ? subscription.documents.filter((doc) => requiredKinds.has(doc.kind))
        : subscription.documents;
    if (docs.length === 0) continue;
    const folder = uniqueZipFolderName(
      displayUserName(subscription.user.name) || subscription.user.name,
      usedFolders,
    );
    const usedNames = new Set<string>();
    for (const doc of docs) {
      const prefix = DOCUMENT_KIND_FILE_PREFIX[doc.kind];
      const fileName = uniqueZipFileName(
        doc.originalName.startsWith(prefix)
          ? doc.originalName
          : `${prefix}-${doc.originalName}`,
        usedNames,
      );
      entries.push({
        zipPath: `Dokumente/${folder}/${fileName}`,
        storageKey: doc.storageKey,
        kind: doc.kind,
      });
    }
  }

  return {
    planTitle: plan.title,
    plan,
    entries,
  };
}

async function collectDocumentZipFiles(
  entries: Array<{ zipPath: string; storageKey: string }>,
) {
  const files: Array<{ name: string; data: Buffer }> = [];
  for (const entry of entries) {
    try {
      const fileBuffer = await readStoredFile(entry.storageKey);
      files.push({ name: entry.zipPath, data: fileBuffer });
    } catch {
      files.push({
        name: `${entry.zipPath}.fehlt.txt`,
        data: Buffer.from(`Datei nicht gefunden: ${entry.storageKey}\n`, "utf8"),
      });
    }
  }
  return files;
}

export async function buildPlanDocumentsZip(planId: string, now = new Date()) {
  const payload = await loadPlanDocumentExport(planId, now);
  if (!payload) return null;

  const files =
    payload.entries.length === 0
      ? [
          {
            name: "Keine-Dokumente.txt",
            data: Buffer.from(
              "Keine hochgeladenen Dokumente für diese Mitgliedschaft.\n",
              "utf8",
            ),
          },
        ]
      : await collectDocumentZipFiles(
          payload.entries.map((entry) => ({
            zipPath: entry.zipPath.replace(/^Dokumente\//, ""),
            storageKey: entry.storageKey,
          })),
        );

  return {
    buffer: buildZipBuffer(files, now),
    filename: `${planExportBasename(payload.planTitle, now)}-dokumente.zip`,
    fileCount: payload.entries.length,
  };
}

/** Excel + alle hochgeladenen Abo-Dokumente in einem ZIP. */
export async function buildPlanFullExportZip(planId: string, now = new Date()) {
  const workbook = await buildPlanEnrollmentsWorkbook(planId, now);
  if (!workbook) return null;

  const documents = await loadPlanDocumentExport(planId, now);
  if (!documents) return null;

  const files: Array<{ name: string; data: Buffer }> = [
    { name: "Anmeldungen.xlsx", data: workbook.buffer },
  ];

  if (documents.entries.length === 0) {
    if (workbook.hasDocumentRequirements) {
      files.push({
        name: "Dokumente/Keine-Dokumente.txt",
        data: Buffer.from("Noch keine Dokumente hochgeladen.\n", "utf8"),
      });
    }
  } else {
    files.push(
      ...(await collectDocumentZipFiles(
        documents.entries.map((entry) => ({
          zipPath: entry.zipPath,
          storageKey: entry.storageKey,
        })),
      )),
    );
  }

  return {
    buffer: buildZipBuffer(files, now),
    filename: `${planExportBasename(workbook.planTitle, now)}.zip`,
    enrollmentCount: workbook.enrollmentCount,
    fileCount: documents.entries.length,
    hasDocumentRequirements: workbook.hasDocumentRequirements,
  };
}
