"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { CATEGORIES } from "@/lib/expenses";
import { normalizeTaxId } from "@/lib/suppliers";
import type { Currency, ExpenseCategory } from "@/generated/prisma/enums";

export type SupplierState = { error?: string; ok?: string; values?: Record<string, string> } | undefined;

const opt = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v));

const schema = z.object({
  name: z.string().trim().min(1, "Poné el nombre del proveedor"),
  taxId: opt,
  category: z.union([z.literal(""), z.enum(CATEGORIES as [ExpenseCategory, ...ExpenseCategory[]])]),
  subcategory: opt,
  currency: z.enum(["", "UYU", "USD", "ARS"]),
  contactName: opt,
  phone: opt,
  email: z.union([z.literal(""), z.email("Email inválido")]),
  paymentInfo: opt,
  notes: opt,
});

const FIELDS = Object.keys(schema.shape);

export async function saveSupplier(id: string | null, _prev: SupplierState, formData: FormData): Promise<SupplierState> {
  await requirePermission("expenses:write");
  const values = Object.fromEntries(FIELDS.map((f) => [f, String(formData.get(f) ?? "")]));
  const parsed = schema.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos inválidos", values };
  const d = parsed.data;
  const taxId = normalizeTaxId(d.taxId);

  const sameName = await db.supplier.findFirst({
    where: { name: { equals: d.name, mode: "insensitive" }, ...(id ? { NOT: { id } } : {}) },
  });
  if (sameName) return { error: `Ya existe un proveedor llamado "${sameName.name}"`, values };
  if (taxId) {
    const sameTax = await db.supplier.findFirst({ where: { taxId, ...(id ? { NOT: { id } } : {}) } });
    if (sameTax) return { error: `Ese RUT ya está cargado en "${sameTax.name}"`, values };
  }

  const data = {
    name: d.name,
    taxId,
    category: (d.category || null) as ExpenseCategory | null,
    subcategory: d.subcategory,
    currency: (d.currency || null) as Currency | null,
    contactName: d.contactName,
    phone: d.phone,
    email: d.email || null,
    paymentInfo: d.paymentInfo,
    notes: d.notes,
  };

  if (id) {
    const before = await db.supplier.findUniqueOrThrow({ where: { id } });
    await db.supplier.update({ where: { id }, data });
    // Mantener el nombre visible en gastos y recurrentes si se renombró.
    if (before.name !== d.name) {
      await db.expense.updateMany({ where: { supplierId: id }, data: { provider: d.name } });
      await db.recurringExpense.updateMany({ where: { supplierId: id }, data: { provider: d.name } });
    }
    revalidatePath("/panel/proveedores");
    return { ok: "Cambios guardados", values };
  }
  const created = await db.supplier.create({ data });
  revalidatePath("/panel/proveedores");
  redirect(`/panel/proveedores/${created.id}`);
}

export async function toggleSupplier(id: string, active: boolean) {
  await requirePermission("expenses:write");
  await db.supplier.update({ where: { id }, data: { active } });
  revalidatePath("/panel/proveedores");
}

/** Une un proveedor duplicado dentro de otro: pasa sus gastos y recurrentes y lo borra. */
export async function mergeSupplier(id: string, formData: FormData) {
  await requirePermission("expenses:write");
  const target = String(formData.get("targetId") ?? "");
  if (!target || target === id) return;
  const dest = await db.supplier.findUnique({ where: { id: target } });
  if (!dest) return;
  const src = await db.supplier.findUniqueOrThrow({ where: { id } });
  await db.$transaction([
    db.expense.updateMany({ where: { supplierId: id }, data: { supplierId: dest.id, provider: dest.name } }),
    db.recurringExpense.updateMany({ where: { supplierId: id }, data: { supplierId: dest.id, provider: dest.name } }),
    db.supplier.delete({ where: { id } }),
    ...(src.taxId && !dest.taxId ? [db.supplier.update({ where: { id: dest.id }, data: { taxId: src.taxId } })] : []),
  ]);
  revalidatePath("/panel/proveedores");
  redirect(`/panel/proveedores/${dest.id}`);
}

export async function deleteSupplier(id: string) {
  await requirePermission("expenses:write");
  const used = await db.expense.count({ where: { supplierId: id } });
  if (used > 0) return;
  await db.supplier.delete({ where: { id } });
  revalidatePath("/panel/proveedores");
  redirect("/panel/proveedores");
}
