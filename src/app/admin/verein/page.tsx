import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ClubPresidentForm } from "@/components/club-president-form";
import { requireAdmin } from "@/lib/auth";
import { getPresidentName } from "@/lib/club-profile";

export const metadata: Metadata = { title: "Vereinverwaltung" };

export default async function ClubAdminPage() {
  const admin = await requireAdmin();
  if (!admin) redirect("/admin");

  const presidentName = await getPresidentName();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-4xl text-primary">Vereinverwaltung</h1>
      <p className="mt-2 text-muted-foreground">
        Angaben des Vereins, die auf Schreiben an Mitglieder erscheinen.
      </p>
      <ClubPresidentForm presidentName={presidentName} />
    </div>
  );
}
