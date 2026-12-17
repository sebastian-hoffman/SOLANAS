"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { SUGGESTED_PRODUCTS } from "@/lib/inventory";

export type ProductState = { error?: string; ok?: string } | undefined;

const productSchema = z.object({
  name: z.string().trim().min(1, "Poné un nombre"),
  category: z.string().trim().min(1, "Elegí una categoría"),
  unit: z.string().trim().min(1).default("unidades"),
  defaultQty: z.coerce.number().int("Cantidad inválida").min(0, "Cantidad inválida"),
  notes: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v)),
});

export async function saveProduct(id: string | null, _prev: ProductState, formData: FormData): Promise<ProductState> {
  await requirePermission("inventory:write");
  const parsed = productSchema.safeParse({
    name: formData.get("name") ?? "",
    category: formData.get("category") ?? "",
    unit: formData.get("unit") || "unidades",
    defaultQty: formData.get("defaultQty") || "0",
    notes: formData.get("notes") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const clash = await db.product.findFirst({
    where: { name: { equals: parsed.data.name, mode: "insensitive" }, ...(id ? { NOT: { id } } : {}) },
  });
  if (clash) return { error: "Ya existe un producto con ese nombre" };
  if (id) await db.product.update({ where: { id }, data: parsed.data });
  else await db.product.create({ data: parsed.data });
  revalidatePath("/panel/inventario");
  return { ok: id ? "Producto guardado" : `"${parsed.data.name}" agregado` };
}

export async function toggleProduct(id: string, active: boolean) {
  await requirePermission("inventory:write");
  await db.product.update({ where: { id }, data: { active } });
  revalidatePath("/panel/inventario");
}

export async function loadSuggested() {
  await requirePermission("inventory:write");
  await db.product.createMany({ data: SUGGESTED_PRODUCTS, skipDuplicates: true });
  revalidatePath("/panel/inventario");
}

export type CountState = { error?: string; ok?: string } | undefined;

/** Guarda el control de inventario de una casa: por producto, cuántos hay y (opcional) cuántos debería haber. */
export async function saveCount(houseId: string, _prev: CountState, formData: FormData): Promise<CountState> {
  const user = await requirePermission("inventory:write");
  const products = await db.product.findMany({ where: { active: true }, select: { id: true } });
  const toInt = (v: FormDataEntryValue | null) => {
    const s = String(v ?? "").trim();
    if (s === "") return null;
    const n = Number(s);
    return Number.isInteger(n) && n >= 0 ? n : NaN;
  };
  const rows = products.map((p) => ({
    productId: p.id,
    current: toInt(formData.get(`current_${p.id}`)),
    expected: toInt(formData.get(`expected_${p.id}`)),
  }));
  if (rows.some((r) => Number.isNaN(r.current) || Number.isNaN(r.expected))) {
    return { error: "Hay cantidades inválidas: usá números enteros" };
  }
  const existing = await db.houseItem.findMany({ where: { houseId } });
  const now = new Date();
  await db.$transaction(
    rows
      .filter((r) => {
        const e = existing.find((x) => x.productId === r.productId);
        return e ? e.current !== r.current || e.expected !== r.expected : r.current != null || r.expected != null;
      })
      .map((r) =>
        db.houseItem.upsert({
          where: { houseId_productId: { houseId, productId: r.productId } },
          create: { houseId, productId: r.productId, current: r.current, expected: r.expected, checkedAt: now, checkedById: user.id },
          update: { current: r.current, expected: r.expected, checkedAt: now, checkedById: user.id },
        }),
      ),
  );
  revalidatePath("/panel/inventario");
  revalidatePath(`/panel/inventario/casa/${houseId}`);
  return { ok: "Control guardado" };
}
