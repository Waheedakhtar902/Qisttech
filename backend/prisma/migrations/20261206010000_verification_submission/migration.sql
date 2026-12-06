-- AlterTable
ALTER TABLE "students" ALTER COLUMN "university_id_url" DROP NOT NULL;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "verification_submitted_at" TIMESTAMP(3);
