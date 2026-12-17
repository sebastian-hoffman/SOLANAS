import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { houseWhere, requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/roles";
import { addDays, formatDay, today } from "@/lib/dates";
import { findOverlaps, nights, SOURCE_COLORS, SOURCE_LABELS } from "@/lib/bookings";
import { syncIfStale } from "@/lib/ical";
import { Badge, Button, ButtonLink, Card, PageHeader } from "@/components/ui";
import { syncNow } from "./actions";

export const metadata: Metadata = { title: "Calendario" };

const WEEKDAYS = ["D", "L", "M", "M", "J", "V", "S"];

export default async function CalendarioPage({ searchParams }: PageProps<"/panel/calendario">) {
  const user = await requirePermission("calendar:read");
  const sp = await searchParams;
  const canWrite = can(user.role, "calendar:write");
  const hw = houseWhere(user);

  // Mantener sincronizados Airbnb / Booking sin bloquear la página.
  after(() => syncIfStale(30).catch((e) => console.error("sync iCal", e)));

  const t = today();
  const mes = typeof sp.mes === "string" && /^\d{4}-\d{2}$/.test(sp.mes) ? sp.mes : t.toISOString().slice(0, 7);
  const start = new Date(`${mes}-01T00:00:00Z`);
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  const daysInMonth = Math.round((end.getTime() - start.getTime()) / 86_400_000);
  const prev = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
  const next = end.toISOString().slice(0, 7);
  const rawTitle = new Intl.DateTimeFormat("es-UY", { month: "long", year: "numeric", timeZone: "UTC" }).format(start);
  const title = rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1);

  const [houses, bookings, upcoming] = await Promise.all([
    db.house.findMany({
      where: { ...hw, status: { not: "INACTIVA" } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, icalLastSync: true, icalLastError: true },
    }),
    db.booking.findMany({
      where: { status: "CONFIRMADA", checkIn: { lt: end }, checkOut: { gt: start }, house: hw },
      orderBy: { checkIn: "asc" },
    }),
    db.booking.findMany({
      where: { status: "CONFIRMADA", source: { not: "BLOQUEO" }, checkIn: { gte: t, lte: addDays(t, 14) }, house: hw },
      include: { house: { select: { name: true } } },
      orderBy: { checkIn: "asc" },
      take: 12,
    }),
  ]);

  const futureOverlaps = findOverlaps(
    await db.booking.findMany({
      where: { status: "CONFIRMADA", checkOut: { gt: t }, house: hw },
      select: { id: true, houseId: true, checkIn: true, checkOut: true, source: true },
    }),
  );
  const houseName = new Map(houses.map((h) => [h.id, h.name]));
  const syncErrors = houses.filter((h) => h.icalLastError);
  const lastSync = houses.map((h) => h.icalLastSync).filter(Boolean).sort((a, b) => b!.getTime() - a!.getTime())[0];

  const days = Array.from({ length: daysInMonth }, (_, i) => addDays(start, i));
  const cols = `160px repeat(${daysInMonth}, minmax(24px, 1fr))`;

  return (
    <>
      <PageHeader
        title="Calendario"
        description={`Airbnb y Booking se sincronizan solos cada 30 minutos${lastSync ? ` · última vez ${formatDay(lastSync, { hour: "2-digit", minute: "2-digit", timeZone: "America/Montevideo" })}` : ""}`}
        actions={
          canWrite && (
            <>
              <form action={syncNow}>
                <Button variant="secondary" type="submit">
                  Sincronizar ahora
                </Button>
              </form>
              <ButtonLink href="/panel/calendario/reservas/nueva">Nueva reserva</ButtonLink>
            </>
          )
        }
      />

      {futureOverlaps.length > 0 && (
        <div className="mb-4 rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>Superposiciones:</strong>{" "}
          {futureOverlaps
            .map(
              ([a, b]) =>
                `${houseName.get(a.houseId) ?? "Casa"}: ${SOURCE_LABELS[a.source]} ${formatDay(a.checkIn, { year: undefined })}–${formatDay(a.checkOut, { year: undefined })} y ${SOURCE_LABELS[b.source]} ${formatDay(b.checkIn, { year: undefined })}–${formatDay(b.checkOut, { year: undefined })}`,
            )
            .join(" · ")}
        </div>
      )}
      {syncErrors.length > 0 && (
        <div className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-800">
          Error al sincronizar: {syncErrors.map((h) => `${h.name} (${h.icalLastError})`).join(" · ")}
        </div>
      )}

      <div className="mb-3 flex items-center justify-between gap-4">
        <Link href={`?mes=${prev}`} className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm hover:bg-stone-50">
          ← Anterior
        </Link>
        <h2 className="text-lg font-semibold">{title}</h2>
        <Link href={`?mes=${next}`} className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm hover:bg-stone-50">
          Siguiente →
        </Link>
      </div>

      <Card className="overflow-x-auto p-0">
        <div className="min-w-[900px]">
          <div className="grid border-b border-stone-200 bg-stone-50" style={{ gridTemplateColumns: cols }}>
            <span className="px-3 py-2 text-xs font-semibold text-stone-500">Casa</span>
            {days.map((d) => {
              const wd = d.getUTCDay();
              const isToday = d.getTime() === t.getTime();
              return (
                <span
                  key={d.toISOString()}
                  className={`py-1 text-center text-[11px] leading-tight ${wd === 0 || wd === 6 ? "text-teal-800" : "text-stone-500"} ${isToday ? "bg-teal-100 font-semibold" : ""}`}
                >
                  {WEEKDAYS[wd]}
                  <br />
                  {d.getUTCDate()}
                </span>
              );
            })}
          </div>
          {houses.length === 0 && <p className="p-6 text-center text-sm text-stone-600">No hay casas para mostrar.</p>}
          {houses.map((h) => (
            <div
              key={h.id}
              className="grid h-12 items-center border-b border-stone-100 last:border-0"
              style={{ gridTemplateColumns: cols, gridTemplateRows: "48px" }}
            >
              <Link href={`/panel/casas/${h.id}`} className="truncate px-3 text-sm font-medium hover:underline" style={{ gridColumn: 1, gridRow: 1 }}>
                {h.name}
              </Link>
              {bookings
                .filter((b) => b.houseId === h.id)
                .map((b) => {
                  const s = Math.max(0, Math.round((b.checkIn.getTime() - start.getTime()) / 86_400_000));
                  const e = Math.min(daysInMonth, Math.round((b.checkOut.getTime() - start.getTime()) / 86_400_000));
                  const label = b.guestName || SOURCE_LABELS[b.source];
                  return (
                    <Link
                      key={b.id}
                      href={`/panel/calendario/reservas/${b.id}`}
                      title={`${SOURCE_LABELS[b.source]} · ${label} · ${formatDay(b.checkIn)} → ${formatDay(b.checkOut)}`}
                      className={`mx-0.5 flex h-8 items-center overflow-hidden whitespace-nowrap rounded-md px-2 text-xs font-medium ${SOURCE_COLORS[b.source]}`}
                      style={{ gridColumn: `${s + 2} / ${e + 2}`, gridRow: 1 }}
                    >
                      {label}
                    </Link>
                  );
                })}
            </div>
          ))}
        </div>
      </Card>

      <div className="mt-3 flex flex-wrap gap-4 text-xs text-stone-600">
        {(["AIRBNB", "BOOKING", "DIRECTA", "BLOQUEO"] as const).map((s) => (
          <span key={s} className="flex items-center gap-1.5">
            <span className={`inline-block h-3 w-3 rounded ${SOURCE_COLORS[s]}`} />
            {SOURCE_LABELS[s]}
          </span>
        ))}
      </div>

      <Card className="mt-6">
        <h2 className="mb-3 font-semibold">Próximas llegadas (14 días)</h2>
        {upcoming.length === 0 ? (
          <p className="text-sm text-stone-600">No hay llegadas en los próximos 14 días.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {upcoming.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <Link href={`/panel/calendario/reservas/${b.id}`} className="font-medium text-teal-800 hover:underline">
                  {formatDay(b.checkIn, { weekday: "short", year: undefined })} · {b.house.name} · {b.guestName ?? "Huésped sin nombre"}
                </Link>
                <span className="flex items-center gap-2 text-stone-600">
                  {nights(b.checkIn, b.checkOut)} noches{b.guests ? ` · ${b.guests} huéspedes` : ""}
                  <Badge tone={b.source === "AIRBNB" ? "red" : b.source === "BOOKING" ? "teal" : "stone"}>{SOURCE_LABELS[b.source]}</Badge>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
