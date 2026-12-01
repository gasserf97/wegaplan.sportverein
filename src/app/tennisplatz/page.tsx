import type { Metadata } from "next";
import { CourtCalendarPage } from "@/components/court-calendar-page";
import { getServerI18n } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerI18n();
  return { title: t("tennis.title") };
}

export default function TennisCourtPage({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string }>;
}) {
  return <CourtCalendarPage sport="TENNIS" searchParams={searchParams} />;
}
