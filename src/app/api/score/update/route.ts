import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const { eventId, roundId, teamId, delta } = body as {
      eventId?: number | string;
      roundId?: number | string;
      teamId?: number | string;
      delta?: number;
    };

    // Validate required fields
    if (
      eventId === undefined ||
      roundId === undefined ||
      teamId === undefined ||
      delta === undefined
    ) {
      return NextResponse.json(
        { success: false, error: "Missing eventId, roundId, teamId or delta" },
        { status: 400 }
      );
    }

    const eId = Number(eventId);
    const rId = Number(roundId);
    const tId = Number(teamId);
    const d = Number(delta);

    if ([eId, rId, tId, d].some((n) => Number.isNaN(n))) {
      return NextResponse.json(
        { success: false, error: "Invalid numeric values" },
        { status: 400 }
      );
    }

    // ---- UPDATE TOTAL TEAM SCORE ----
    await prisma.team.update({
      where: { id: tId },
      data: {
        score: { increment: d },
      },
    });

    // ---- UPDATE ROUND SCORE TABLE ----
    const existing = await prisma.roundScore.findFirst({
      where: {
        quizEventId: eId,
        roundId: rId,
        teamId: tId,
      },
    });

    if (existing) {
      await prisma.roundScore.update({
        where: { id: existing.id },
        data: { score: { increment: d } },
      });
    } else {
      await prisma.roundScore.create({
        data: {
          quizEventId: eId,
          roundId: rId,
          teamId: tId,
          score: d,
        },
      });
    }

    // ---- RETURN UPDATED SCOREBOARD ----
    const teams = await prisma.team.findMany({
      where: { quizEventId: eId },
      orderBy: { score: "desc" },
    });

    const roundScores = await prisma.roundScore.findMany({
      where: { quizEventId: eId, roundId: rId },
    });

    return NextResponse.json({
      success: true,
      teams,
      roundScores,
    });
  } catch (err) {
    console.error("Score update API error:", err);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
