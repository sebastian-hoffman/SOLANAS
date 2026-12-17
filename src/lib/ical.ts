import "server-only";
import ical from "node-ical";
import { db } from "@/lib/db";
import { today } from "@/lib/dates";
import type { BookingSource } from "@/generated/prisma/enums";

type Feed = { source: Extract<BookingSource, "AIRBNB" | "BOOKING">; url: string };

type ParsedEvent = { uid: string; checkIn: Date; checkOut: Date; summary: string };

function toDay(d: Date & { dateOnly?: boolean }) {
  if (d.dateOnly) return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const s = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Montevideo" }).format(d);
  return new Date(`${s}T00:00:00Z`);
}

export function parseFeed(body: string): ParsedEvent[] {
  const data = ical.sync.parseICS(body);
  const events: ParsedEvent[] = [];
  for (const item of Object.values(data)) {
    if (!item || item.type !== "VEVENT" || !item.start) continue;
    const checkIn = toDay(item.start as Date & { dateOnly?: boolean });
    const end = item.end ? toDay(item.end as Date & { dateOnly?: boolean }) : new Date(checkIn.getTime() + 86_400_000);
    const summary = typeof item.summary === "string" ? item.summary : String(item.summary ?? "");
    if (end <= checkIn) continue;
    events.push({ uid: String(item.uid ?? `${checkIn.toISOString()}-${end.toISOString()}`), checkIn, checkOut: end, summary });
  }
  return events;
}

/**
 * Importa los calendarios iCal de Airbnb y Booking de una casa.
 * - Airbnb: "Reserved" son reservas; "Not available" son bloqueos (muchas veces, las fechas que nosotros le exportamos), se ignoran.
 * - Booking: se ignoran los eventos que coinciden exactamente con una reserva que ya tenemos (eco de nuestra exportación).
 * - Las reservas externas futuras que desaparecen del feed se marcan como canceladas.
 * Solo se actualizan fechas: nombre, teléfono, importe y notas cargados a mano se conservan.
 */
export async function syncHouse(houseId: string) {
  const house = await db.house.findUniqueOrThrow({ where: { id: houseId } });
  const feeds: Feed[] = [];
  if (house.airbnbIcalUrl) feeds.push({ source: "AIRBNB", url: house.airbnbIcalUrl });
  if (house.bookingIcalUrl) feeds.push({ source: "BOOKING", url: house.bookingIcalUrl });
  if (!feeds.length) return { imported: 0 };

  const errors: string[] = [];
  let imported = 0;
  const t = today();

  for (const feed of feeds) {
    let events: ParsedEvent[];
    try {
      const res = await fetch(feed.url, { signal: AbortSignal.timeout(15000), headers: { "User-Agent": "Solanas-Calendar/1.0" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      events = parseFeed(await res.text());
    } catch (e) {
      errors.push(`${feed.source === "AIRBNB" ? "Airbnb" : "Booking"}: ${e instanceof Error ? e.message : "error"}`);
      continue;
    }

    const others = await db.booking.findMany({
      where: { houseId, status: "CONFIRMADA", NOT: { source: feed.source } },
      select: { checkIn: true, checkOut: true },
    });
    const isEcho = (ev: ParsedEvent) =>
      others.some((o) => o.checkIn.getTime() === ev.checkIn.getTime() && o.checkOut.getTime() === ev.checkOut.getTime());

    const keep = events.filter((ev) =>
      feed.source === "AIRBNB" ? !/not available/i.test(ev.summary) : !isEcho(ev),
    );

    for (const ev of keep) {
      await db.booking.upsert({
        where: { houseId_source_externalUid: { houseId, source: feed.source, externalUid: ev.uid } },
        create: { houseId, source: feed.source, externalUid: ev.uid, checkIn: ev.checkIn, checkOut: ev.checkOut },
        update: { checkIn: ev.checkIn, checkOut: ev.checkOut, status: "CONFIRMADA" },
      });
      imported++;
    }

    await db.booking.updateMany({
      where: {
        houseId,
        source: feed.source,
        status: "CONFIRMADA",
        checkOut: { gte: t },
        externalUid: { notIn: keep.map((e) => e.uid) },
      },
      data: { status: "CANCELADA" },
    });
  }

  await db.house.update({
    where: { id: houseId },
    data: { icalLastSync: new Date(), icalLastError: errors.length ? errors.join(" · ").slice(0, 300) : null },
  });
  return { imported, errors };
}

export async function syncAll() {
  const houses = await db.house.findMany({
    where: { OR: [{ airbnbIcalUrl: { not: null } }, { bookingIcalUrl: { not: null } }] },
    select: { id: true },
  });
  for (const h of houses) {
    try {
      await syncHouse(h.id);
    } catch (e) {
      console.error("Error sincronizando casa", h.id, e);
    }
  }
  return houses.length;
}

/** Sincroniza si alguna casa no se actualizó en los últimos `minutes` minutos. */
export async function syncIfStale(minutes = 30) {
  const limit = new Date(Date.now() - minutes * 60_000);
  const stale = await db.house.count({
    where: {
      OR: [{ airbnbIcalUrl: { not: null } }, { bookingIcalUrl: { not: null } }],
      AND: [{ OR: [{ icalLastSync: null }, { icalLastSync: { lt: limit } }] }],
    },
  });
  if (stale) await syncAll();
}

function icsDate(d: Date) {
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

/** Calendario que exportamos para que Airbnb / Booking bloqueen fechas ocupadas. */
export async function exportCalendar(token: string) {
  const house = await db.house.findUnique({ where: { icalExportToken: token } });
  if (!house) return null;
  const bookings = await db.booking.findMany({
    where: { houseId: house.id, status: "CONFIRMADA", checkOut: { gte: new Date(Date.now() - 30 * 86_400_000) } },
    orderBy: { checkIn: "asc" },
  });
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Solanas//Calendario//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...bookings.flatMap((b) => [
      "BEGIN:VEVENT",
      `UID:${b.id}@solanas`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${icsDate(b.checkIn)}`,
      `DTEND;VALUE=DATE:${icsDate(b.checkOut)}`,
      "SUMMARY:No disponible",
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ];
  return lines.join("\r\n") + "\r\n";
}
