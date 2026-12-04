import type { EnrollmentDocumentKind, Prisma } from "@/generated/prisma/client";
import {
  courseDocumentRequirements,
  courseHasAnyDocumentRequirement,
  courseMandatoryDocumentKinds,
  courseOptionalDocumentKinds,
  courseRequiredDocumentKinds,
  DOCUMENT_KIND_LABELS,
  enrollmentHasAllRequiredDocuments,
  missingDocumentKinds,
  missingMandatoryDocumentKinds,
  type CourseDocumentFlags,
  type DocumentRequirement,
} from "@/lib/course-documents";
import { prisma } from "@/lib/prisma";

export type PlanDocumentFlags = CourseDocumentFlags;

export type { DocumentRequirement };

export {
  DOCUMENT_KIND_LABELS,
  missingDocumentKinds,
  missingMandatoryDocumentKinds,
};

export function planDocumentRequirements(
  plan: PlanDocumentFlags,
): DocumentRequirement[] {
  return courseDocumentRequirements(plan);
}

export function planHasAnyDocumentRequirement(plan: PlanDocumentFlags) {
  return courseHasAnyDocumentRequirement(plan);
}

export function planMandatoryDocumentKinds(plan: PlanDocumentFlags) {
  return courseMandatoryDocumentKinds(plan);
}

export function planOptionalDocumentKinds(plan: PlanDocumentFlags) {
  return courseOptionalDocumentKinds(plan);
}

export function planRequiredDocumentKinds(plan: PlanDocumentFlags) {
  return courseRequiredDocumentKinds(plan);
}

/** Alle für den Plan konfigurierten Dateien inkl. optionalem Attest. */
export function subscriptionHasAllRequiredDocuments(
  plan: PlanDocumentFlags,
  documents: Array<{ kind: EnrollmentDocumentKind }>,
) {
  return enrollmentHasAllRequiredDocuments(plan, documents);
}

export function subscriptionDocumentsInclude(): Prisma.SubscriptionInclude {
  return { documents: true };
}

export async function subscriptionsMissingMandatoryDocuments(
  subscriptionIds: string[],
  plan: PlanDocumentFlags,
) {
  if (subscriptionIds.length === 0) return [];
  const rows = await prisma.subscription.findMany({
    where: { id: { in: subscriptionIds } },
    include: { user: { select: { name: true } }, documents: true },
  });
  const missing: string[] = [];
  for (const row of rows) {
    const kinds = missingMandatoryDocumentKinds(plan, row.documents);
    if (kinds.length === 0) continue;
    const labels = kinds.map((kind) => DOCUMENT_KIND_LABELS[kind]).join(", ");
    missing.push(`${row.user.name} (${labels})`);
  }
  return missing;
}
