-- Phase 2: homepage sections, banners and festival greetings. Additive only: new tables and foreign keys.

-- CreateEnum
CREATE TYPE "PublishStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "BannerCategory" AS ENUM ('HOMEPAGE_HERO', 'FESTIVAL', 'PROMOTIONAL', 'COLLECTION', 'NEW_ARRIVAL', 'SPECIAL_OCCASION');

-- CreateEnum
CREATE TYPE "BannerAlignment" AS ENUM ('LEFT', 'CENTER', 'RIGHT');

-- CreateEnum
CREATE TYPE "BannerPosition" AS ENUM ('TOP', 'CENTER', 'BOTTOM');

-- CreateEnum
CREATE TYPE "BannerGradient" AS ENUM ('NONE', 'BOTTOM', 'LEFT');

-- CreateEnum
CREATE TYPE "HomepageSectionKey" AS ENUM ('ABOUT', 'WORKSHOP', 'TRENDING', 'PRIVATE_VIEWING', 'VALUES', 'SHOWROOM');

-- CreateTable
CREATE TABLE "Banner" (
    "id" TEXT NOT NULL,
    "internalName" TEXT NOT NULL,
    "category" "BannerCategory" NOT NULL DEFAULT 'PROMOTIONAL',
    "status" "PublishStatus" NOT NULL DEFAULT 'DRAFT',
    "eyebrow" TEXT,
    "heading" TEXT NOT NULL,
    "subheading" TEXT,
    "message" TEXT,
    "ctaLabel" TEXT,
    "ctaUrl" TEXT,
    "backgroundMediaId" TEXT,
    "textColor" TEXT NOT NULL DEFAULT '#FFFFFF',
    "backgroundColor" TEXT NOT NULL DEFAULT '#1A1A1A',
    "headingSize" INTEGER NOT NULL DEFAULT 48,
    "subheadingSize" INTEGER NOT NULL DEFAULT 18,
    "fontWeight" INTEGER NOT NULL DEFAULT 600,
    "alignment" "BannerAlignment" NOT NULL DEFAULT 'CENTER',
    "verticalPosition" "BannerPosition" NOT NULL DEFAULT 'CENTER',
    "overlayColor" TEXT NOT NULL DEFAULT '#000000',
    "overlayOpacity" INTEGER NOT NULL DEFAULT 35,
    "gradient" "BannerGradient" NOT NULL DEFAULT 'NONE',
    "heightDesktop" INTEGER NOT NULL DEFAULT 520,
    "heightMobile" INTEGER NOT NULL DEFAULT 420,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Banner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Festival" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "headline" TEXT NOT NULL,
    "subheading" TEXT,
    "greeting" TEXT,
    "ctaLabel" TEXT,
    "ctaUrl" TEXT,
    "status" "PublishStatus" NOT NULL DEFAULT 'DRAFT',
    "backgroundMediaId" TEXT,
    "textColor" TEXT NOT NULL DEFAULT '#FFFFFF',
    "backgroundColor" TEXT NOT NULL DEFAULT '#1A1A1A',
    "overlayOpacity" INTEGER NOT NULL DEFAULT 35,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Festival_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HomepageSection" (
    "id" TEXT NOT NULL,
    "key" "HomepageSectionKey" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "eyebrow" TEXT,
    "heading" TEXT,
    "body" TEXT,
    "ctaLabel" TEXT,
    "ctaUrl" TEXT,
    "mediaId" TEXT,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HomepageSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HomepageItem" (
    "id" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "label" TEXT,
    "title" TEXT,
    "caption" TEXT,
    "imagePath" TEXT,
    "mediaId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HomepageItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Banner_status_priority_idx" ON "Banner"("status", "priority");

-- CreateIndex
CREATE INDEX "Banner_category_idx" ON "Banner"("category");

-- CreateIndex
CREATE INDEX "Festival_status_startsAt_endsAt_idx" ON "Festival"("status", "startsAt", "endsAt");

-- CreateIndex
CREATE UNIQUE INDEX "HomepageSection_key_key" ON "HomepageSection"("key");

-- CreateIndex
CREATE INDEX "HomepageItem_sectionId_displayOrder_idx" ON "HomepageItem"("sectionId", "displayOrder");

-- AddForeignKey
ALTER TABLE "Banner" ADD CONSTRAINT "Banner_backgroundMediaId_fkey" FOREIGN KEY ("backgroundMediaId") REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Festival" ADD CONSTRAINT "Festival_backgroundMediaId_fkey" FOREIGN KEY ("backgroundMediaId") REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HomepageSection" ADD CONSTRAINT "HomepageSection_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HomepageItem" ADD CONSTRAINT "HomepageItem_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "HomepageSection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HomepageItem" ADD CONSTRAINT "HomepageItem_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

