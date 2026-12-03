import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CourtCalendarPage } from "@/components/court-calendar-page";
import { clubModuleEnabled } from "@/lib/club-modules";
import { getServerI18n } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerI18n();
  return { title: t("volleyball.title") };
}

export default async function VolleyballCourtPage({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string }>;
}) {
  if (!(await clubModuleEnabled("volleyball"))) redirect("/kurse");
  return <CourtCalendarPage sport="VOLLEYBALL" searchParams={searchParams} />;
}
