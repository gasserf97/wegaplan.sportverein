import type { Metadata } from "next";
import { CourtMyReservationsPage } from "@/components/court-my-reservations-page";
import { getServerI18n } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerI18n();
  return { title: t("volleyball.myTitle") };
}

export default function MyVolleyballReservationsPage() {
  return <CourtMyReservationsPage sport="VOLLEYBALL" />;
}
