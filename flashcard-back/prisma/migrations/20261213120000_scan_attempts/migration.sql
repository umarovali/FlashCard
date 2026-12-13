-- Повторы скана при сбоях связи с ИИ: сколько было попыток и техническая причина неудачи
ALTER TABLE "Scan" ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Scan" ADD COLUMN "errorDetail" TEXT;
