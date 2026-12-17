import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { addMonths, formatDay, monthStart, today } from "@/lib/dates";
import { formatMoney, formatUsd } from "@/lib/money";
import { STATUS_LABELS } from "@/lib/expenses";
import { Badge, ButtonLink, Card, PageHeader, Select } from "@/components/ui";
import { SupplierForm } from "../supplier-form";
import {
  deleteSupplier,
  mergeSupplier,
  saveSupplier,
  toggleSupplier,
} from "../actions";

export const metadata: Metadata = { title: "Proveedor" };

function monthLabel(d: Date) {
  return new Intl.DateTimeFormat("es-UY", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  }).format(d);
}

export default async function ProveedorPage({
  params,
}: PageProps<"/panel/proveedores/[id]">) {
  await requirePermission("expenses:write");
  const { id } = await params;
  const s = await db.supplier.findUnique({ where: { id } });
  if (!s) notFound();

  const t = today();
  const from = monthStart(addMonths(t, -11));
  const [expenses, recurring, others] = await Promise.all([
    db.expense.findMany({
      where: { supplierId: id },
      include: { house: { select: { name: true } } },
      orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
    }),
    db.recurringExpense.findMany({
      where: { supplierId: id },
      include: { house: { select: { name: true } } },
    }),
    db.supplier.findMany({
      where: { NOT: { id } },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const recent = expenses.filter((e) => e.issueDate >= from);
  const total12 = recent.reduce((a, e) => a + Number(e.amountUsd), 0);
  const pending = expenses.filter((e) => e.status === "PENDIENTE");

  // Promedio por factura en cada moneda (para saber cuánto suele cobrar).
  const byCur = new Map<string, { sum: number; n: number }>();
  for (const e of recent) {
    const x = byCur.get(e.currency) ?? { sum: 0, n: 0 };
    x.sum += Number(e.amount);
    x.n++;
    byCur.set(e.currency, x);
  }

  const months = Array.from({ length: 12 }, (_, i) => {
    const m = monthStart(addMonths(from, i));
    const next = monthStart(addMonths(m, 1));
    const usd = recent
      .filter((e) => e.issueDate >= m && e.issueDate < next)
      .reduce((a, e) => a + Number(e.amountUsd), 0);
    return { m, usd };
  });
  const maxMonth = Math.max(...months.map((x) => x.usd), 1);

  const byHouse = new Map<string, number>();
  for (const e of recent)
    byHouse.set(
      e.house?.name ?? "Común",
      (byHouse.get(e.house?.name ?? "Común") ?? 0) + Number(e.amountUsd),
    );

  return (
    <>
      <PageHeader
        title={s.name}
        description={
          [s.taxId ? `RUT ${s.taxId}` : null, s.contactName, s.phone]
            .filter(Boolean)
            .join(" · ") || undefined
        }
        actions={
          <>
            {!s.active && <Badge>Inactivo</Badge>}
            <ButtonLink href={`/panel/gastos/nuevo?proveedor=${s.id}`}>
              Cargar gasto
            </ButtonLink>
            <ButtonLink href="/panel/proveedores" variant="secondary">
              Volver
            </ButtonLink>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <Card>
          <p className="text-sm text-stone-500">Gasto últimos 12 meses</p>
          <p className="mt-1 text-2xl font-semibold">{formatUsd(total12)}</p>
          <p className="text-xs text-stone-500">
            {recent.length} {recent.length === 1 ? "gasto" : "gastos"}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-stone-500">Promedio por factura</p>
          <p className="mt-1 text-lg font-semibold">
            {byCur.size
              ? [...byCur.entries()]
                  .map(([c, x]) =>
                    formatMoney(Math.round((x.sum / x.n) * 100) / 100, c),
                  )
                  .join(" · ")
              : "—"}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-stone-500">Pendiente de pago</p>
          <p
            className={`mt-1 text-2xl font-semibold ${pending.length ? "text-amber-800" : ""}`}
          >
            {formatUsd(pending.reduce((a, e) => a + Number(e.amountUsd), 0))}
          </p>
          <p className="text-xs text-stone-500">
            {pending.length} {pending.length === 1 ? "factura" : "facturas"}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-stone-500">Por casa (12 meses)</p>
          <ul className="mt-1 text-sm">
            {[...byHouse.entries()]
              .sort((a, b) => b[1] - a[1])
              .slice(0, 4)
              .map(([h, v]) => (
                <li key={h} className="flex justify-between gap-2">
                  <span>{h}</span>
                  <span>{formatUsd(v)}</span>
                </li>
              ))}
            {byHouse.size === 0 && <li className="text-stone-500">—</li>}
          </ul>
        </Card>
      </div>

      <Card className="mb-6">
        <h2 className="mb-4 font-semibold">Gasto por mes (USD)</h2>
        <div
          className="flex items-end gap-2"
          role="img"
          aria-label="Gasto mensual en USD de los últimos 12 meses"
        >
          {months.map(({ m, usd }) => (
            <div
              key={m.toISOString()}
              className="flex flex-1 flex-col items-center gap-1"
              title={`${monthLabel(m)}: ${formatUsd(usd)}`}
            >
              <div className="flex h-28 w-full items-end">
                <div
                  className="w-full rounded-t bg-[#C9711F]"
                  style={{
                    height: usd ? `${Math.max(4, (usd / maxMonth) * 100)}%` : 0,
                  }}
                />
              </div>
              <span className="text-[10px] text-stone-500">
                {monthLabel(m)}
              </span>
            </div>
          ))}
        </div>
      </Card>

      <Card className="mb-6">
        <h2 className="mb-4 font-semibold">Datos</h2>
        <SupplierForm
          action={saveSupplier.bind(null, s.id)}
          initial={{
            name: s.name,
            taxId: s.taxId ?? "",
            category: s.category ?? "",
            subcategory: s.subcategory ?? "",
            currency: s.currency ?? "",
            contactName: s.contactName ?? "",
            phone: s.phone ?? "",
            email: s.email ?? "",
            paymentInfo: s.paymentInfo ?? "",
            notes: s.notes ?? "",
          }}
        />
      </Card>
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3 overflow-x-auto p-0">
          <h2 className="px-5 pt-5 font-semibold">Gastos</h2>
          <table className="mt-3 w-full min-w-[520px] text-left text-sm">
            <thead className="border-y border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-2">Fecha</th>
                <th className="px-4 py-2">Gasto</th>
                <th className="px-4 py-2 text-right">Importe</th>
                <th className="px-4 py-2">Estado</th>
              </tr>
            </thead>
            <tbody>
              {expenses.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-6 text-center text-stone-600"
                  >
                    Sin gastos todavía.
                  </td>
                </tr>
              )}
              {expenses.slice(0, 30).map((e) => (
                <tr
                  key={e.id}
                  className="border-b border-stone-100 last:border-0"
                >
                  <td className="px-4 py-2 whitespace-nowrap">
                    {formatDay(e.issueDate)}
                  </td>
                  <td className="px-4 py-2">
                    <Link
                      href={`/panel/gastos/${e.id}`}
                      className="text-teal-800 hover:underline"
                    >
                      {e.description}
                    </Link>
                    <span className="block text-xs text-stone-500">
                      {e.house?.name ?? "Común"}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-right whitespace-nowrap">
                    {formatMoney(e.amount, e.currency)}
                  </td>
                  <td className="px-4 py-2">
                    <Badge tone={e.status === "PAGADO" ? "green" : "amber"}>
                      {STATUS_LABELS[e.status]}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {recurring.length > 0 && (
            <div className="border-t border-stone-200 px-5 py-4 text-sm">
              <h3 className="mb-2 font-semibold">Gastos recurrentes</h3>
              <ul className="flex flex-col gap-1">
                {recurring.map((r) => (
                  <li key={r.id}>
                    {r.description} · {r.house?.name ?? "Común"} · próximo{" "}
                    {formatDay(r.nextDueDate)}
                    {!r.active && " (pausado)"}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card className="flex flex-col gap-4 text-sm">
            <form
              action={toggleSupplier.bind(null, s.id, !s.active)}
              className="flex items-center justify-between gap-3"
            >
              <span className="text-stone-600">
                {s.active
                  ? "Desactivarlo lo saca de las sugerencias al cargar gastos."
                  : "Está inactivo: no aparece al cargar gastos."}
              </span>
              <button className="whitespace-nowrap font-medium text-teal-800 hover:underline">
                {s.active ? "Desactivar" : "Reactivar"}
              </button>
            </form>
            {others.length > 0 && (
              <form
                action={mergeSupplier.bind(null, s.id)}
                className="flex flex-col gap-2"
              >
                <label htmlFor="merge" className="text-stone-600">
                  ¿Está duplicado? Pasá sus gastos a otro proveedor y eliminalo:
                </label>
                <div className="flex gap-2">
                  <Select id="merge" name="targetId" defaultValue="">
                    <option value="" disabled>
                      Elegí el proveedor correcto
                    </option>
                    {others.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </Select>
                  <button className="whitespace-nowrap rounded-md border border-stone-300 px-3 font-medium hover:bg-stone-50">
                    Unir
                  </button>
                </div>
              </form>
            )}
            {expenses.length === 0 && recurring.length === 0 && (
              <form action={deleteSupplier.bind(null, s.id)}>
                <button className="font-medium text-red-700 hover:underline">
                  Eliminar proveedor
                </button>
              </form>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
