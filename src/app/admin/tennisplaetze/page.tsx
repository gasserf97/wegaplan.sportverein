import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminCourtsScreen } from "@/components/admin-courts-screen";
import { clubModuleEnabled } from "@/lib/club-modules";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Tennisplätze verwalten" };

export default async function AdminCourtsPage() {
  if (!(await clubModuleEnabled("tennis"))) redirect("/admin");
  return <AdminCourtsScreen sport="TENNIS" />;
}