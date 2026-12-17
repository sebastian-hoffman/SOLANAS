"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { parseDay } from "@/lib/dates";
import { getRate, toUsd } from "@/lib/money";
import { syncAll } from "@/lib/ical";
import { findOverlaps } from "@/lib/bookings";
import type { BookingSource, Currency } from "@/generated/prisma/enums";

export type BookingFormState =
  | { errors?: Record<string, string[] | undefined>; message?: string; warning?: string; values?: Record<string, string> }
  | undefined;

const text = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v));

const schema = z.object({
  houseId: z.string().min(1, "Elegí la casa"),
  source: z.enum(["AIRBNB", "BOOKING", "DIRECTA", "BLOQUEO"]),
  status: z.enum(["CONFIRMADA", "CANCELADA"]),
  checkIn: z.string(),
  checkOut: z.string(),
  guestName: text,
  guestPhone: text,
  guestEmail: text,
  guests: z.string().trim(),
  amount: z.string().trim(),
  currency: z.enum(["UYU", "USD", "ARS"]),
  notes: text,
});

export async function saveBooking(id: string | null, _prev: BookingFormState, formData: FormData): Promise<BookingFormState> {
  await requirePermission("calendar:write");
  const values = Object.fromEntries(Object.keys(schema.shape).map((k) => [k, String(formData.get(k) ?? "")]));
  const parsed = schema.safeParse(values);
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };
  const d = parsed.data;
  const checkIn = parseDay(d.checkIn);
  const checkOut = parseDay(d.checkOut);
  if (!checkIn) return { errors: { checkIn: ["Fecha inválida"] }, values };
  if (!checkOut || checkOut <= checkIn) return { errors: { checkOut: ["Tiene que ser posterior a la llegada"] }, values };

  const amount = d.amount ? Number(d.amount.replace(",", ".")) : null;
  if (amount != null && (!Number.isFinite(amount) || amount < 0)) return { errors: { amount: ["Importe inválido"] }, values };
  const guests = d.guests ? Number(d.guests) : null;

  let amountUsd: number | null = null;
  if (amount != null) {
    const rate = await getRate(d.currency as Currency, checkIn);
    amountUsd = rate ? toUsd(amount, rate) : null;
  }

  const existing = id ? await db.booking.findUnique({ where: { id } }) : null;
  const isExternal = existing && (existing.source === "AIRBNB" || existing.source === "BOOKING");

  const data = {
    houseId: isExternal ? existing.houseId : d.houseId,
    // Las fechas y el canal de reservas importadas vienen del iCal.
    source: (isExternal ? existing.source : d.source) as BookingSource,
    checkIn: isExternal ? existing.checkIn : checkIn,
    checkOut: isExternal ? existing.checkOut : checkOut,
    status: d.status,
    guestName: d.guestName,
    guestPhone: d.guestPhone,
    guestEmail: d.guestEmail,
    guests: guests != null && Number.isInteger(guests) ? guests : null,
    amount,
    currency: amount != null ? (d.currency as Currency) : null,
    amountUsd,
    notes: d.notes,
  };

  const others = await db.booking.findMany({
    where: { houseId: data.houseId, status: "CONFIRMADA", ...(id ? { NOT: { id } } : {}) },
    select: { id: true, houseId: true, checkIn: true, checkOut: true },
  });
  const overlaps =
    data.status === "CONFIRMADA"
      ? findOverlaps([...others, { id: "new", houseId: data.houseId, checkIn: data.checkIn, checkOut: data.checkOut }]).filter(
          ([a, b]) => a.id === "new" || b.id === "new",
        )
      : [];
  if (overlaps.length && formData.get("confirmOverlap") !== "on") {
    return {
      errors: { checkIn: ["Se superpone con otra reserva de esta casa. Marcá la casilla para guardarla igual."] },
      warning: "overlap",
      values,
    };
  }

  if (id) {
    await db.booking.update({ where: { id }, data });
    revalidatePath("/panel/calendario");
    return { message: "Cambios guardados", values };
  }
  const created = await db.booking.create({ data });
  revalidatePath("/panel/calendario");
  redirect(`/panel/calendario/reservas/${created.id}?creada=1`);
}

export async function deleteBooking(id: string) {
  await requirePermission("calendar:write");
  const b = await db.booking.findUniqueOrThrow({ where: { id } });
  if (b.source === "AIRBNB" || b.source === "BOOKING") {
    await db.booking.update({ where: { id }, data: { status: "CANCELADA" } });
  } else {
    await db.booking.delete({ where: { id } });
  }
  revalidatePath("/panel/calendario");
  redirect("/panel/calendario");
}

export async function syncNow() {
  await requirePermission("calendar:write");
  await syncAll();
  revalidatePath("/panel/calendario");
}
