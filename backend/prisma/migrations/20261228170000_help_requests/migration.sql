-- CreateTable
CREATE TABLE "HelpRequest" (
    "id" UUID NOT NULL,
    "farmerId" UUID NOT NULL,
    "topic" TEXT NOT NULL,
    "text" TEXT,
    "answer" TEXT,
    "doneAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HelpRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HelpRequest_farmerId_idx" ON "HelpRequest"("farmerId");

-- CreateIndex
CREATE INDEX "HelpRequest_doneAt_createdAt_idx" ON "HelpRequest"("doneAt", "createdAt");

-- AddForeignKey
ALTER TABLE "HelpRequest" ADD CONSTRAINT "HelpRequest_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
