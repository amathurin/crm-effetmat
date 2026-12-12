-- AlterTable
ALTER TABLE "Package" ADD COLUMN "isOnline" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN "meetUrl" TEXT;
