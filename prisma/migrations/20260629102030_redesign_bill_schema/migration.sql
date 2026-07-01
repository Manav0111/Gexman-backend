/*
  Warnings:

  - You are about to drop the column `categoryId` on the `approval_matrix` table. All the data in the column will be lost.
  - You are about to drop the column `amount` on the `bills` table. All the data in the column will be lost.
  - You are about to drop the column `categoryId` on the `bills` table. All the data in the column will be lost.
  - You are about to drop the `expense_categories` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[urgency,approverId]` on the table `approval_matrix` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `urgency` to the `approval_matrix` table without a default value. This is not possible if the table is not empty.
  - Added the required column `categoryGroupId` to the `bills` table without a default value. This is not possible if the table is not empty.
  - Added the required column `company` to the `bills` table without a default value. This is not possible if the table is not empty.
  - Added the required column `expenseTypeId` to the `bills` table without a default value. This is not possible if the table is not empty.
  - Added the required column `gstAmount` to the `bills` table without a default value. This is not possible if the table is not empty.
  - Added the required column `invoiceDate` to the `bills` table without a default value. This is not possible if the table is not empty.
  - Added the required column `month` to the `bills` table without a default value. This is not possible if the table is not empty.
  - Added the required column `taxableValue` to the `bills` table without a default value. This is not possible if the table is not empty.
  - Added the required column `total` to the `bills` table without a default value. This is not possible if the table is not empty.
  - Added the required column `vendorName` to the `bills` table without a default value. This is not possible if the table is not empty.
  - Added the required column `locationType` to the `kitchens` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "Company" AS ENUM ('GSG', 'GSP', 'GSC');

-- CreateEnum
CREATE TYPE "Urgency" AS ENUM ('NORMAL', 'URGENT');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'COMPLETED');

-- CreateEnum
CREATE TYPE "LocationType" AS ENUM ('GSG', 'EXTERNAL');

-- DropForeignKey
ALTER TABLE "approval_matrix" DROP CONSTRAINT "approval_matrix_categoryId_fkey";

-- DropForeignKey
ALTER TABLE "bills" DROP CONSTRAINT "bills_categoryId_fkey";

-- DropForeignKey
ALTER TABLE "expense_categories" DROP CONSTRAINT "expense_categories_organisationId_fkey";

-- DropIndex
DROP INDEX "approval_matrix_categoryId_approverId_key";

-- AlterTable
ALTER TABLE "approval_matrix" DROP COLUMN "categoryId",
ADD COLUMN     "urgency" "Urgency" NOT NULL;

-- AlterTable
ALTER TABLE "bills" DROP COLUMN "amount",
DROP COLUMN "categoryId",
ADD COLUMN     "adjustmentAmount" DECIMAL(10,2),
ADD COLUMN     "adjustmentReason" TEXT,
ADD COLUMN     "approvedById" TEXT,
ADD COLUMN     "categoryGroupId" TEXT NOT NULL,
ADD COLUMN     "company" "Company" NOT NULL,
ADD COLUMN     "expenseTypeId" TEXT NOT NULL,
ADD COLUMN     "gstAmount" DECIMAL(10,2) NOT NULL,
ADD COLUMN     "invoiceDate" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "invoiceNumber" TEXT,
ADD COLUMN     "month" TEXT NOT NULL,
ADD COLUMN     "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "taxableValue" DECIMAL(10,2) NOT NULL,
ADD COLUMN     "total" DECIMAL(10,2) NOT NULL,
ADD COLUMN     "urgency" "Urgency" NOT NULL DEFAULT 'NORMAL',
ADD COLUMN     "vendorName" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "kitchens" ADD COLUMN     "locationType" "LocationType" NOT NULL;

-- DropTable
DROP TABLE "expense_categories";

-- CreateTable
CREATE TABLE "expense_category_groups" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expense_category_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_types" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expense_types_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "approval_matrix_urgency_approverId_key" ON "approval_matrix"("urgency", "approverId");

-- AddForeignKey
ALTER TABLE "expense_category_groups" ADD CONSTRAINT "expense_category_groups_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_types" ADD CONSTRAINT "expense_types_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_types" ADD CONSTRAINT "expense_types_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "expense_category_groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bills" ADD CONSTRAINT "bills_categoryGroupId_fkey" FOREIGN KEY ("categoryGroupId") REFERENCES "expense_category_groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bills" ADD CONSTRAINT "bills_expenseTypeId_fkey" FOREIGN KEY ("expenseTypeId") REFERENCES "expense_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bills" ADD CONSTRAINT "bills_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
