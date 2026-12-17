-- CreateEnum
CREATE TYPE "Currency" AS ENUM ('UYU', 'USD', 'ARS');

-- CreateEnum
CREATE TYPE "ExpenseCategory" AS ENUM ('SERVICIO', 'MANTENIMIENTO', 'LIMPIEZA', 'IMPUESTO', 'EQUIPAMIENTO', 'OTRO');

-- CreateEnum
CREATE TYPE "ExpenseStatus" AS ENUM ('PENDIENTE', 'PAGADO');

-- CreateEnum
CREATE TYPE "BookingSource" AS ENUM ('AIRBNB', 'BOOKING', 'DIRECTA', 'BLOQUEO');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('CONFIRMADA', 'CANCELADA');

-- AlterTable
ALTER TABLE "House" ADD COLUMN     "areaTips" TEXT,
ADD COLUMN     "icalExportToken" TEXT NOT NULL DEFAULT md5(random()::text || clock_timestamp()::text),
ADD COLUMN     "icalLastError" TEXT,
ADD COLUMN     "icalLastSync" TIMESTAMP(3),
ADD COLUMN     "mapsUrl" TEXT,
ADD COLUMN     "publicVisible" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "HousePhoto" (
    "id" TEXT NOT NULL,
    "houseId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "caption" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HousePhoto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Expense" (
    "id" TEXT NOT NULL,
    "houseId" TEXT,
    "category" "ExpenseCategory" NOT NULL,
    "subcategory" TEXT,
    "provider" TEXT,
    "description" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "currency" "Currency" NOT NULL,
    "perUsd" DECIMAL(18,6) NOT NULL,
    "amountUsd" DECIMAL(14,2) NOT NULL,
    "issueDate" DATE NOT NULL,
    "dueDate" DATE,
    "paidAt" DATE,
    "status" "ExpenseStatus" NOT NULL DEFAULT 'PENDIENTE',
    "invoiceKey" TEXT,
    "invoiceContentType" TEXT,
    "invoiceName" TEXT,
    "extracted" JSONB,
    "recurringId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecurringExpense" (
    "id" TEXT NOT NULL,
    "houseId" TEXT,
    "category" "ExpenseCategory" NOT NULL,
    "subcategory" TEXT,
    "provider" TEXT,
    "description" TEXT NOT NULL,
    "estimatedAmount" DECIMAL(14,2),
    "currency" "Currency" NOT NULL,
    "frequencyMonths" INTEGER NOT NULL DEFAULT 1,
    "nextDueDate" DATE NOT NULL,
    "reminderDays" INTEGER NOT NULL DEFAULT 3,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecurringExpense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExchangeRate" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "currency" "Currency" NOT NULL,
    "perUsd" DECIMAL(18,6) NOT NULL,
    "source" TEXT NOT NULL,

    CONSTRAINT "ExchangeRate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Booking" (
    "id" TEXT NOT NULL,
    "houseId" TEXT NOT NULL,
    "source" "BookingSource" NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'CONFIRMADA',
    "externalUid" TEXT,
    "checkIn" DATE NOT NULL,
    "checkOut" DATE NOT NULL,
    "guestName" TEXT,
    "guestPhone" TEXT,
    "guestEmail" TEXT,
    "guests" INTEGER,
    "amount" DECIMAL(14,2),
    "currency" "Currency",
    "amountUsd" DECIMAL(14,2),
    "notes" TEXT,
    "accessCode" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HousePhoto_houseId_order_idx" ON "HousePhoto"("houseId", "order");

-- CreateIndex
CREATE INDEX "Expense_issueDate_idx" ON "Expense"("issueDate");

-- CreateIndex
CREATE INDEX "Expense_houseId_issueDate_idx" ON "Expense"("houseId", "issueDate");

-- CreateIndex
CREATE INDEX "Expense_status_dueDate_idx" ON "Expense"("status", "dueDate");

-- CreateIndex
CREATE INDEX "RecurringExpense_active_nextDueDate_idx" ON "RecurringExpense"("active", "nextDueDate");

-- CreateIndex
CREATE UNIQUE INDEX "ExchangeRate_date_currency_key" ON "ExchangeRate"("date", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "Booking_accessCode_key" ON "Booking"("accessCode");

-- CreateIndex
CREATE INDEX "Booking_houseId_checkIn_idx" ON "Booking"("houseId", "checkIn");

-- CreateIndex
CREATE INDEX "Booking_checkIn_checkOut_idx" ON "Booking"("checkIn", "checkOut");

-- CreateIndex
CREATE UNIQUE INDEX "Booking_houseId_source_externalUid_key" ON "Booking"("houseId", "source", "externalUid");

-- CreateIndex
CREATE UNIQUE INDEX "House_icalExportToken_key" ON "House"("icalExportToken");

-- AddForeignKey
ALTER TABLE "HousePhoto" ADD CONSTRAINT "HousePhoto_houseId_fkey" FOREIGN KEY ("houseId") REFERENCES "House"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_houseId_fkey" FOREIGN KEY ("houseId") REFERENCES "House"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_recurringId_fkey" FOREIGN KEY ("recurringId") REFERENCES "RecurringExpense"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringExpense" ADD CONSTRAINT "RecurringExpense_houseId_fkey" FOREIGN KEY ("houseId") REFERENCES "House"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_houseId_fkey" FOREIGN KEY ("houseId") REFERENCES "House"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- El valor por defecto solo sirve para completar las casas existentes; Prisma genera el token en adelante.
ALTER TABLE "House" ALTER COLUMN "icalExportToken" DROP DEFAULT;
