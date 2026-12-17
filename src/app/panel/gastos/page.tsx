import type { Metadata } from "next";
import Link from "next/link";
import { houseWhere, requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/roles";
import { CATEGORIES, CATEGORY_LABELS, STATUS_LABELS } from "@/lib/expenses";
import { formatMoney, formatUsd } from "@/lib/money";
import { diffDays, formatDay, monthStart, today } from "@/lib/dates";
import { upcomingDues } from "@/lib/dues";
import { Badge, ButtonLink, Card, PageHeader, Select } from "@/components/ui";
import type { ExpenseCategory, ExpenseStatus } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { markPaid, skipRecurring } from "./actions";

export const metadata: Metadata = { title: "Gastos" };

export default async function GastosPage({
  searchParams,
}: PageProps<"/panel/gastos">) {
  const user = await requirePermission("expenses:read");
  const sp = await searchParams;
  const canWrite = can(user.role, "expenses:write");
  const hw = houseWhere(user);

  const t = today();
  const mes =
    typeof sp.mes === "string" && /^\d{4}-\d{2}$/.test(sp.mes)
      ? sp.mes
      : t.toISOString().slice(0, 7);
  const from = new Date(`${mes}-01T00:00:00Z`);
  const to = new Date(
    Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1),
  );
  const casa = typeof sp.casa === "string" ? sp.casa : "";
  const proveedor = typeof sp.proveedor === "string" ? sp.proveedor : "";
  const categoria = CATEGORIES.find((c) => c === sp.categoria);
  const estado: ExpenseStatus | undefined =
    sp.estado === "PENDIENTE" || sp.estado === "PAGADO" ? sp.estado : undefined;

  const houses = await db.house.findMany({
    where: hw,
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
  const suppliers = canWrite
    ? await db.supplier.findMany({
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      })
    : [];

  const where: Prisma.ExpenseWhereInput = {
    issueDate: { gte: from, lt: to },
    ...(casa === "comun" ? { houseId: null } : casa ? { houseId: casa } : {}),
    ...(categoria ? { category: categoria } : {}),
    ...(proveedor ? { supplierId: proveedor } : {}),
    ...(estado ? { status: estado } : {}),
    ...(Object.keys(hw).length ? { house: hw } : {}),
  };

  const [expenses, dues] = await Promise.all([
    db.expense.findMany({
      where,
      include: { house: { select: { name: true } } },
      orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
    }),
    upcomingDues(hw),
  ]);

  const total = expenses.reduce((s, e) => s + Number(e.amountUsd), 0);
  const byCat = new Map<ExpenseCategory, number>();
  for (const e of expenses)
    byCat.set(e.category, (byCat.get(e.category) ?? 0) + Number(e.amountUsd));

  const months = Array.from({ length: 12 }, (_, i) => {
    const d = monthStart(
      new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - i, 1)),
    );
    return {
      value: d.toISOString().slice(0, 7),
      label: new Intl.DateTimeFormat("es-UY", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(d),
    };
  });

  return (
    <>
      <PageHeader
        title="Gastos"
        description="Mantenimiento y servicios de cada casa, consolidados en USD"
        actions={
          <>
            <ButtonLink href="/panel/gastos/vencimientos" variant="secondary">
              Plan de vencimientos
            </ButtonLink>
            {canWrite && (
              <>
                <ButtonLink
                  href="/panel/gastos/recurrentes"
                  variant="secondary"
                >
                  Recurrentes
                </ButtonLink>
                <ButtonLink href="/panel/gastos/nuevo">Cargar gasto</ButtonLink>
              </>
            )}
          </>
        }
      />

      {dues.length > 0 && (
        <Card className="mb-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Próximos vencimientos (30 días)</h2>
            <Link
              href="/panel/gastos/vencimientos"
              className="text-sm font-medium text-teal-800 hover:underline"
            >
              Ver plan de los próximos meses
            </Link>
          </div>
          <ul className="divide-y divide-stone-100">
            {dues.map((d) => {
              const days = diffDays(d.dueDate, t);
              return (
                <li
                  key={`${d.kind}-${d.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium">
                      {d.description}{" "}
                      {d.kind === "recurrente" && (
                        <span className="text-xs font-normal text-stone-500">
                          (previsto, sin cargar)
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-stone-500">{d.houseName}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span>
                      {d.amount ? formatMoney(d.amount, d.currency) : "—"}
                    </span>
                    <Badge
                      tone={d.overdue ? "red" : days <= 3 ? "amber" : "stone"}
                    >
                      {d.overdue
                        ? `Vencido ${formatDay(d.dueDate)}`
                        : days === 0
                          ? "Vence hoy"
                          : days === 1
                            ? "Vence mañana"
                            : `Vence ${formatDay(d.dueDate)}`}
                    </Badge>
                    {canWrite &&
                      (d.kind === "gasto" ? (
                        <form action={markPaid.bind(null, d.id)}>
                          <button className="text-xs font-medium text-teal-800 hover:underline">
                            Marcar pagado
                          </button>
                        </form>
                      ) : (
                        <>
                          <Link
                            href={`/panel/gastos/nuevo?recurrente=${d.id}`}
                            className="text-xs font-medium text-teal-800 hover:underline"
                          >
                            Cargar
                          </Link>
                          <form action={skipRecurring.bind(null, d.id)}>
                            <button className="text-xs text-stone-500 hover:underline">
                              Saltear
                            </button>
                          </form>
                        </>
                      ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <form className="mb-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Select name="mes" defaultValue={mes} aria-label="Mes">
          {months.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </Select>
        <Select name="casa" defaultValue={casa} aria-label="Casa">
          <option value="">Todas las casas</option>
          {user.role !== "INVERSOR" && (
            <option value="comun">Común del complejo</option>
          )}
          {houses.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </Select>
        <Select
          name="categoria"
          defaultValue={categoria ?? ""}
          aria-label="Categoría"
        >
          <option value="">Todas las categorías</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </Select>
        {canWrite && (
          <Select
            name="proveedor"
            defaultValue={proveedor}
            aria-label="Proveedor"
          >
            <option value="">Todos los proveedores</option>
            {suppliers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        )}
        <Select name="estado" defaultValue={estado ?? ""} aria-label="Estado">
          <option value="">Todos los estados</option>
          <option value="PENDIENTE">Pendientes</option>
          <option value="PAGADO">Pagados</option>
        </Select>
        <button className="rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-medium hover:bg-stone-50">
          Filtrar
        </button>
      </form>

      <div className="mb-4 grid gap-4 sm:grid-cols-4">
        <Card>
          <p className="text-sm text-stone-500">Total del período</p>
          <p className="mt-1 text-2xl font-semibold">{formatUsd(total)}</p>
          <p className="text-xs text-stone-500">{expenses.length} gastos</p>
        </Card>
        {[...byCat.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([c, v]) => (
            <Card key={c}>
              <p className="text-sm text-stone-500">{CATEGORY_LABELS[c]}</p>
              <p className="mt-1 text-2xl font-semibold">{formatUsd(v)}</p>
            </Card>
          ))}
      </div>

      {expenses.length === 0 ? (
        <Card className="text-center text-sm text-stone-600">
          No hay gastos en este período.
        </Card>
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Casa</th>
                <th className="px-4 py-3">Concepto</th>
                <th className="px-4 py-3">Categoría</th>
                <th className="px-4 py-3 text-right">Original</th>
                <th className="px-4 py-3 text-right">USD</th>
                <th className="px-4 py-3">Estado</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((e) => (
                <tr
                  key={e.id}
                  className="border-b border-stone-100 last:border-0 hover:bg-stone-50"
                >
                  <td className="px-4 py-3 text-stone-600">
                    {formatDay(e.issueDate, { year: "2-digit" })}
                  </td>
                  <td className="px-4 py-3">{e.house?.name ?? "Común"}</td>
                  <td className="px-4 py-3 font-medium">
                    <Link
                      href={`/panel/gastos/${e.id}`}
                      className="text-teal-800 hover:underline"
                    >
                      {e.description}
                    </Link>
                    {e.provider && (
                      <span className="block text-xs font-normal text-stone-500">
                        {e.provider}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {CATEGORY_LABELS[e.category]}
                    {e.subcategory && (
                      <span className="block text-xs text-stone-500">
                        {e.subcategory}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {formatMoney(e.amount, e.currency)}
                  </td>
                  <td className="px-4 py-3 text-right font-medium">
                    {formatUsd(e.amountUsd)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={e.status === "PAGADO" ? "green" : "amber"}>
                      {STATUS_LABELS[e.status]}
                    </Badge>
                    {e.invoiceKey && (
                      <span className="ml-2 text-xs text-stone-500">
                        con factura
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
