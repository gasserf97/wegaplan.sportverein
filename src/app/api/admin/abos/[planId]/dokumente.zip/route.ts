import { NextResponse } from "next/server";
import { requireCourseManager } from "@/lib/auth";
import {
  buildPlanDocumentsZip,
  contentDispositionAttachment,
} from "@/lib/plan-export";
import { canManagePlan } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ planId: string }> },
) {
  try {
    const manager = await requireCourseManager();
    if (!manager) {
      return NextResponse.json({ error: "Nicht berechtigt." }, { status: 401 });
    }

    const { planId } = await context.params;
    const plan = await prisma.subscriptionPlan.findUnique({
      where: { id: planId },
    });
    if (!plan || !(await canManagePlan(manager.id, plan))) {
      return NextResponse.json({ error: "Nicht berechtigt." }, { status: 403 });
    }

    const zip = await buildPlanDocumentsZip(planId);
    if (!zip) {
      return NextResponse.json(
        { error: "Mitgliedschaft nicht gefunden." },
        { status: 404 },
      );
    }

    return new NextResponse(new Uint8Array(zip.buffer), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": contentDispositionAttachment(zip.filename),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Plan documents zip failed", error);
    const message =
      error instanceof Error ? error.message : "Unbekannter Exportfehler.";
    return NextResponse.json(
      { error: `Export fehlgeschlagen: ${message}` },
      { status: 500 },
    );
  }
}
