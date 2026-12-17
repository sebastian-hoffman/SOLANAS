import type { Metadata } from "next";
import Link from "next/link";
import { houseWhere, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/roles";
import { HOUSE_STATUS_LABELS } from "@/lib/houses";
import { addDays, diffDays, formatDay, today } from "@/lib/dates";
import { upcomingDues } from "@/lib/dues";
import { formatMoney } from "@/lib/money";
import { SOURCE_LABELS } from "@/lib/bookings";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Inicio" };

export default async function PanelHome() {
  const user = await requireUser();
  const t = today();

  if (!can(user.role, "houses:read")) {
    const bookings = await db.booking.findMany({
      where: { guestEmail: user.email, status: "CONFIRMADA", checkOut: { gte: addDays(t, -2) } },
      include: { house: { select: { name: true } } },
      orderBy: { checkIn: "asc" },
    });
    return (
      <Card>
        <h1 className="text-lg font-semibold">Hola, {user.name}</h1>
        {bookings.length === 0 ? (
          <p className="mt-2 text-sm text-stone-600">No encontramos reservas activas con tu email.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {bookings.map((b) => (
              <li key={b.id}>
                <Link href={`/huesped/${b.accessCode}`} className="font-medium text-teal-800 hover:underline">
                  {b.house.name}: {formatDay(b.checkIn)} al {formatDay(b.checkOut)}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    );
  }

  const hw = houseWhere(user);
  const [grouped, arrivals, dues] = await Promise.all([
    db.house.groupBy({ by: ["status"], where: hw, _count: true }),
    can(user.role, "calendar:read")
      ? db.booking.findMany({
          where: { status: "CONFIRMADA", source: { not: "BLOQUEO" }, checkIn: { gte: t, lte: addDays(t, 7) }, house: hw },
          include: { house: { select: { name: true } } },
          orderBy: { checkIn: "asc" },
        })
      : Promise.resolve([]),
    can(user.role, "expenses:read") ? upcomingDues(hw, 7) : Promise.resolve([]),
  ]);
  const count = (s: string) => grouped.find((g) => g.status === s)?._count ?? 0;
  const total = grouped.reduce((sum, g) => sum + g._count, 0);

  return (
    <>
      <PageHeader
        title={`Hola, ${user.name}`}
        description="Resumen del complejo"
        actions={
          <>
            {can(user.role, "expenses:write") && <ButtonLink href="/panel/gastos/nuevo">Cargar factura</ButtonLink>}
            {can(user.role, "dashboard:read") && (
              <ButtonLink href="/panel/dashboard" variant="secondary">
                Ver dashboard
              </ButtonLink>
            )}
          </>
        }
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Casas" value={total} href="/panel/casas" />
        <Stat label={HOUSE_STATUS_LABELS.EN_ALQUILER} value={count("EN_ALQUILER")} href="/panel/casas?estado=EN_ALQUILER" />
        <Stat label={HOUSE_STATUS_LABELS.EN_CONSTRUCCION} value={count("EN_CONSTRUCCION")} href="/panel/casas?estado=EN_CONSTRUCCION" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {can(user.role, "calendar:read") && (
          <Card>
            <h2 className="mb-3 font-semibold">Llegadas de la semana</h2>
            {arrivals.length === 0 ? (
              <p className="text-sm text-stone-600">No hay llegadas en los próximos 7 días.</p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {arrivals.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <Link href={`/panel/calendario/reservas/${b.id}`} className="font-medium text-teal-800 hover:underline">
                      {formatDay(b.checkIn, { weekday: "short", year: undefined })} · {b.house.name}
                    </Link>
                    <span className="text-stone-600">
                      {b.guestName ?? "Sin nombre"} · {SOURCE_LABELS[b.source]}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
        {can(user.role, "expenses:read") && (
          <Card>
            <h2 className="mb-3 font-semibold">Vencimientos de la semana</h2>
            {dues.length === 0 ? (
              <p className="text-sm text-stone-600">No hay vencimientos en los próximos 7 días.</p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {dues.map((d) => (
                  <li key={`${d.kind}-${d.id}`} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <span>
                      <span className="font-medium">{d.description}</span>
                      <span className="block text-xs text-stone-500">{d.houseName}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      {d.amount && formatMoney(d.amount, d.currency)}
                      <Badge tone={d.overdue ? "red" : diffDays(d.dueDate, t) <= 1 ? "amber" : "stone"}>
                        {d.overdue ? "Vencido" : formatDay(d.dueDate, { year: undefined })}
                      </Badge>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/panel/gastos" className="mt-3 inline-block text-sm font-medium text-teal-800 hover:underline">
              Ver gastos
            </Link>
          </Card>
        )}
      </div>
    </>
  );
}

function Stat({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <Link href={href}>
      <Card className="transition hover:border-teal-300">
        <p className="text-sm text-stone-500">{label}</p>
        <p className="mt-1 text-3xl font-semibold text-stone-900">{value}</p>
      </Card>
    </Link>
  );
}
