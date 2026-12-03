import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CourtMyReservationsPage } from "@/components/court-my-reservations-page";
import { getServerI18n } from "@/lib/i18n";
import { clubModuleEnabled } from "@/lib/club-modules";
import { hasAnyTennisCourt } from "@/lib/tennis-availability";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerI18n();
  return { title: t("tennis.myTitle") };
}

export default async function MyTennisReservationsPage() {
  if (!(await clubModuleEnabled("tennis")) || !(await hasAnyTennisCourt())) {
    redirect("/kurse");
  }
  return <CourtMyReservationsPage sport="TENNIS" />;
}