import type { BookingSource } from "@/generated/prisma/enums";

export const SOURCE_LABELS: Record<BookingSource, string> = {
  AIRBNB: "Airbnb",
  BOOKING: "Booking",
  DIRECTA: "Directa",
  BLOQUEO: "Bloqueo",
};

export const SOURCE_COLORS: Record<BookingSource, string> = {
  AIRBNB: "bg-[#E0614A] text-white",
  BOOKING: "bg-[#2F62C0] text-white",
  DIRECTA: "bg-stone-600 text-white",
  BLOQUEO: "bg-amber-300 text-amber-950",
};

type Range = { id: string; houseId: string; checkIn: Date; checkOut: Date };

/** Pares de reservas de la misma casa cuyas fechas se pisan (checkOut es exclusivo). */
export function findOverlaps<T extends Range>(bookings: T[]): [T, T][] {
  const byHouse = new Map<string, T[]>();
  for (const b of bookings) byHouse.set(b.houseId, [...(byHouse.get(b.houseId) ?? []), b]);
  const out: [T, T][] = [];
  for (const list of byHouse.values()) {
    const sorted = [...list].sort((a, b) => a.checkIn.getTime() - b.checkIn.getTime());
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length && sorted[j].checkIn < sorted[i].checkOut; j++) {
        out.push([sorted[i], sorted[j]]);
      }
    }
  }
  return out;
}

export function nights(checkIn: Date, checkOut: Date) {
  return Math.round((checkOut.getTime() - checkIn.getTime()) / 86_400_000);
}
