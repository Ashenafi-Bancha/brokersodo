-- CreateTable
CREATE TABLE "GovOffice" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameAm" TEXT,
    "category" TEXT NOT NULL,
    "descriptionEn" TEXT NOT NULL DEFAULT '',
    "descriptionAm" TEXT,
    "phones" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "email" TEXT,
    "website" TEXT,
    "addressEn" TEXT,
    "addressAm" TEXT,
    "areaId" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "hours" JSONB NOT NULL DEFAULT '[]',
    "hoursNoteEn" TEXT,
    "hoursNoteAm" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GovOffice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GovService" (
    "id" TEXT NOT NULL,
    "officeId" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameAm" TEXT,
    "requirements" TEXT,
    "fee" TEXT,
    "duration" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "GovService_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GovOfficeReport" (
    "id" TEXT NOT NULL,
    "officeId" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "name" TEXT,
    "phone" TEXT,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GovOfficeReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GovOffice_slug_key" ON "GovOffice"("slug");

-- CreateIndex
CREATE INDEX "GovOffice_isActive_category_idx" ON "GovOffice"("isActive", "category");

-- CreateIndex
CREATE INDEX "GovOffice_areaId_isActive_idx" ON "GovOffice"("areaId", "isActive");

-- CreateIndex
CREATE INDEX "GovService_officeId_sortOrder_idx" ON "GovService"("officeId", "sortOrder");

-- CreateIndex
CREATE INDEX "GovOfficeReport_resolved_createdAt_idx" ON "GovOfficeReport"("resolved", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "GovOffice" ADD CONSTRAINT "GovOffice_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "Area"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GovService" ADD CONSTRAINT "GovService_officeId_fkey" FOREIGN KEY ("officeId") REFERENCES "GovOffice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GovOfficeReport" ADD CONSTRAINT "GovOfficeReport_officeId_fkey" FOREIGN KEY ("officeId") REFERENCES "GovOffice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

