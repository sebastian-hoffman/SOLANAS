import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { houseWhere, requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { supplierOptions } from "@/lib/suppliers";
import { can } from "@/lib/roles";
import { formatDay, toDayString } from "@/lib/dates";
import { formatMoney, formatUsd } from "@/lib/money";
import { fileUrl } from "@/lib/storage";
import { invoiceAiEnabled } from "@/lib/invoice-ai";
import { CATEGORY_LABELS, STATUS_LABELS } from "@/lib/expenses";
import { Badge, Button, ButtonLink, Card, FormMessage, PageHeader } from "@/components/ui";
import { ExpenseForm } from "../expense-form";
import { deleteExpense, saveExpense } from "../actions";

export const metadata: Metadata = { title: "Gasto" };

export default async function GastoPage({ params, searchParams }: PageProps<"/panel/gastos/[id]">) {
  const user = await requirePermission("expenses:read");
  const { id } = await params;
  const { creado } = await searchParams;
  const hw = houseWhere(user);
  const e = await db.expense.findFirst({
    where: { id, ...(Object.keys(hw).length ? { house: hw } : {}) },
    include: { house: { select: { name: true } }, createdBy: { select: { name: true } } },
  });
  if (!e) notFound();
  const canWrite = can(user.role, "expenses:write");
  const invoiceUrl = e.invoiceKey ? fileUrl(e.invoiceKey) : null;

  return (
    <>
      <PageHeader
        title={e.description}
        description={`${e.house?.name ?? "Común del complejo"} · ${formatMoney(e.amount, e.currency)} · ${formatUsd(e.amountUsd)}`}
        actions={
          <>
            <Badge tone={e.status === "PAGADO" ? "green" : "amber"}>{STATUS_LABELS[e.status]}</Badge>
            <ButtonLink href="/panel/gastos" variant="secondary">
              Volver
            </ButtonLink>
          </>
        }
      />
      {creado && (
        <div className="mb-4">
          <FormMessage message="Gasto guardado" ok />
        </div>
      )}
      {canWrite ? (
        <ExpenseForm
          action={saveExpense.bind(null, e.id)}
          initial={{
            houseId: e.houseId ?? "",
            category: e.category,
            subcategory: e.subcategory ?? "",
            provider: e.provider ?? "",
            description: e.description,
            amount: e.amount.toString(),
            currency: e.currency,
            perUsd: e.perUsd.toString(),
            issueDate: toDayString(e.issueDate),
            dueDate: toDayString(e.dueDate),
            status: e.status,
            paidAt: toDayString(e.paidAt),
            invoiceKey: e.invoiceKey ?? "",
            invoiceContentType: e.invoiceContentType ?? "",
            invoiceName: e.invoiceName ?? "",
          }}
          houses={await db.house.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } })}
          suppliers={await supplierOptions()}
          isNew={false}
          aiEnabled={invoiceAiEnabled()}
          invoiceUrl={invoiceUrl}
        />
      ) : (
        <Card>
          <dl className="grid gap-4 text-sm sm:grid-cols-3">
            <Item label="Categoría" value={`${CATEGORY_LABELS[e.category]}${e.subcategory ? ` · ${e.subcategory}` : ""}`} />
            <Item label="Proveedor" value={e.provider ?? "—"} />
            <Item label="Fecha" value={formatDay(e.issueDate)} />
            <Item label="Vencimiento" value={formatDay(e.dueDate)} />
            <Item label="Tipo de cambio" value={`${Number(e.perUsd)} ${e.currency}/USD`} />
            <Item label="Pagado" value={formatDay(e.paidAt)} />
          </dl>
          {invoiceUrl && (
            <a href={invoiceUrl} target="_blank" className="mt-4 inline-block text-sm font-medium text-teal-800 hover:underline">
              Ver factura
            </a>
          )}
        </Card>
      )}
      <p className="mt-6 text-xs text-stone-500">
        Tipo de cambio aplicado: {Number(e.perUsd)} {e.currency} por USD
        {e.createdBy ? ` · Cargado por ${e.createdBy.name}` : ""} · {formatDay(e.createdAt, { timeZone: "America/Montevideo" })}
      </p>
      {canWrite && (
        <form action={deleteExpense.bind(null, e.id)} className="mt-8 border-t border-stone-200 pt-6">
          <Button variant="secondary" type="submit">
            Eliminar gasto
          </Button>
        </form>
      )}
    </>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-stone-500">{label}</dt>
      <dd className="mt-0.5 font-medium">{value}</dd>
    </div>
  );
}
