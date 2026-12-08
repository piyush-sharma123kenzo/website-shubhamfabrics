-- Media Library. The Cloudinary-based MediaAsset table was never used (0 rows), so it is reshaped.
-- Guard: stop instead of failing halfway if any media rows exist.
DO $$
BEGIN
  IF (SELECT count(*) FROM "MediaAsset") > 0 THEN
    RAISE EXCEPTION 'MediaAsset has rows; migrate them before running 20261208140000_media_library';
  END IF;
END $$;

-- CreateEnum
CREATE TYPE "MediaCategory" AS ENUM ('GENERAL', 'BACKGROUND', 'PRODUCT', 'COLLECTION', 'FESTIVAL', 'PROMOTIONAL', 'GALLERY');

-- DropIndex
DROP INDEX "MediaAsset_publicId_key";

-- DropIndex
DROP INDEX "MediaAsset_folder_idx";

-- AlterTable
ALTER TABLE "MediaAsset" DROP COLUMN "bytes",
DROP COLUMN "folder",
DROP COLUMN "format",
DROP COLUMN "publicId",
DROP COLUMN "secureUrl",
ADD COLUMN     "category" "MediaCategory" NOT NULL DEFAULT 'GENERAL',
ADD COLUMN     "description" TEXT,
ADD COLUMN     "fileSize" INTEGER NOT NULL,
ADD COLUMN     "imageData" BYTEA NOT NULL,
ADD COLUMN     "imageName" TEXT NOT NULL,
ADD COLUMN     "mimeType" TEXT NOT NULL,
ADD COLUMN     "sha256" TEXT NOT NULL,
ADD COLUMN     "thumbData" BYTEA NOT NULL,
ADD COLUMN     "title" TEXT,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1,
ALTER COLUMN "width" SET NOT NULL,
ALTER COLUMN "height" SET NOT NULL;

-- DropEnum
DROP TYPE "MediaFolder";

-- CreateIndex
CREATE UNIQUE INDEX "MediaAsset_sha256_key" ON "MediaAsset"("sha256");

-- CreateIndex
CREATE INDEX "MediaAsset_category_createdAt_idx" ON "MediaAsset"("category", "createdAt");

-- CreateIndex
CREATE INDEX "MediaAsset_deletedAt_idx" ON "MediaAsset"("deletedAt");

