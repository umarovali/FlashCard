-- DropForeignKey
ALTER TABLE "Review" DROP CONSTRAINT "Review_cardId_fkey";

-- AlterTable
ALTER TABLE "Review" ALTER COLUMN "cardId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card"("id") ON DELETE SET NULL ON UPDATE CASCADE;
