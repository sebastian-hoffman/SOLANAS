-- AlterTable
ALTER TABLE "Expense" ADD COLUMN     "supplierId" TEXT;

-- AlterTable
ALTER TABLE "RecurringExpense" ADD COLUMN     "supplierId" TEXT;

-- CreateTable
CREATE TABLE "Supplier" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "taxId" TEXT,
    "category" "ExpenseCategory",
    "subcategory" TEXT,
    "currency" "Currency",
    "contactName" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "paymentInfo" TEXT,
    "notes" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Supplier_name_key" ON "Supplier"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Supplier_taxId_key" ON "Supplier"("taxId");

-- CreateIndex
CREATE INDEX "Expense_supplierId_issueDate_idx" ON "Expense"("supplierId", "issueDate");

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringExpense" ADD CONSTRAINT "RecurringExpense_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Datos: crear proveedores a partir de los nombres ya cargados en gastos y recurrentes,
-- con la categoría, tipo y moneda más usados, y vincularlos.
INSERT INTO "Supplier" ("id", "name", "category", "subcategory", "currency", "updatedAt")
SELECT 'sup_' || md5(lower(trim(p.name))), p.name, p.category, p.subcategory, p.currency, CURRENT_TIMESTAMP
FROM (
  SELECT DISTINCT ON (lower(trim(x.provider)))
    trim(x.provider) AS name, x.category, x.subcategory, x.currency
  FROM (
    SELECT "provider", "category", "subcategory", "currency" FROM "Expense" WHERE coalesce(trim("provider"), '') <> ''
    UNION ALL
    SELECT "provider", "category", "subcategory", "currency" FROM "RecurringExpense" WHERE coalesce(trim("provider"), '') <> ''
  ) x
  GROUP BY lower(trim(x.provider)), trim(x.provider), x.category, x.subcategory, x.currency
  ORDER BY lower(trim(x.provider)), count(*) DESC
) p
ON CONFLICT ("name") DO NOTHING;

UPDATE "Expense" e SET "supplierId" = s."id"
FROM "Supplier" s WHERE lower(trim(e."provider")) = lower(s."name") AND e."supplierId" IS NULL;

UPDATE "RecurringExpense" r SET "supplierId" = s."id"
FROM "Supplier" s WHERE lower(trim(r."provider")) = lower(s."name") AND r."supplierId" IS NULL;
