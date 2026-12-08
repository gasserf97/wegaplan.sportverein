import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  SectionAccentForm,
  SectionCreateForm,
  SectionCreditToggle,
  SectionDeleteButton,
  SectionMoveButtons,
  SectionNameForm,
  SectionSettingsGroup,
} from "@/components/section-admin";
import { getAccent, resolveAccent } from "@/lib/accents";
import { cn } from "@/lib/utils";
import { requireAdmin } from "@/lib/auth";
import { sectionListOrderBy } from "@/lib/section-order";
import { prisma } from "@/lib/prisma";
import { requestHidesDemoSectionAdmin } from "@/lib/showcase";

export const metadata: Metadata = { title: "Sektionen" };

export default async function SectionsAdminPage() {
  const admin = await requireAdmin();
  if (!admin) redirect("/admin");
  if (await requestHidesDemoSectionAdmin()) redirect("/admin");

  const sections = await prisma.section.findMany({
    orderBy: sectionListOrderBy,
    include: {
      _count: { select: { members: true, courses: true, admins: true } },
    },
  });

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-4xl text-primary">Sektionen</h1>
          <p className="mt-2 text-muted-foreground">
            Kurs, Auto und Mitgliedschaft brauchen immer eine Sektion. Hier
            gibt es nur den Namen, die Kartenfarbe und die Auswahl, ob
            Guthaben möglich ist.
            Logo, Stempel, Adresse und Farben stehen unter Verein. IBAN und
            Stripe trägt der Betreiber unter Vereine ein. Mit ↑/↓ legen Sie
            die Reihenfolge für Dropdowns fest. Sektions-Admins sind
            Admin-Rechte – keine bezahlte Vereinsmitgliedschaft.
          </p>
        </div>
        <Link
          href="/admin/mitglieder"
          className="inline-flex h-9 items-center justify-center rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted"
        >
          Mitglieder
        </Link>
      </div>

      <div className="mt-8 rounded-2xl bg-card p-6 ring-1 ring-foreground/10">
        <SectionCreateForm />
      </div>

      <h2 className="mt-10 text-2xl">Bestehende Sektionen</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Reihenfolge gilt für Auswahlfelder bei Kursen, Mitgliedschaften, Plätzen und Fahrzeugen.
      </p>
      {sections.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          Noch keine Sektionen. Legen Sie z. B. „Tennis“ an.
        </p>
      ) : (
        <ul className="mt-4 grid gap-4">
          {sections.map((section, index) => {
            const visual = getAccent(resolveAccent(section.accent));
            return (
              <li
                key={section.id}
                className={cn(
                  "rounded-xl border-l-4 bg-card px-4 py-4 ring-1 ring-foreground/10",
                  visual.borderClass,
                )}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="font-medium">
                      <span className="mr-2 text-sm text-muted-foreground">
                        {index + 1}.
                      </span>
                      {section.name}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {section._count.admins} Sektions-Admins ·{" "}
                      {section._count.courses} Kurse
                      {section._count.members > 0
                        ? ` · ${section._count.members} alte Zuordnungen`
                        : null}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-start gap-2">
                    <SectionMoveButtons
                      sectionId={section.id}
                      canMoveUp={index > 0}
                      canMoveDown={index < sections.length - 1}
                    />
                    <SectionDeleteButton sectionId={section.id} />
                  </div>
                </div>
                <SectionSettingsGroup title="Name">
                  <SectionNameForm sectionId={section.id} name={section.name} />
                </SectionSettingsGroup>
                <SectionSettingsGroup title="Farbe">
                  <SectionAccentForm
                    sectionId={section.id}
                    accent={section.accent}
                  />
                </SectionSettingsGroup>
                <SectionSettingsGroup title="Guthaben">
                  <SectionCreditToggle
                    sectionId={section.id}
                    creditAllowed={section.creditAllowed}
                  />
                </SectionSettingsGroup>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
