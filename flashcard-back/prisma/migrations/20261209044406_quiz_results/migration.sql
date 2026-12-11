-- CreateTable
CREATE TABLE "QuizResult" (
    "id" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "bothWays" BOOLEAN NOT NULL DEFAULT false,
    "lang" TEXT NOT NULL,
    "total" INTEGER NOT NULL,
    "score" INTEGER NOT NULL,
    "items" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,

    CONSTRAINT "QuizResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "QuizResult_userId_createdAt_idx" ON "QuizResult"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "QuizResult" ADD CONSTRAINT "QuizResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
