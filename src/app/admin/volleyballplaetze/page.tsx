import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminCourtsScreen } from "@/components/admin-courts-screen";
import { clubModuleEnabled } from "@/lib/club-modules";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Volleyballplätze verwalten" };

export default async function AdminVolleyballCourtsPage() {
  if (!(await clubModuleEnabled("volleyball"))) redirect("/admin");
  return <AdminCourtsScreen sport="VOLLEYBALL" />;
}
