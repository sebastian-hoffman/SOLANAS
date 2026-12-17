import type { Metadata } from "next";
import Link from "next/link";
import { houseWhere, requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { today } from "@/lib/dates";
import { formatUsd } from "@/lib/money";
import { CATEGORY_LABELS } from "@/lib/expenses";
import { Card, PageHeader } from "@/components/ui";
import { MonthlyChart } from "./charts";
import type { ExpenseCategory } from "@/generated/prisma/enums";

export const metadata: Metadata = { title: "Dashboard" };

const MONTHS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const DAY = 86_400_000;

/** Noches de [a,b) que caen dentro de [from,to). */
function overlapNights(a: Date, b: Date, from: Date, to: Date) {
  const s = Math.max(a.getTime(), from.getTime());
  const e = Math.min(b.getTime(), to.getTime());
  return Math.max(0, Math.round((e - s) / DAY));
}

export default async function DashboardPage({ searchParams }: PageProps<"/panel/dashboard">) {
  const user = await requirePermission("dashboard:read");
  const sp = await searchParams;
  const hw = houseWhere(user);
  const investor = user.role === "INVERSOR";
  const t = today();
  const currentYear = t.getUTCFullYear();
  const year = typeof sp.anio === "string" && /^\d{4}$/.test(sp.anio) ? Number(sp.anio) : currentYear;
  const yStart = new Date(Date.UTC(year, 0, 1));
  const yEnd = new Date(Date.UTC(year + 1, 0, 1));
  const refMonth = year === currentYear ? t.getUTCMonth() : 11;
  const mStart = new Date(Date.UTC(year, refMonth, 1));
  const mEnd = new Date(Date.UTC(year, refMonth + 1, 1));
  const mDays = Math.round((mEnd.getTime() - mStart.getTime()) / DAY);

  const [houses, bookings, expenses] = await Promise.all([
    db.house.findMany({ where: hw, orderBy: { name: "asc" }, select: { id: true, name: true, status: true } }),
    db.booking.findMany({
      where: { status: "CONFIRMADA", source: { not: "BLOQUEO" }, checkIn: { lt: yEnd }, checkOut: { gt: yStart }, house: hw },
      select: { houseId: true, checkIn: true, checkOut: true, amountUsd: true, source: true },
    }),
    db.expense.findMany({
      where: { issueDate: { gte: yStart, lt: yEnd }, ...(investor ? { house: hw } : {}) },
      select: { houseId: true, issueDate: true, amountUsd: true, category: true },
    }),
  ]);

  const monthly = MONTHS.map((m) => ({ month: m, ingresos: 0, gastos: 0 }));
  for (const b of bookings) {
    if (b.amountUsd && b.checkIn >= yStart) monthly[b.checkIn.getUTCMonth()].ingresos += Number(b.amountUsd);
  }
  for (const e of expenses) monthly[e.issueDate.getUTCMonth()].gastos += Number(e.amountUsd);
  for (const m of monthly) {
    m.ingresos = Math.round(m.ingresos);
    m.gastos = Math.round(m.gastos);
  }

  const rentable = houses.filter((h) => h.status === "EN_ALQUILER");
  const monthNights = bookings
    .filter((b) => rentable.some((h) => h.id === b.houseId))
    .reduce((s, b) => s + overlapNights(b.checkIn, b.checkOut, mStart, mEnd), 0);
  const occupancy = rentable.length ? monthNights / (rentable.length * mDays) : 0;

  const bySource = new Map<string, number>();
  for (const b of bookings) {
    const n = overlapNights(b.checkIn, b.checkOut, mStart, mEnd);
    if (n) bySource.set(b.source, (bySource.get(b.source) ?? 0) + n);
  }

  const yDays = Math.round((Math.min(yEnd.getTime(), t.getTime() + DAY) - yStart.getTime()) / DAY);
  const perHouse = houses.map((h) => {
    const hb = bookings.filter((b) => b.houseId === h.id);
    const income = hb.reduce((s, b) => s + (b.amountUsd && b.checkIn >= yStart ? Number(b.amountUsd) : 0), 0);
    const cost = expenses.filter((e) => e.houseId === h.id).reduce((s, e) => s + Number(e.amountUsd), 0);
    const occ = h.status === "EN_ALQUILER" && yDays > 0
      ? hb.reduce((s, b) => s + overlapNights(b.checkIn, b.checkOut, yStart, new Date(yStart.getTime() + yDays * DAY)), 0) / yDays
      : null;
    const monthOcc = h.status === "EN_ALQUILER" ? hb.reduce((s, b) => s + overlapNights(b.checkIn, b.checkOut, mStart, mEnd), 0) / mDays : null;
    return { ...h, income, cost, occ, monthOcc };
  });
  const common = expenses.filter((e) => !e.houseId).reduce((s, e) => s + Number(e.amountUsd), 0);

  const byCat = new Map<ExpenseCategory, number>();
  for (const e of expenses) byCat.set(e.category, (byCat.get(e.category) ?? 0) + Number(e.amountUsd));
  const catTotal = [...byCat.values()].reduce((a, b) => a + b, 0);

  const yearIncome = monthly.reduce((s, m) => s + m.ingresos, 0);
  const yearCost = monthly.reduce((s, m) => s + m.gastos, 0);
  const monthName = new Intl.DateTimeFormat("es-UY", { month: "long", timeZone: "UTC" }).format(mStart);
  const pct = (v: number) => `${Math.round(v * 100)}%`;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={investor ? "Tus casas" : "Todo el complejo · importes en USD"}
        actions={
          <div className="flex gap-2 text-sm">
            {[currentYear - 1, currentYear].map((y) => (
              <Link
                key={y}
                href={`?anio=${y}`}
                className={`rounded-full border px-3 py-1.5 ${y === year ? "border-teal-700 bg-teal-700 text-white" : "border-stone-300 bg-white"}`}
              >
                {y}
              </Link>
            ))}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label={`Ocupación ${monthName}`} value={pct(occupancy)} sub={`${rentable.length} casas en alquiler`} />
        <Kpi label={`Ingresos ${monthName}`} value={formatUsd(monthly[refMonth].ingresos)} sub="Por fecha de llegada" />
        <Kpi label={`Gastos ${monthName}`} value={formatUsd(monthly[refMonth].gastos)} sub="Consolidado UYU · USD · ARS" />
        <Kpi
          label={`Resultado ${year}`}
          value={formatUsd(yearIncome - yearCost)}
          sub={`Ingresos ${formatUsd(yearIncome)} · Gastos ${formatUsd(yearCost)}`}
        />
      </div>

      <Card className="mt-6">
        <h2 className="mb-3 font-semibold">Ingresos y gastos por mes ({year})</h2>
        <MonthlyChart data={monthly} />
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-stone-600">Ver como tabla</summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left">
              <thead className="text-xs uppercase text-stone-500">
                <tr>
                  <th className="py-1">Mes</th>
                  <th className="py-1 text-right">Ingresos</th>
                  <th className="py-1 text-right">Gastos</th>
                  <th className="py-1 text-right">Resultado</th>
                </tr>
              </thead>
              <tbody>
                {monthly.map((m) => (
                  <tr key={m.month} className="border-t border-stone-100">
                    <td className="py-1">{m.month}</td>
                    <td className="py-1 text-right">{formatUsd(m.ingresos)}</td>
                    <td className="py-1 text-right">{formatUsd(m.gastos)}</td>
                    <td className="py-1 text-right">{formatUsd(m.ingresos - m.gastos)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold">Ocupación por casa ({monthName})</h2>
          <ul className="flex flex-col gap-2">
            {perHouse
              .filter((h) => h.monthOcc != null)
              .sort((a, b) => b.monthOcc! - a.monthOcc!)
              .map((h) => (
                <li key={h.id} className="flex items-center gap-3 text-sm">
                  <span className="w-32 shrink-0 truncate">{h.name}</span>
                  <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-stone-100">
                    <span className="block h-full rounded-full bg-[#009488]" style={{ width: pct(Math.min(1, h.monthOcc!)) }} />
                  </span>
                  <span className="w-10 text-right font-medium">{pct(h.monthOcc!)}</span>
                </li>
              ))}
            {rentable.length === 0 && <li className="text-sm text-stone-600">No hay casas en alquiler.</li>}
          </ul>
          {bySource.size > 0 && (
            <p className="mt-4 text-xs text-stone-600">
              Noches por canal:{" "}
              {[...bySource.entries()]
                .map(([s, n]) => `${s === "AIRBNB" ? "Airbnb" : s === "BOOKING" ? "Booking" : "Directa"} ${n}`)
                .join(" · ")}
            </p>
          )}
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Gastos por categoría ({year})</h2>
          {catTotal === 0 ? (
            <p className="text-sm text-stone-600">Todavía no hay gastos cargados este año.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {[...byCat.entries()]
                .sort((a, b) => b[1] - a[1])
                .map(([c, v]) => (
                  <li key={c} className="flex items-center gap-3 text-sm">
                    <span className="w-32 shrink-0">{CATEGORY_LABELS[c]}</span>
                    <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-stone-100">
                      <span className="block h-full rounded-full bg-[#C9711F]" style={{ width: pct(v / catTotal) }} />
                    </span>
                    <span className="w-28 text-right font-medium">{formatUsd(v)}</span>
                  </li>
                ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-6 overflow-x-auto p-0">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
            <tr>
              <th className="px-4 py-3">Casa ({year})</th>
              <th className="px-4 py-3 text-right">Ingresos</th>
              <th className="px-4 py-3 text-right">Gastos</th>
              <th className="px-4 py-3 text-right">Resultado</th>
              <th className="px-4 py-3 text-right">Ocupación a la fecha</th>
            </tr>
          </thead>
          <tbody>
            {perHouse.map((h) => (
              <tr key={h.id} className="border-b border-stone-100">
                <td className="px-4 py-3 font-medium">
                  <Link href={`/panel/casas/${h.id}`} className="text-teal-800 hover:underline">
                    {h.name}
                  </Link>
                </td>
                <td className="px-4 py-3 text-right">{formatUsd(h.income)}</td>
                <td className="px-4 py-3 text-right">{formatUsd(h.cost)}</td>
                <td className={`px-4 py-3 text-right font-medium ${h.income - h.cost < 0 ? "text-red-700" : ""}`}>
                  {formatUsd(h.income - h.cost)}
                </td>
                <td className="px-4 py-3 text-right">{h.occ == null ? "—" : pct(h.occ)}</td>
              </tr>
            ))}
            {!investor && (
              <tr className="border-b border-stone-100 text-stone-600">
                <td className="px-4 py-3">Gastos comunes del complejo</td>
                <td className="px-4 py-3 text-right">—</td>
                <td className="px-4 py-3 text-right">{formatUsd(common)}</td>
                <td className="px-4 py-3 text-right">{formatUsd(-common)}</td>
                <td className="px-4 py-3 text-right">—</td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
      <p className="mt-3 text-xs text-stone-500">
        Los ingresos salen del importe cargado en cada reserva (Airbnb y Booking no lo envían por iCal: completalo en la reserva).
      </p>
    </>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <Card>
      <p className="text-sm capitalize text-stone-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-stone-500">{sub}</p>
    </Card>
  );
}
