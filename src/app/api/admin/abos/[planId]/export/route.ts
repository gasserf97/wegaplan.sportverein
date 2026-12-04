import { NextResponse } from "next/server";
import { requireCourseManager } from "@/lib/auth";
import {
  buildPlanEnrollmentsWorkbook,
  buildPlanFullExportZip,
  contentDispositionAttachment,
  XLSX_CONTENT_TYPE,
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

    const full = await buildPlanFullExportZip(planId);
    if (!full) {
      return NextResponse.json(
        { error: "Mitgliedschaft nicht gefunden." },
        { status: 404 },
      );
    }

    if (full.hasDocumentRequirements || full.fileCount > 0) {
      return new NextResponse(new Uint8Array(full.buffer), {
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": contentDispositionAttachment(full.filename),
          "Cache-Control": "private, no-store",
        },
      });
    }

    const workbook = await buildPlanEnrollmentsWorkbook(planId);
    if (!workbook) {
      return NextResponse.json(
        { error: "Mitgliedschaft nicht gefunden." },
        { status: 404 },
      );
    }

    return new NextResponse(new Uint8Array(workbook.buffer), {
      headers: {
        "Content-Type": XLSX_CONTENT_TYPE,
        "Content-Disposition": contentDispositionAttachment(workbook.filename),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Plan export failed", error);
    const message =
      error instanceof Error ? error.message : "Unbekannter Exportfehler.";
    return NextResponse.json(
      { error: `Export fehlgeschlagen: ${message}` },
      { status: 500 },
    );
  }
}
