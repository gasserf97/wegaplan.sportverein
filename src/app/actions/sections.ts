"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { COURSE_ACCENTS, resolveAccent } from "@/lib/accents";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requestHidesDemoSectionAdmin } from "@/lib/showcase";
import { requireCurrentClubId } from "@/lib/tenant";
import { formChecked } from "@/lib/form-draft";
import { sectionListOrderBy } from "@/lib/section-order";

export type ActionState =
  | {
      error: string;
      fields?: { name: string; accent?: string; creditAllowed?: boolean };
    }
  | { ok: true }
  | null;

const sectionNameSchema = z
  .string()
  .trim()
  .min(2, { error: "Name mindestens 2 Zeichen." })
  .max(80, { error: "Name höchstens 80 Zeichen." });

async function rejectHiddenDemoSections(): Promise<ActionState | null> {
  if (!(await requestHidesDemoSectionAdmin())) return null;
  return { error: "Sektionen sind in der Demo nicht verfügbar." };
}

function revalidateSectionPaths() {
  revalidatePath("/admin/sektionen");
  revalidatePath("/admin/mitglieder");
  revalidatePath("/admin");
  revalidatePath("/admin/kurse");
  revalidatePath("/admin/abos");
  revalidatePath("/admin/buchhaltung");
  revalidatePath("/admin/tennisplaetze");
  revalidatePath("/admin/geraete");
  revalidatePath("/");
  revalidatePath("/kurse", "layout");
}

export async function createSectionAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const nameRaw = String(formData.get("name") ?? "");
  const accent = resolveAccent(String(formData.get("accent") ?? "red"));
  const creditAllowed = formChecked(formData, "creditAllowed");
  const sectionError = (error: string): ActionState => ({
    error,
    fields: { name: nameRaw, accent, creditAllowed },
  });

  const admin = await requireAdmin();
  if (!admin) return sectionError("Nur Haupt-Administratoren.");
  const hidden = await rejectHiddenDemoSections();
  if (hidden) return hidden;

  const parsed = sectionNameSchema.safeParse(nameRaw);
  if (!parsed.success) {
    return sectionError(parsed.error.issues[0]?.message ?? "Ungültiger Name.");
  }

  const existing = await prisma.section.findFirst({
    where: { name: parsed.data },
  });
  if (existing) {
    return sectionError("Diese Sektion existiert bereits.");
  }

  const maxOrder = await prisma.section.aggregate({ _max: { sortOrder: true } });
  await prisma.section.create({
    data: {
      clubId: await requireCurrentClubId(),
      name: parsed.data,
      sortOrder: (maxOrder._max.sortOrder ?? -1) + 1,
      accent,
      creditAllowed,
    },
  });
  revalidateSectionPaths();
  return { ok: true };
}

export async function updateSectionNameAction(
  sectionId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const nameRaw = String(formData.get("name") ?? "");
  const sectionError = (error: string): ActionState => ({
    error,
    fields: { name: nameRaw },
  });

  const admin = await requireAdmin();
  if (!admin) return sectionError("Nur Haupt-Administratoren.");
  const hidden = await rejectHiddenDemoSections();
  if (hidden) return hidden;

  const parsed = sectionNameSchema.safeParse(nameRaw);
  if (!parsed.success) {
    return sectionError(parsed.error.issues[0]?.message ?? "Ungültiger Name.");
  }

  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    select: { id: true, name: true },
  });
  if (!section) return sectionError("Sektion nicht gefunden.");

  if (section.name !== parsed.data) {
    const existing = await prisma.section.findFirst({
      where: { name: parsed.data },
    });
    if (existing) return sectionError("Diese Sektion existiert bereits.");
  }

  await prisma.section.update({
    where: { id: sectionId },
    data: { name: parsed.data },
  });
  revalidateSectionPaths();
  return { ok: true };
}

export async function updateSectionAccentAction(
  sectionId: string,
  accentRaw: string,
): Promise<ActionState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Nur Haupt-Administratoren." };
  const hidden = await rejectHiddenDemoSections();
  if (hidden) return hidden;

  const accent = resolveAccent(accentRaw);
  if (!(accent in COURSE_ACCENTS) || accent !== accentRaw) {
    return { error: "Unbekannte Farbe." };
  }

  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    select: { id: true },
  });
  if (!section) return { error: "Sektion nicht gefunden." };

  await prisma.$transaction([
    prisma.section.update({
      where: { id: sectionId },
      data: { accent },
    }),
    prisma.course.updateMany({
      where: { sectionId },
      data: { accent },
    }),
  ]);

  revalidateSectionPaths();
  return { ok: true };
}

export async function deleteSectionAction(sectionId: string): Promise<ActionState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Nur Haupt-Administratoren." };
  const hidden = await rejectHiddenDemoSections();
  if (hidden) return hidden;

  const section = await prisma.section.findUnique({ where: { id: sectionId } });
  if (!section) return { error: "Sektion nicht gefunden." };

  const [courseCount, planCount, deviceCount, courtCount, pendingRefundCount] =
    await Promise.all([
      prisma.course.count({ where: { sectionId } }),
      prisma.subscriptionPlan.count({ where: { sectionId } }),
      prisma.device.count({ where: { sectionId } }),
      prisma.court.count({ where: { sectionId } }),
      prisma.pendingRefundTransfer.count({
        where: { sectionId, status: "PENDING" },
      }),
    ]);

  const blockers: string[] = [];
  if (courseCount > 0) {
    blockers.push(`${courseCount} Kurs${courseCount === 1 ? "" : "e"}`);
  }
  if (planCount > 0) {
    blockers.push(
      `${planCount} Mitgliedschaft${planCount === 1 ? "" : "en"}`,
    );
  }
  if (deviceCount > 0) {
    blockers.push(`${deviceCount} Fahrzeug${deviceCount === 1 ? "" : "e"}`);
  }
  if (courtCount > 0) {
    blockers.push(`${courtCount} Platz${courtCount === 1 ? "" : "plätze"}`);
  }
  if (pendingRefundCount > 0) {
    blockers.push(
      `${pendingRefundCount} offene Rücküberweisung${pendingRefundCount === 1 ? "" : "en"}`,
    );
  }
  if (blockers.length > 0) {
    return {
      error: `Sektion kann nicht gelöscht werden, solange noch zugeordnet: ${blockers.join(", ")}.`,
    };
  }

  await prisma.userSection.deleteMany({ where: { sectionId } });
  await prisma.sectionAdmin.deleteMany({ where: { sectionId } });
  await prisma.section.delete({ where: { id: sectionId } });

  revalidateSectionPaths();
  return { ok: true };
}

export async function moveSectionAction(
  sectionId: string,
  direction: "up" | "down",
): Promise<ActionState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Nur Haupt-Administratoren." };
  const hidden = await rejectHiddenDemoSections();
  if (hidden) return hidden;

  const sections = await prisma.section.findMany({
    orderBy: sectionListOrderBy,
    select: { id: true, sortOrder: true },
  });
  const index = sections.findIndex((section) => section.id === sectionId);
  if (index < 0) return { error: "Sektion nicht gefunden." };

  const swapIndex = direction === "up" ? index - 1 : index + 1;
  if (swapIndex < 0 || swapIndex >= sections.length) {
    return { ok: true };
  }

  const current = sections[index];
  const neighbor = sections[swapIndex];

  await prisma.$transaction([
    prisma.section.update({
      where: { id: current.id },
      data: { sortOrder: neighbor.sortOrder },
    }),
    prisma.section.update({
      where: { id: neighbor.id },
      data: { sortOrder: current.sortOrder },
    }),
  ]);

  // Bei gleichen sortOrder-Werten (Altbestand) neu nummerieren.
  if (current.sortOrder === neighbor.sortOrder) {
    const refreshed = await prisma.section.findMany({
      orderBy: sectionListOrderBy,
      select: { id: true },
    });
    await prisma.$transaction(
      refreshed.map((section, order) =>
        prisma.section.update({
          where: { id: section.id },
          data: { sortOrder: order },
        }),
      ),
    );
  }

  revalidateSectionPaths();
  return { ok: true };
}

export async function updateSectionCreditAllowedAction(
  sectionId: string,
  creditAllowed: boolean,
): Promise<ActionState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Nur Haupt-Administratoren." };
  const hidden = await rejectHiddenDemoSections();
  if (hidden) return hidden;

  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    select: { id: true },
  });
  if (!section) return { error: "Sektion nicht gefunden." };

  await prisma.section.update({
    where: { id: sectionId },
    data: { creditAllowed },
  });
  revalidateSectionPaths();
  return { ok: true };
}
