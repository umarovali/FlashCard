-- CreateTable
CREATE TABLE "TtsAudio" (
    "key" TEXT NOT NULL,
    "accent" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "audio" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TtsAudio_pkey" PRIMARY KEY ("key")
);
