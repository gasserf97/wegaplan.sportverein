import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CourtCalendarPage } from "@/components/court-calendar-page";
import { getServerI18n } from "@/lib/i18n";
import { clubModuleEnabled } from "@/lib/club-modules";
import { hasAnyTennisCourt } from "@/lib/tennis-availability";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerI18n();
  return { title: t("tennis.title") };
}

export default async function TennisCourtPage({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string }>;
}) {
  if (!(await clubModuleEnabled("tennis")) || !(await hasAnyTennisCourt())) {
    redirect("/kurse");
  }
  return <CourtCalendarPage sport="TENNIS" searchParams={searchParams} />;
}