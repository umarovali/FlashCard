-- «Спрашивать в обе стороны» → направление вопросов
ALTER TABLE "QuizResult" ADD COLUMN "direction" TEXT NOT NULL DEFAULT 'forward';
UPDATE "QuizResult" SET "direction" = 'mixed' WHERE "bothWays";
ALTER TABLE "QuizResult" DROP COLUMN "bothWays";
