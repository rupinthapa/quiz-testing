-- CreateTable
CREATE TABLE "EventState" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "currentRoundId" INTEGER,
    "currentQuestionId" INTEGER,
    "isAnswerRevealed" BOOLEAN NOT NULL DEFAULT false,
    "isFiftyUsed" BOOLEAN NOT NULL DEFAULT false,
    "timerDeadline" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EventState_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EventState_eventId_key" ON "EventState"("eventId");

-- AddForeignKey
ALTER TABLE "EventState" ADD CONSTRAINT "EventState_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "QuizEvent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
