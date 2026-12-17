import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { supplierOptions } from "@/lib/suppliers";
import { toDayString, today } from "@/lib/dates";
import { invoiceAiEnabled } from "@/lib/invoice-ai";
import { PageHeader } from "@/components/ui";
import { ExpenseForm } from "../expense-form";
import { analyzeInvoice, saveExpense } from "../actions";

export const metadata: Metadata = { title: "Cargar gasto" };

export default async function NuevoGastoPage({ searchParams }: PageProps<"/panel/gastos/nuevo">) {
  await requirePermission("expenses:write");
  const { recurrente, casa, proveedor } = await searchParams;
  const houses = await db.house.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });

  let initial: Record<string, string> = {
    issueDate: toDayString(today()),
    currency: "UYU",
    category: "SERVICIO",
    status: "PENDIENTE",
    houseId: typeof casa === "string" ? casa : "",
  };
  if (typeof proveedor === "string") {
    const p = await db.supplier.findUnique({ where: { id: proveedor } });
    if (p) {
      initial = {
        ...initial,
        provider: p.name,
        ...(p.category ? { category: p.category } : {}),
        ...(p.subcategory ? { subcategory: p.subcategory } : {}),
        ...(p.currency ? { currency: p.currency } : {}),
      };
    }
  }
  if (typeof recurrente === "string") {
    const r = await db.recurringExpense.findUnique({ where: { id: recurrente } });
    if (r) {
      initial = {
        ...initial,
        recurringId: r.id,
        houseId: r.houseId ?? "",
        category: r.category,
        subcategory: r.subcategory ?? "",
        provider: r.provider ?? "",
        description: r.description,
        amount: r.estimatedAmount?.toString() ?? "",
        currency: r.currency,
        dueDate: toDayString(r.nextDueDate),
      };
    }
  }

  return (
    <>
      <PageHeader title="Cargar gasto" description={initial.recurringId ? "Desde un gasto recurrente" : undefined} />
      <ExpenseForm
        action={saveExpense.bind(null, null)}
        analyze={analyzeInvoice}
        initial={initial}
        houses={houses}
        suppliers={await supplierOptions()}
        isNew
        aiEnabled={invoiceAiEnabled()}
      />
    </>
  );
}
