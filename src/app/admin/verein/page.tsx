import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ClubBrandForm, ClubStampForm } from "@/components/club-brand-form";
import { ClubLogoForm } from "@/components/club-logo-form";
import { SectionSettingsGroup } from "@/components/section-admin";
import { getClubBrand } from "@/lib/club-brand";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Vereinverwaltung" };

export default async function ClubAdminPage() {
  const admin = await requireAdmin();
  if (!admin) redirect("/admin");

  const [brand, courses, plans] = await Promise.all([
    getClubBrand(),
    prisma.course.findMany({
      orderBy: { title: "asc" },
      select: { id: true, title: true },
    }),
    prisma.subscriptionPlan.findMany({
      orderBy: { title: "asc" },
      select: { id: true, title: true },
    }),
  ]);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-4xl text-primary">Vereinverwaltung</h1>
      <p className="mt-2 text-muted-foreground">
        Logo, Stempel, Adresse, Farben und Texte der Einzahlungsbestätigung
        gelten für den ganzen Verein. Der Präsidentenname erscheint auf
        Schreiben an Mitglieder.
      </p>

      <div className="mt-8 rounded-2xl bg-card p-6 ring-1 ring-foreground/10">
        <SectionSettingsGroup title="Logo">
          <ClubLogoForm logoUrl={brand.logoUrl} />
        </SectionSettingsGroup>
        <SectionSettingsGroup title="Stempel">
          <ClubStampForm stampUrl={brand.stampUrl} fallbackUrl={null} />
        </SectionSettingsGroup>
        <SectionSettingsGroup title="Angaben und Farben">
          <ClubBrandForm brand={brand} courses={courses} plans={plans} />
        </SectionSettingsGroup>
      </div>
    </div>
  );
}
