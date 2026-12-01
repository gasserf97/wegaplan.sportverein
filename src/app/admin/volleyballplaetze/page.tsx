import type { Metadata } from "next";
import { AdminCourtsScreen } from "@/components/admin-courts-screen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Volleyballplätze verwalten" };

export default function AdminVolleyballCourtsPage() {
  return <AdminCourtsScreen sport="VOLLEYBALL" />;
}
