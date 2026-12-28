-- AlterTable
ALTER TABLE "User" ADD COLUMN     "rights" TEXT[];

-- CreateTable
CREATE TABLE "ListItem" (
    "id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "category" TEXT,
    "mr" TEXT NOT NULL,
    "hi" TEXT,
    "en" TEXT,
    "hiddenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ListItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UsageDay" (
    "day" DATE NOT NULL,
    "farmers" INTEGER NOT NULL,

    CONSTRAINT "UsageDay_pkey" PRIMARY KEY ("day")
);

-- Every admin there is so far is a main admin.
UPDATE "User" SET "rights" = ARRAY['TEAM'] WHERE "role" = 'ADMIN';

-- The names that were written in the app until now.
INSERT INTO "ListItem" ("id", "kind", "category", "mr", "hi", "en", "createdAt") VALUES
  (gen_random_uuid(), 'PRODUCT', 'FERTILIZER', 'युरिया', 'यूरिया', 'Urea', TIMESTAMP '2026-01-01' + 0 * INTERVAL '1 second'),
  (gen_random_uuid(), 'PRODUCT', 'FERTILIZER', 'DAP', 'DAP', 'DAP', TIMESTAMP '2026-01-01' + 1 * INTERVAL '1 second'),
  (gen_random_uuid(), 'PRODUCT', 'FERTILIZER', 'पोटॅश', 'पोटाश', 'Potash', TIMESTAMP '2026-01-01' + 2 * INTERVAL '1 second'),
  (gen_random_uuid(), 'PRODUCT', 'FERTILIZER', '10:26:26', '10:26:26', '10:26:26', TIMESTAMP '2026-01-01' + 3 * INTERVAL '1 second'),
  (gen_random_uuid(), 'PRODUCT', 'FERTILIZER', '12:32:16', '12:32:16', '12:32:16', TIMESTAMP '2026-01-01' + 4 * INTERVAL '1 second'),
  (gen_random_uuid(), 'PRODUCT', 'FERTILIZER', '19:19:19', '19:19:19', '19:19:19', TIMESTAMP '2026-01-01' + 5 * INTERVAL '1 second'),
  (gen_random_uuid(), 'PRODUCT', 'SEED', 'कांदा बी', 'प्याज का बीज', 'Onion seed', TIMESTAMP '2026-01-01' + 6 * INTERVAL '1 second'),
  (gen_random_uuid(), 'PRODUCT', 'SEED', 'सोयाबीन बियाणे', 'सोयाबीन बीज', 'Soybean seed', TIMESTAMP '2026-01-01' + 7 * INTERVAL '1 second'),
  (gen_random_uuid(), 'PRODUCT', 'SEED', 'मका बियाणे', 'मक्का बीज', 'Maize seed', TIMESTAMP '2026-01-01' + 8 * INTERVAL '1 second'),
  (gen_random_uuid(), 'PRODUCT', 'SEED', 'गहू बियाणे', 'गेहूं बीज', 'Wheat seed', TIMESTAMP '2026-01-01' + 9 * INTERVAL '1 second'),
  (gen_random_uuid(), 'PRODUCT', 'EQUIPMENT', 'ठिबक पाईप', 'ड्रिप पाइप', 'Drip pipe', TIMESTAMP '2026-01-01' + 10 * INTERVAL '1 second'),
  (gen_random_uuid(), 'PRODUCT', 'EQUIPMENT', 'पाईप', 'पाइप', 'Pipe', TIMESTAMP '2026-01-01' + 11 * INTERVAL '1 second'),
  (gen_random_uuid(), 'PRODUCT', 'EQUIPMENT', 'फवारणी पंप', 'स्प्रे पंप', 'Spray pump', TIMESTAMP '2026-01-01' + 12 * INTERVAL '1 second'),
  (gen_random_uuid(), 'PRODUCT', 'EQUIPMENT', 'दोरी', 'रस्सी', 'Rope', TIMESTAMP '2026-01-01' + 13 * INTERVAL '1 second');
