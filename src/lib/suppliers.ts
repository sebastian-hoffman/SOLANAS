import "server-only";
import { db } from "@/lib/db";
import type { Currency, ExpenseCategory } from "@/generated/prisma/enums";

/** RUT / CUIT / CI sin puntos, guiones ni espacios, para comparar. */
export function normalizeTaxId(v: string | null | undefined) {
  const s = (v ?? "").replace(/[^0-9a-zA-Z]/g, "").toUpperCase();
  return s || null;
}

/** Busca un proveedor por RUT (si viene) o por nombre, sin distinguir mayúsculas. */
export async function findSupplier(name: string | null | undefined, taxId?: string | null) {
  const tax = normalizeTaxId(taxId);
  if (tax) {
    const byTax = await db.supplier.findUnique({ where: { taxId: tax } });
    if (byTax) return byTax;
  }
  const n = name?.trim();
  if (!n) return null;
  return db.supplier.findFirst({ where: { name: { equals: n, mode: "insensitive" } } });
}

/**
 * Devuelve el proveedor para un gasto: el existente o uno nuevo creado con los datos del gasto.
 * Así cargar un gasto con un proveedor nuevo lo da de alta sin pasos extra.
 */
export async function resolveSupplier(
  name: string | null | undefined,
  defaults: { taxId?: string | null; category?: ExpenseCategory; subcategory?: string | null; currency?: Currency },
) {
  const existing = await findSupplier(name, defaults.taxId);
  if (existing) {
    // Completar el RUT si lo conocemos ahora y no estaba cargado.
    const tax = normalizeTaxId(defaults.taxId);
    if (tax && !existing.taxId && !(await db.supplier.findUnique({ where: { taxId: tax } }))) {
      return db.supplier.update({ where: { id: existing.id }, data: { taxId: tax } });
    }
    return existing;
  }
  const n = name?.trim();
  if (!n) return null;
  const tax = normalizeTaxId(defaults.taxId);
  return db.supplier.create({
    data: {
      name: n,
      taxId: tax && !(await db.supplier.findUnique({ where: { taxId: tax } })) ? tax : null,
      category: defaults.category ?? null,
      subcategory: defaults.subcategory ?? null,
      currency: defaults.currency ?? null,
    },
  });
}

/** Lista liviana para autocompletar en formularios. */
export async function supplierOptions() {
  const rows = await db.supplier.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, category: true, subcategory: true, currency: true },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category ?? "",
    subcategory: r.subcategory ?? "",
    currency: r.currency ?? "",
  }));
}

export type SupplierOption = Awaited<ReturnType<typeof supplierOptions>>[number];
