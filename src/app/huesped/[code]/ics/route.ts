import { db } from "@/lib/db";

function icsDate(d: Date) {
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

function escape(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

/** Evento de calendario con la estadía, para que el huésped lo agregue a su agenda. */
export async function GET(req: Request, ctx: RouteContext<"/huesped/[code]/ics">) {
  const { code } = await ctx.params;
  const b = await db.booking.findUnique({ where: { accessCode: code }, include: { house: true } });
  if (!b || b.source === "BLOQUEO" || b.status === "CANCELADA") return new Response("No encontrado", { status: 404 });
  const portal = new URL(`/huesped/${code}`, req.url).toString();
  const times = [b.house.checkInTime && `Check-in desde las ${b.house.checkInTime}`, b.house.checkOutTime && `check-out hasta las ${b.house.checkOutTime}`]
    .filter(Boolean)
    .join(", ");
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Solanas//Portal huesped//ES",
    "BEGIN:VEVENT",
    `UID:${b.id}@solanas`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${icsDate(b.checkIn)}`,
    `DTEND;VALUE=DATE:${icsDate(b.checkOut)}`,
    `SUMMARY:${escape(`Estadía en ${b.house.name} · Solanas`)}`,
    `DESCRIPTION:${escape(`${times ? `${times}.\n` : ""}Toda la info: ${portal}`)}`,
    ...(b.house.address ? [`LOCATION:${escape(b.house.address)}`] : []),
    `URL:${portal}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="solanas-${b.house.slug}.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
