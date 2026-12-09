-- AlterTable
ALTER TABLE "Inquiry" ADD COLUMN     "email" TEXT;

-- AlterTable
ALTER TABLE "PropertySubmission" ADD COLUMN     "email" TEXT;

-- AlterTable
ALTER TABLE "WantedRequest" ADD COLUMN     "email" TEXT;

-- AlterTable
ALTER TABLE "SiteSettings" ADD COLUMN     "alertEmails" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "JobPost" ADD COLUMN     "contactEmail" TEXT;

-- AlterTable
ALTER TABLE "JobApplication" ADD COLUMN     "email" TEXT;

-- AlterTable
ALTER TABLE "JobSeeker" ADD COLUMN     "email" TEXT;

-- AlterTable
ALTER TABLE "TalentRequest" ADD COLUMN     "email" TEXT;

-- AlterTable
ALTER TABLE "Tutor" ADD COLUMN     "email" TEXT;

-- AlterTable
ALTER TABLE "TutorRequest" ADD COLUMN     "email" TEXT;

-- AlterTable
ALTER TABLE "Member" ADD COLUMN     "email" TEXT;

-- AlterTable
ALTER TABLE "WantedResponse" ADD COLUMN     "email" TEXT;

-- AlterTable
ALTER TABLE "Store" ADD COLUMN     "email" TEXT;

-- AlterTable
ALTER TABLE "GovOfficeReport" ADD COLUMN     "email" TEXT;

