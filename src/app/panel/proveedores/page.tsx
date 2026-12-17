import type { Metadata } from "next";
import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { addMonths, formatDay, today } from "@/lib/dates";
import { formatUsd } from "@/lib/money";
import { CATEGORY_LABELS } from "@/lib/expenses";
import { Badge, Card, Input, PageHeader } from "@/components/ui";
import { SupplierForm } from "./supplier-form";
import { saveSupplier } from "./actions";

export const metadata: Metadata = { title: "Proveedores" };

export default async function ProveedoresPage({ searchParams }: PageProps<"/panel/proveedores">) {
  await requirePermission("expenses:write");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const since = addMonths(today(), -12);

  const [suppliers, last12, pending, lastExpense] = await Promise.all([
    db.supplier.findMany({
      where: q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { taxId: { contains: q.replace(/[^0-9a-zA-Z]/g, ""), mode: "insensitive" } },
              { subcategory: { contains: q, mode: "insensitive" } },
            ],
          }
        : {},
      orderBy: [{ active: "desc" }, { name: "asc" }],
    }),
    db.expense.groupBy({
      by: ["supplierId"],
      where: { supplierId: { not: null }, issueDate: { gte: since } },
      _sum: { amountUsd: true },
      _count: true,
    }),
    db.expense.groupBy({
      by: ["supplierId"],
      where: { supplierId: { not: null }, status: "PENDIENTE" },
      _sum: { amountUsd: true },
    }),
    db.expense.groupBy({ by: ["supplierId"], where: { supplierId: { not: null } }, _max: { issueDate: true } }),
  ]);
  const stat = new Map(last12.map((r) => [r.supplierId, { usd: Number(r._sum.amountUsd ?? 0), count: r._count }]));
  const pend = new Map(pending.map((r) => [r.supplierId, Number(r._sum.amountUsd ?? 0)]));
  const last = new Map(lastExpense.map((r) => [r.supplierId, r._max.issueDate]));
  const total12 = [...stat.values()].reduce((s, x) => s + x.usd, 0);
  const top = suppliers
    .filter((s) => stat.get(s.id))
    .sort((a, b) => stat.get(b.id)!.usd - stat.get(a.id)!.usd)
    .slice(0, 5);

  return (
    <>
      <PageHeader title="Proveedores" description="A quién se le paga, con sus datos habituales para cargar gastos más rápido" />

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-4 font-semibold">Nuevo proveedor</h2>
          <SupplierForm action={saveSupplier.bind(null, null)} initial={{}} />
          <p className="mt-3 text-xs text-stone-500">
            También se dan de alta solos al cargar un gasto con un proveedor nuevo o al leer una factura.
          </p>
        </Card>
        <Card>
          <h2 className="font-semibold">Mayores proveedores</h2>
          <p className="mb-3 text-xs text-stone-500">Últimos 12 meses · total {formatUsd(total12)}</p>
          {top.length === 0 ? (
            <p className="text-sm text-stone-600">Todavía no hay gastos con proveedor.</p>
          ) : (
            <ol className="flex flex-col gap-3">
              {top.map((s) => {
                const v = stat.get(s.id)!.usd;
                const pct = total12 ? Math.round((v / total12) * 100) : 0;
                return (
                  <li key={s.id} className="text-sm">
                    <div className="flex justify-between gap-2">
                      <Link href={`/panel/proveedores/${s.id}`} className="font-medium hover:underline">
                        {s.name}
                      </Link>
                      <span>{formatUsd(v)}</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-stone-100" aria-hidden>
                      <div className="h-1.5 rounded-full bg-[#C9711F]" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="text-xs text-stone-500">{pct}% del gasto</p>
                  </li>
                );
              })}
            </ol>
          )}
        </Card>
      </div>

      <form className="mb-4 flex max-w-md gap-2">
        <Input name="q" defaultValue={q} placeholder="Buscar por nombre, RUT o tipo" aria-label="Buscar proveedor" />
        <button className="rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-medium hover:bg-stone-50">Buscar</button>
      </form>

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
            <tr>
              <th className="px-4 py-3">Proveedor</th>
              <th className="px-4 py-3">Rubro</th>
              <th className="px-4 py-3">Contacto</th>
              <th className="px-4 py-3 text-right">Gasto 12 meses</th>
              <th className="px-4 py-3 text-right">Pendiente</th>
              <th className="px-4 py-3">Último gasto</th>
            </tr>
          </thead>
          <tbody>
            {suppliers.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-stone-600">
                  {q ? "No hay proveedores que coincidan." : "Todavía no hay proveedores."}
                </td>
              </tr>
            )}
            {suppliers.map((s) => {
              const st = stat.get(s.id);
              const p = pend.get(s.id);
              return (
                <tr key={s.id} className="border-b border-stone-100 last:border-0">
                  <td className="px-4 py-3">
                    <Link href={`/panel/proveedores/${s.id}`} className="font-medium text-teal-800 hover:underline">
                      {s.name}
                    </Link>{" "}
                    {!s.active && <Badge>Inactivo</Badge>}
                    {s.taxId && <span className="block text-xs text-stone-500">RUT {s.taxId}</span>}
                  </td>
                  <td className="px-4 py-3 text-stone-700">
                    {[s.category ? CATEGORY_LABELS[s.category] : null, s.subcategory].filter(Boolean).join(" · ") || "—"}
                  </td>
                  <td className="px-4 py-3 text-stone-700">{[s.contactName, s.phone].filter(Boolean).join(" · ") || "—"}</td>
                  <td className="px-4 py-3 text-right">
                    {st ? formatUsd(st.usd) : "—"}
                    {st && <span className="block text-xs text-stone-500">{st.count} {st.count === 1 ? "gasto" : "gastos"}</span>}
                  </td>
                  <td className="px-4 py-3 text-right">{p ? <span className="text-amber-800">{formatUsd(p)}</span> : "—"}</td>
                  <td className="px-4 py-3 text-stone-700">{formatDay(last.get(s.id) ?? null)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </>
  );
}
