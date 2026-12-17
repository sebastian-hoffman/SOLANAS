"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { slugify } from "@/lib/houses";

export type HouseFormState =
  | { errors?: Record<string, string[] | undefined>; message?: string; values?: Record<string, string> }
  | undefined;

const optionalText = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable();

const optionalInt = z
  .string()
  .trim()
  .transform((v, ctx) => {
    if (v === "") return null;
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0) {
      ctx.addIssue({ code: "custom", message: "Debe ser un número entero" });
      return z.NEVER;
    }
    return n;
  });

const optionalUrl = optionalText.refine(
  (v) => v === null || /^https?:\/\//.test(v),
  "Debe ser una URL (https://…)",
);

const optionalTime = optionalText.refine(
  (v) => v === null || /^([01]\d|2[0-3]):[0-5]\d$/.test(v),
  "Formato HH:MM",
);

const houseSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio"),
  slug: z.string().trim(),
  status: z.enum(["EN_CONSTRUCCION", "EN_ALQUILER", "INACTIVA"]),
  lot: optionalText,
  address: optionalText,
  bedrooms: optionalInt,
  bathrooms: optionalInt,
  maxGuests: optionalInt,
  description: optionalText,
  checkInTime: optionalTime,
  checkOutTime: optionalTime,
  wifiName: optionalText,
  wifiPassword: optionalText,
  houseRules: optionalText,
  arrivalInfo: optionalText,
  whatsapp: optionalText,
  accessInfo: optionalText,
  houseManual: optionalText,
  checkoutInfo: optionalText,
  emergencyInfo: optionalText,
  airbnbIcalUrl: optionalUrl,
  bookingIcalUrl: optionalUrl,
  mapsUrl: optionalUrl,
  areaTips: optionalText,
  publicVisible: z.string().transform((v) => v === "on"),
  notes: optionalText,
});

const FIELDS = Object.keys(houseSchema.shape) as (keyof typeof houseSchema.shape)[];

function readForm(formData: FormData) {
  return Object.fromEntries(FIELDS.map((f) => [f, String(formData.get(f) ?? "")])) as Record<
    string,
    string
  >;
}

async function parseHouse(formData: FormData, currentId?: string) {
  const values = readForm(formData);
  const parsed = houseSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false as const, state: { errors: z.flattenError(parsed.error).fieldErrors, values } };
  }
  const slug = slugify(parsed.data.slug || parsed.data.name);
  if (!slug) {
    return { ok: false as const, state: { errors: { slug: ["Slug inválido"] }, values } };
  }
  const taken = await db.house.findFirst({
    where: { slug, ...(currentId ? { NOT: { id: currentId } } : {}) },
    select: { id: true },
  });
  if (taken) {
    return {
      ok: false as const,
      state: { errors: { slug: ["Ya existe otra casa con esta dirección web"] }, values },
    };
  }
  return { ok: true as const, data: { ...parsed.data, slug } };
}

export async function createHouse(_prev: HouseFormState, formData: FormData): Promise<HouseFormState> {
  await requirePermission("houses:write");
  const result = await parseHouse(formData);
  if (!result.ok) return result.state;
  const house = await db.house.create({ data: result.data });
  revalidatePath("/panel/casas");
  redirect(`/panel/casas/${house.id}?creada=1`);
}

export async function updateHouse(
  id: string,
  _prev: HouseFormState,
  formData: FormData,
): Promise<HouseFormState> {
  await requirePermission("houses:write");
  const result = await parseHouse(formData, id);
  if (!result.ok) return result.state;
  await db.house.update({ where: { id }, data: result.data });
  revalidatePath("/panel/casas");
  return { message: "Cambios guardados", values: readForm(formData) };
}

export async function deleteHouse(id: string) {
  await requirePermission("houses:write");
  await db.house.delete({ where: { id } });
  revalidatePath("/panel/casas");
  redirect("/panel/casas");
}
