"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { addMonths, parseDay, today, toDayString } from "@/lib/dates";
import { getRate, saveManualRate, toUsd } from "@/lib/money";
import { extractInvoice, invoiceAiEnabled } from "@/lib/invoice-ai";
import { deleteFile, INVOICE_TYPES, MAX_UPLOAD_BYTES, newKey, putFile } from "@/lib/storage";
import { CATEGORIES } from "@/lib/expenses";
import { findSupplier, resolveSupplier } from "@/lib/suppliers";
import type { Currency, ExpenseCategory } from "@/generated/prisma/enums";

export type AnalyzeResult = {
  error?: string;
  invoiceKey?: string;
  invoiceContentType?: string;
  invoiceName?: string;
  values?: Record<string, string>;
  notes?: string | null;
  aiUsed?: boolean;
};

/** Sube la factura y, si hay API key, la lee con Claude para precargar el formulario. */
export async function analyzeInvoice(formData: FormData): Promise<AnalyzeResult> {
  await requirePermission("expenses:write");
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "No se recibió el archivo" };
  if (!INVOICE_TYPES.includes(file.type)) return { error: "Formato no soportado: subí una foto (JPG, PNG, WEBP) o un PDF" };
  if (file.size > MAX_UPLOAD_BYTES) return { error: "El archivo supera los 15 MB" };

  const buffer = Buffer.from(await file.arrayBuffer());
  const key = newKey("private/facturas", file.type);
  try {
    await putFile(key, buffer, file.type);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No se pudo guardar el archivo" };
  }
  const base = { invoiceKey: key, invoiceContentType: file.type, invoiceName: file.name };

  if (!invoiceAiEnabled() || file.type === "image/heic") {
    return { ...base, aiUsed: false };
  }
  try {
    const [houses, suppliers] = await Promise.all([
      db.house.findMany({ select: { id: true, name: true, lot: true, address: true } }),
      db.supplier.findMany({ where: { active: true }, select: { name: true, taxId: true }, orderBy: { name: "asc" } }),
    ]);
    const x = await extractInvoice(buffer, file.type, houses, suppliers);
    const known = await findSupplier(x.provider, x.providerTaxId);
    const values: Record<string, string> = {
      provider: known?.name ?? x.provider ?? "",
      providerTaxId: x.providerTaxId ?? "",
      description: x.description ?? "",
      category: x.category,
      subcategory: x.subcategory ?? "",
      amount: x.amount != null ? String(x.amount) : "",
      currency: x.currency ?? "UYU",
      issueDate: parseDay(x.issueDate) ? x.issueDate! : toDayString(today()),
      dueDate: parseDay(x.dueDate) ? x.dueDate! : "",
      houseId: x.houseId ?? "",
      invoiceNumber: x.invoiceNumber ?? "",
    };
    return { ...base, values, notes: x.notes, aiUsed: true };
  } catch (e) {
    console.error("Error leyendo factura", e);
    return { ...base, aiUsed: false, error: "No se pudo leer la factura automáticamente; completá los datos a mano." };
  }
}

export type ExpenseFormState =
  | { errors?: Record<string, string[] | undefined>; message?: string; values?: Record<string, string> }
  | undefined;

const money = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const n = Number(v.replace(",", "."));
    if (!v || !Number.isFinite(n) || n < 0) {
      ctx.addIssue({ code: "custom", message: "Importe inválido" });
      return z.NEVER;
    }
    return n;
  });

const day = (required: boolean) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (!v) {
        if (required) ctx.addIssue({ code: "custom", message: "Fecha obligatoria" });
        return null;
      }
      const d = parseDay(v);
      if (!d) {
        ctx.addIssue({ code: "custom", message: "Fecha inválida" });
        return z.NEVER;
      }
      return d;
    });

const text = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v));

const expenseSchema = z.object({
  houseId: text,
  category: z.enum(CATEGORIES as [ExpenseCategory, ...ExpenseCategory[]]),
  subcategory: text,
  provider: text,
  description: z.string().trim().min(1, "Describí el gasto"),
  amount: money,
  currency: z.enum(["UYU", "USD", "ARS"]),
  perUsd: z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (!v) return null;
      const n = Number(v.replace(",", "."));
      if (!Number.isFinite(n) || n <= 0) {
        ctx.addIssue({ code: "custom", message: "Tipo de cambio inválido" });
        return z.NEVER;
      }
      return n;
    }),
  issueDate: day(true),
  dueDate: day(false),
  status: z.enum(["PENDIENTE", "PAGADO"]),
  paidAt: day(false),
  invoiceKey: text,
  invoiceContentType: text,
  invoiceName: text,
  extracted: text,
  recurringId: text,
  providerTaxId: text,
  makeRecurring: z.string(),
  frequencyMonths: z.string(),
});

const FIELDS = Object.keys(expenseSchema.shape);

export async function saveExpense(id: string | null, _prev: ExpenseFormState, formData: FormData): Promise<ExpenseFormState> {
  const user = await requirePermission("expenses:write");
  const values = Object.fromEntries(FIELDS.map((f) => [f, String(formData.get(f) ?? "")]));
  const parsed = expenseSchema.safeParse(values);
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };
  const d = parsed.data;

  if (d.houseId && !(await db.house.findUnique({ where: { id: d.houseId }, select: { id: true } }))) {
    return { errors: { houseId: ["Casa inexistente"] }, values };
  }

  let perUsd = d.perUsd;
  if (perUsd) await saveManualRate(d.currency as Currency, d.issueDate!, perUsd);
  else perUsd = await getRate(d.currency as Currency, d.issueDate!);
  if (!perUsd) {
    return {
      errors: { perUsd: ["No hay tipo de cambio para esa fecha: ingresalo a mano (unidades por 1 USD)"] },
      values,
    };
  }

  let extracted: object | undefined;
  try {
    extracted = d.extracted ? JSON.parse(d.extracted) : undefined;
  } catch {
    extracted = undefined;
  }

  const supplier = await resolveSupplier(d.provider, {
    taxId: d.providerTaxId,
    category: d.category,
    subcategory: d.subcategory,
    currency: d.currency as Currency,
  });

  const data = {
    houseId: d.houseId,
    category: d.category,
    subcategory: d.subcategory,
    provider: supplier?.name ?? null,
    supplierId: supplier?.id ?? null,
    description: d.description,
    amount: d.amount,
    currency: d.currency as Currency,
    perUsd,
    amountUsd: toUsd(d.amount, perUsd),
    issueDate: d.issueDate!,
    dueDate: d.dueDate,
    status: d.status,
    paidAt: d.status === "PAGADO" ? (d.paidAt ?? today()) : null,
    ...(d.invoiceKey
      ? { invoiceKey: d.invoiceKey, invoiceContentType: d.invoiceContentType, invoiceName: d.invoiceName }
      : {}),
    ...(extracted ? { extracted } : {}),
  };

  revalidatePath("/panel/proveedores");
  if (id) {
    await db.expense.update({ where: { id }, data });
    revalidatePath("/panel/gastos");
    return { message: "Cambios guardados", values };
  }

  // Alta: puede venir de un gasto recurrente o crear uno nuevo.
  let recurringId = d.recurringId;
  const freq = Math.max(1, Math.min(12, Number(d.frequencyMonths) || 1));
  if (!recurringId && d.makeRecurring === "on") {
    const base = d.dueDate ?? d.issueDate!;
    const rec = await db.recurringExpense.create({
      data: {
        houseId: d.houseId,
        category: d.category,
        subcategory: d.subcategory,
        provider: supplier?.name ?? null,
        supplierId: supplier?.id ?? null,
        description: d.description,
        estimatedAmount: d.amount,
        currency: d.currency as Currency,
        frequencyMonths: freq,
        nextDueDate: addMonths(base, freq),
      },
    });
    recurringId = rec.id;
  } else if (recurringId) {
    const rec = await db.recurringExpense.findUnique({ where: { id: recurringId } });
    if (rec) {
      const base = d.dueDate ?? rec.nextDueDate;
      await db.recurringExpense.update({
        where: { id: rec.id },
        data: {
          nextDueDate: addMonths(base > rec.nextDueDate ? base : rec.nextDueDate, rec.frequencyMonths),
          estimatedAmount: d.amount,
        },
      });
    } else recurringId = null;
  }

  const created = await db.expense.create({ data: { ...data, recurringId, createdById: user.id } });
  revalidatePath("/panel/gastos");
  redirect(`/panel/gastos/${created.id}?creado=1`);
}

export async function markPaid(id: string) {
  await requirePermission("expenses:write");
  await db.expense.update({ where: { id }, data: { status: "PAGADO", paidAt: today() } });
  revalidatePath("/panel/gastos");
  revalidatePath("/panel/gastos/vencimientos");
}

export async function deleteExpense(id: string) {
  await requirePermission("expenses:write");
  const e = await db.expense.delete({ where: { id } });
  if (e.invoiceKey) await deleteFile(e.invoiceKey);
  revalidatePath("/panel/gastos");
  redirect("/panel/gastos");
}

// ---- Gastos recurrentes ----

export type RecurringState = { error?: string; ok?: string } | undefined;

const recurringSchema = z.object({
  houseId: text,
  category: z.enum(CATEGORIES as [ExpenseCategory, ...ExpenseCategory[]]),
  subcategory: text,
  provider: text,
  description: z.string().trim().min(1, "Describí el gasto"),
  estimatedAmount: z.string().trim(),
  currency: z.enum(["UYU", "USD", "ARS"]),
  frequencyMonths: z.coerce.number().int().min(1).max(12),
  nextDueDate: day(true),
  reminderDays: z.coerce.number().int().min(0).max(30),
});

export async function saveRecurring(id: string | null, _prev: RecurringState, formData: FormData): Promise<RecurringState> {
  await requirePermission("expenses:write");
  const parsed = recurringSchema.safeParse(Object.fromEntries(Object.keys(recurringSchema.shape).map((k) => [k, String(formData.get(k) ?? "")])));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  const d = parsed.data;
  const est = d.estimatedAmount ? Number(d.estimatedAmount.replace(",", ".")) : null;
  const supplier = await resolveSupplier(d.provider, {
    category: d.category,
    subcategory: d.subcategory,
    currency: d.currency as Currency,
  });
  const data = {
    houseId: d.houseId,
    category: d.category,
    subcategory: d.subcategory,
    provider: supplier?.name ?? null,
    supplierId: supplier?.id ?? null,
    description: d.description,
    estimatedAmount: est != null && Number.isFinite(est) ? est : null,
    currency: d.currency as Currency,
    frequencyMonths: d.frequencyMonths,
    nextDueDate: d.nextDueDate!,
    reminderDays: d.reminderDays,
  };
  if (id) await db.recurringExpense.update({ where: { id }, data });
  else await db.recurringExpense.create({ data });
  revalidatePath("/panel/gastos");
  revalidatePath("/panel/gastos/recurrentes");
  return { ok: id ? "Guardado" : "Gasto recurrente creado" };
}

export async function toggleRecurring(id: string, active: boolean) {
  await requirePermission("expenses:write");
  await db.recurringExpense.update({ where: { id }, data: { active } });
  revalidatePath("/panel/gastos/recurrentes");
}

export async function skipRecurring(id: string) {
  await requirePermission("expenses:write");
  const r = await db.recurringExpense.findUniqueOrThrow({ where: { id } });
  await db.recurringExpense.update({ where: { id }, data: { nextDueDate: addMonths(r.nextDueDate, r.frequencyMonths) } });
  revalidatePath("/panel/gastos");
  revalidatePath("/panel/gastos/vencimientos");
  revalidatePath("/panel/gastos/recurrentes");
}
