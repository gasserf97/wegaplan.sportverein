import type { Metadata } from "next";
import { AdminCourtsScreen } from "@/components/admin-courts-screen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Tennisplätze verwalten" };

export default function AdminCourtsPage() {
  return <AdminCourtsScreen sport="TENNIS" />;
}
