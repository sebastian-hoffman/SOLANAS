import type { Metadata } from "next";
import Link from "next/link";
import { houseWhere, requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/roles";
import { CATEGORY_LABELS } from "@/lib/expenses";
import { formatMoney, formatUsd } from "@/lib/money";
import { diffDays, formatDay } from "@/lib/dates";
import { buildPlan, type PlanItem } from "@/lib/plan";
import { Badge, ButtonLink, Card, PageHeader, Select } from "@/components/ui";
import type { ExpenseCategory } from "@/generated/prisma/enums";
import { markPaid, skipRecurring } from "../actions";

export const metadata: Metadata = { title: "Plan de vencimientos" };

const HORIZONS = [30, 60, 90, 180];

const SOURCE_LABEL: Record<PlanItem["source"], string> = {
  fijo: "Factura cargada",
  historial: "Estimado por las últimas facturas",
  estimado: "Monto estimado del recurrente",
  "sin-monto": "Sin monto estimado",
};

function monthLabel(m: string) {
  const s = new Intl.DateTimeFormat("es-UY", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${m}-01T00:00:00Z`),
  );
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function currencies(by: Partial<Record<string, number>>) {
  const parts = Object.entries(by).map(([c, v]) => formatMoney(v!, c));
  return parts.length ? parts.join(" + ") : "—";
}

export default async function VencimientosPage({ searchParams }: PageProps<"/panel/gastos/vencimientos">) {
  const user = await requirePermission("expenses:read");
  const sp = await searchParams;
  const canWrite = can(user.role, "expenses:write");
  const hw = houseWhere(user);
  const dias = HORIZONS.find((h) => String(h) === sp.dias) ?? 90;
  const casa = typeof sp.casa === "string" ? sp.casa : "";

  const [houses, plan] = await Promise.all([
    db.house.findMany({ where: hw, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    buildPlan(hw, dias, casa || undefined),
  ]);
  const { items, months, missingRates, today: t } = plan;

  const totalUsd = months.reduce((s, m) => s + m.usd, 0);
  const overdue = items.filter((i) => i.overdue);
  const next7 = items.filter((i) => !i.overdue && diffDays(i.dueDate, t) <= 7);
  const withoutAmount = items.filter((i) => i.amount == null).length;

  const groups = new Map<string, PlanItem[]>();
  for (const i of items) {
    const g = i.overdue ? "vencidos" : i.dueDate.toISOString().slice(0, 7);
    groups.set(g, [...(groups.get(g) ?? []), i]);
  }

  return (
    <>
      <PageHeader
        title="Plan de vencimientos"
        description="Qué hay que pagar en los próximos meses, con montos estimados según las facturas anteriores"
        actions={
          <>
            {canWrite && (
              <ButtonLink href="/panel/gastos/recurrentes" variant="secondary">
                Recurrentes
              </ButtonLink>
            )}
            <ButtonLink href="/panel/gastos" variant="secondary">
              Volver a gastos
            </ButtonLink>
          </>
        }
      />

      <form className="mb-4 grid gap-3 sm:grid-cols-4">
        <Select name="dias" defaultValue={String(dias)} aria-label="Período">
          {HORIZONS.map((h) => (
            <option key={h} value={h}>
              Próximos {h} días
            </option>
          ))}
        </Select>
        <Select name="casa" defaultValue={casa} aria-label="Casa">
          <option value="">Todas las casas</option>
          {user.role !== "INVERSOR" && <option value="comun">Común del complejo</option>}
          {houses.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </Select>
        <button className="rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-medium hover:bg-stone-50">Ver plan</button>
      </form>

      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <Card>
          <p className="text-sm text-stone-500">A pagar en {dias} días</p>
          <p className="mt-1 text-2xl font-semibold">{formatUsd(totalUsd)}</p>
          <p className="text-xs text-stone-500">{items.length} vencimientos</p>
        </Card>
        <Card>
          <p className="text-sm text-stone-500">Vencidos</p>
          <p className={`mt-1 text-2xl font-semibold ${overdue.length ? "text-red-700" : ""}`}>{overdue.length}</p>
          <p className="text-xs text-stone-500">{formatUsd(overdue.reduce((s, i) => s + (i.amountUsd ?? 0), 0))}</p>
        </Card>
        <Card>
          <p className="text-sm text-stone-500">Próximos 7 días</p>
          <p className="mt-1 text-2xl font-semibold">{next7.length}</p>
          <p className="text-xs text-stone-500">{formatUsd(next7.reduce((s, i) => s + (i.amountUsd ?? 0), 0))}</p>
        </Card>
        <Card>
          <p className="text-sm text-stone-500">Sin monto estimado</p>
          <p className="mt-1 text-2xl font-semibold">{withoutAmount}</p>
          <p className="text-xs text-stone-500">{withoutAmount ? "No suman al total" : "Todos tienen monto"}</p>
        </Card>
      </div>

      {missingRates.length > 0 && (
        <p className="mb-4 rounded-md bg-amber-50 px-4 py-2 text-sm text-amber-800">
          No hay tipo de cambio para {missingRates.join(", ")}: esos montos no se suman en USD. Cargá un gasto en esa moneda con el tipo de cambio para tenerlo.
        </p>
      )}

      {months.length > 0 && (
        <Card className="mb-6 overflow-x-auto p-0">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3">Mes</th>
                <th className="px-4 py-3 text-right">Vencimientos</th>
                <th className="px-4 py-3 text-right">Por moneda</th>
                <th className="px-4 py-3 text-right">Total en USD</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.month} className="border-b border-stone-100 last:border-0">
                  <td className="px-4 py-3 font-medium">{monthLabel(m.month)}</td>
                  <td className="px-4 py-3 text-right">
                    {m.count}
                    {m.withoutAmount > 0 && <span className="text-xs text-stone-500"> ({m.withoutAmount} sin monto)</span>}
                  </td>
                  <td className="px-4 py-3 text-right">{currencies(m.byCurrency)}</td>
                  <td className="px-4 py-3 text-right font-semibold">{formatUsd(m.usd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-stone-100 px-4 py-2 text-xs text-stone-500">
            Los vencidos se suman al mes actual. USD al tipo de cambio de hoy.
          </p>
        </Card>
      )}

      {items.length === 0 ? (
        <Card>
          <p className="text-sm text-stone-600">
            No hay vencimientos en los próximos {dias} días. Para planificar servicios como luz, agua o internet,{" "}
            <Link href="/panel/gastos/recurrentes" className="font-medium text-teal-800 hover:underline">
              cargalos como gastos recurrentes
            </Link>
            .
          </p>
        </Card>
      ) : (
        [...groups.entries()].map(([g, list]) => (
          <Card key={g} className="mb-4">
            <h2 className={`mb-3 font-semibold ${g === "vencidos" ? "text-red-700" : ""}`}>
              {g === "vencidos" ? "Vencidos sin pagar" : monthLabel(g)}
            </h2>
            <ul className="divide-y divide-stone-100">
              {list.map((i) => {
                const days = diffDays(i.dueDate, t);
                return (
                  <li key={i.key} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium">{i.description}</p>
                      <p className="text-xs text-stone-500">
                        {i.houseName} · {CATEGORY_LABELS[i.category as ExpenseCategory]} ·{" "}
                        {i.kind === "gasto" ? "Factura cargada" : "Previsto, sin cargar"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-right" title={SOURCE_LABEL[i.source]}>
                        {i.amount != null ? (
                          <>
                            {i.source === "fijo" ? "" : "≈ "}
                            {formatMoney(i.amount, i.currency)}
                          </>
                        ) : (
                          <span className="text-stone-400">sin monto</span>
                        )}
                        {i.source === "historial" && <span className="block text-xs text-stone-500">según últimas facturas</span>}
                      </span>
                      <Badge tone={i.overdue ? "red" : days <= 3 ? "amber" : "stone"}>
                        {i.overdue
                          ? `Venció ${formatDay(i.dueDate)}`
                          : days === 0
                            ? "Vence hoy"
                            : days === 1
                              ? "Vence mañana"
                              : `Vence ${formatDay(i.dueDate)}`}
                      </Badge>
                      {canWrite &&
                        (i.kind === "gasto" ? (
                          <form action={markPaid.bind(null, i.id)}>
                            <button className="text-xs font-medium text-teal-800 hover:underline">Marcar pagado</button>
                          </form>
                        ) : i.first ? (
                          <>
                            <Link
                              href={`/panel/gastos/nuevo?recurrente=${i.id}`}
                              className="text-xs font-medium text-teal-800 hover:underline"
                            >
                              Cargar factura
                            </Link>
                            <form action={skipRecurring.bind(null, i.id)}>
                              <button className="text-xs text-stone-500 hover:underline">Saltear</button>
                            </form>
                          </>
                        ) : null)}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        ))
      )}
    </>
  );
}
