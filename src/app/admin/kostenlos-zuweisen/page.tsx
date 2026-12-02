import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminBulkGrantPanel } from "@/components/admin-bulk-grant";
import { requireAdmin } from "@/lib/auth";
import { displayUserName } from "@/lib/profile";
import { prisma } from "@/lib/prisma";
import { sectionListOrderBy } from "@/lib/section-order";

export const metadata: Metadata = { title: "Kostenlos zuweisen" };

export default async function AdminBulkGrantPage() {
  const admin = await requireAdmin();
  if (!admin) redirect("/admin");

  const [users, sections, courses, plans] = await Promise.all([
    prisma.user.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, username: true },
    }),
    prisma.section.findMany({ orderBy: sectionListOrderBy }),
    prisma.course.findMany({
      where: { published: true },
      orderBy: { title: "asc" },
      select: { id: true, title: true, sectionId: true },
    }),
    prisma.subscriptionPlan.findMany({
      where: { published: true },
      orderBy: [{ kind: "asc" }, { title: "asc" }],
      select: {
        id: true,
        title: true,
        sectionId: true,
        kind: true,
      },
    }),
  ]);

  const members = users
    .map((user) => ({
      id: user.id,
      name: displayUserName(user.name) || user.username,
    }))
    .sort((a, b) =>
      a.name.localeCompare(b.name, "de", { sensitivity: "base" }),
    );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <h1 className="text-4xl text-primary">Kostenlos zuweisen</h1>
      <p className="mt-2 text-muted-foreground">
        Personen einer Sektion einen veröffentlichten Kurs oder eine
        Mitgliedschaft für den aktuellen Zeitraum ohne Zahlung zuweisen.
      </p>
      {members.length === 0 ? (
        <p className="mt-8 rounded-2xl bg-card p-8 text-muted-foreground ring-1 ring-foreground/10">
          Noch keine Mitglieder registriert.
        </p>
      ) : (
        <AdminBulkGrantPanel
          members={members}
          sections={sections.map((section) => ({
            id: section.id,
            name: section.name,
          }))}
          courses={courses.flatMap((course) =>
            course.sectionId
              ? [
                  {
                    id: course.id,
                    title: course.title,
                    sectionId: course.sectionId,
                  },
                ]
              : [],
          )}
          plans={plans.flatMap((plan) =>
            plan.sectionId
              ? [
                  {
                    id: plan.id,
                    title: plan.title,
                    sectionId: plan.sectionId,
                    kind: plan.kind,
                  },
                ]
              : [],
          )}
        />
      )}
    </div>
  );
}
