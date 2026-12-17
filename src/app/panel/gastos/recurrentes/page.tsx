import type { Metadata } from "next";
import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { supplierOptions } from "@/lib/suppliers";
import { formatDay, toDayString } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { CATEGORY_LABELS } from "@/lib/expenses";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
import { RecurringForm } from "./recurring-form";
import { saveRecurring, toggleRecurring } from "../actions";

export const metadata: Metadata = { title: "Gastos recurrentes" };

export default async function RecurrentesPage({ searchParams }: PageProps<"/panel/gastos/recurrentes">) {
  await requirePermission("expenses:write");
  const { editar } = await searchParams;
  const [items, houses] = await Promise.all([
    db.recurringExpense.findMany({
      include: { house: { select: { name: true } } },
      orderBy: [{ active: "desc" }, { nextDueDate: "asc" }],
    }),
    db.house.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const editing = items.find((i) => i.id === editar);

  return (
    <>
      <PageHeader
        title="Gastos recurrentes"
        description="Servicios y gastos fijos: la plataforma avisa antes de cada vencimiento"
        actions={
          <ButtonLink href="/panel/gastos" variant="secondary">
            Volver a gastos
          </ButtonLink>
        }
      />
      <Card className="mb-6">
        <h2 className="mb-4 font-semibold">{editing ? `Editar: ${editing.description}` : "Nuevo gasto recurrente"}</h2>
        <RecurringForm
          key={editing?.id ?? "nuevo"}
          action={saveRecurring.bind(null, editing?.id ?? null)}
          houses={houses}
        suppliers={await supplierOptions()}
          initial={
            editing
              ? {
                  id: editing.id,
                  houseId: editing.houseId ?? "",
                  category: editing.category,
                  subcategory: editing.subcategory ?? "",
                  provider: editing.provider ?? "",
                  description: editing.description,
                  estimatedAmount: editing.estimatedAmount?.toString() ?? "",
                  currency: editing.currency,
                  frequencyMonths: String(editing.frequencyMonths),
                  nextDueDate: toDayString(editing.nextDueDate),
                  reminderDays: String(editing.reminderDays),
                }
              : {}
          }
        />
      </Card>
      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
            <tr>
              <th className="px-4 py-3">Gasto</th>
              <th className="px-4 py-3">Casa</th>
              <th className="px-4 py-3">Cada</th>
              <th className="px-4 py-3 text-right">Estimado</th>
              <th className="px-4 py-3">Próximo venc.</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-stone-600">
                  Todavía no hay gastos recurrentes. También podés marcarlos al cargar una factura.
                </td>
              </tr>
            )}
            {items.map((r) => (
              <tr key={r.id} className="border-b border-stone-100 last:border-0">
                <td className="px-4 py-3">
                  <Link href={`?editar=${r.id}`} className="font-medium text-teal-800 hover:underline">
                    {r.description}
                  </Link>
                  <span className="block text-xs text-stone-500">
                    {CATEGORY_LABELS[r.category]}
                    {r.subcategory ? ` · ${r.subcategory}` : ""}
                    {r.provider ? ` · ${r.provider}` : ""}
                  </span>
                </td>
                <td className="px-4 py-3">{r.house?.name ?? "Común"}</td>
                <td className="px-4 py-3">{r.frequencyMonths === 1 ? "mes" : `${r.frequencyMonths} meses`}</td>
                <td className="px-4 py-3 text-right">{r.estimatedAmount ? formatMoney(r.estimatedAmount, r.currency) : "—"}</td>
                <td className="px-4 py-3">{r.active ? formatDay(r.nextDueDate) : <Badge>Pausado</Badge>}</td>
                <td className="px-4 py-3 text-right">
                  <form action={toggleRecurring.bind(null, r.id, !r.active)}>
                    <button className="text-xs text-stone-600 hover:underline">{r.active ? "Pausar" : "Reactivar"}</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
