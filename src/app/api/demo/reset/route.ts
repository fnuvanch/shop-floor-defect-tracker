import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { seedDatabase } from "../../../../../prisma/seed";

export async function POST() {
  try {
    const result = await seedDatabase(prisma);
    return NextResponse.json({
      ok: true,
      summary: {
        workCenters: result.workCenters,
        parts: result.parts,
        defects: result.defects,
        alerts: result.alerts,
        webhooks: result.webhooks,
      },
    });
  } catch (error) {
    console.error("POST /api/demo/reset error:", error);
    return NextResponse.json(
      { error: "Failed to reset demo dataset" },
      { status: 500 }
    );
  }
}
