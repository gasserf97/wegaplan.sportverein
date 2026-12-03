import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CourtMyReservationsPage } from "@/components/court-my-reservations-page";
import { clubModuleEnabled } from "@/lib/club-modules";
import { getServerI18n } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerI18n();
  return { title: t("volleyball.myTitle") };
}

export default async function MyVolleyballReservationsPage() {
  if (!(await clubModuleEnabled("volleyball"))) redirect("/kurse");
  return <CourtMyReservationsPage sport="VOLLEYBALL" />;
}
