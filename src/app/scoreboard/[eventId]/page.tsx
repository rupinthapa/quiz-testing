import ScoreboardClient from "./ScoreboardClient";
import { prisma } from "@/lib/prisma";

export default async function ScoreboardPage({ params }: any) {
  const eventId = Number(params.eventId);

  if (!eventId) {
    return <div>Invalid event id</div>;
  }

  const teams = await prisma.team.findMany({
    where: { quizEventId: eventId },
    orderBy: { score: "desc" },
  });

  return <ScoreboardClient eventId={eventId} initialTeams={teams} />;
}
