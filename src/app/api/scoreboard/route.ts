import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const eventId = Number(searchParams.get("eventId"));

  if (!eventId) {
    return NextResponse.json(
      { success: false, error: "eventId missing" },
      { status: 400 }
    );
  }

  const teams = await prisma.team.findMany({
    where: { quizEventId: eventId },
    orderBy: { score: "desc" },
  });

  return NextResponse.json({
    success: true,
    teams,
  });
}
