-- Словарные статьи для «Подробнее»
CREATE TABLE "WordEntry" (
    "id" TEXT NOT NULL,
    "word" TEXT NOT NULL,
    "lang" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WordEntry_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WordEntry_word_lang_key" ON "WordEntry"("word", "lang");
