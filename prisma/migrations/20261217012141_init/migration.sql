-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'GASTOS', 'OPERACIONES', 'INVERSOR', 'HUESPED');

-- CreateEnum
CREATE TYPE "HouseStatus" AS ENUM ('EN_CONSTRUCCION', 'EN_ALQUILER', 'INACTIVA');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "phone" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "House" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "status" "HouseStatus" NOT NULL DEFAULT 'EN_CONSTRUCCION',
    "lot" TEXT,
    "address" TEXT,
    "bedrooms" INTEGER,
    "bathrooms" INTEGER,
    "maxGuests" INTEGER,
    "description" TEXT,
    "checkInTime" TEXT,
    "checkOutTime" TEXT,
    "wifiName" TEXT,
    "wifiPassword" TEXT,
    "houseRules" TEXT,
    "arrivalInfo" TEXT,
    "whatsapp" TEXT,
    "airbnbIcalUrl" TEXT,
    "bookingIcalUrl" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "House_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HouseInvestor" (
    "houseId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "share" DECIMAL(5,2),

    CONSTRAINT "HouseInvestor_pkey" PRIMARY KEY ("houseId","userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "House_slug_key" ON "House"("slug");

-- AddForeignKey
ALTER TABLE "HouseInvestor" ADD CONSTRAINT "HouseInvestor_houseId_fkey" FOREIGN KEY ("houseId") REFERENCES "House"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HouseInvestor" ADD CONSTRAINT "HouseInvestor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
