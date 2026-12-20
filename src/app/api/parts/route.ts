import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const parts = await prisma.part.findMany({
      orderBy: { partNumber: "asc" },
    });
    return NextResponse.json({ parts });
  } catch (error) {
    console.error("GET /api/parts error:", error);
    return NextResponse.json({ error: "Failed to load parts" }, { status: 500 });
  }
}
