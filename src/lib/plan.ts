import "server-only";
import { db } from "@/lib/db";
import { addDays, addMonths, today } from "@/lib/dates";
import { getRate, toUsd } from "@/lib/money";
import type { Currency } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";

export type PlanItem = {
  key: string;
  kind: "gasto" | "recurrente";
  id: string; // id del gasto o del gasto recurrente
  first: boolean; // para recurrentes: es el próximo vencimiento (se puede cargar o saltear)
  description: string;
  category: string;
  houseName: string;
  dueDate: Date;
  amount: number | null;
  currency: Currency;
  amountUsd: number | null;
  /** fijo = monto real del gasto cargado; historial = promedio de las últimas facturas; estimado = monto estimado del recurrente */
  source: "fijo" | "historial" | "estimado" | "sin-monto";
  overdue: boolean;
};

export type MonthTotal = {
  month: string; // YYYY-MM
  byCurrency: Partial<Record<Currency, number>>;
  usd: number;
  count: number;
  withoutAmount: number;
};

/**
 * Plan de vencimientos para los próximos `days` días: gastos pendientes con vencimiento (incluye vencidos)
 * y cada ocurrencia futura de los gastos recurrentes, con monto estimado según el historial.
 */
export async function buildPlan(houseFilter: Prisma.HouseWhereInput, days: number, houseId?: string) {
  const t = today();
  const limit = addDays(t, days);
  const scope = {
    ...(Object.keys(houseFilter).length ? { house: houseFilter } : {}),
    ...(houseId === "comun" ? { houseId: null } : houseId ? { houseId } : {}),
  };

  const [pending, recurring] = await Promise.all([
    db.expense.findMany({
      where: { status: "PENDIENTE", dueDate: { not: null, lte: limit }, ...scope },
      include: { house: { select: { name: true } } },
    }),
    db.recurringExpense.findMany({
      where: { active: true, nextDueDate: { lte: limit }, ...scope },
      include: {
        house: { select: { name: true } },
        expenses: { orderBy: { issueDate: "desc" }, take: 3, select: { amount: true, currency: true } },
      },
    }),
  ]);

  const rates = new Map<Currency, number | null>();
  for (const c of ["USD", "UYU", "ARS"] as Currency[]) rates.set(c, await getRate(c, t));
  const usd = (amount: number | null, c: Currency) => {
    const r = rates.get(c);
    return amount != null && r ? toUsd(amount, r) : null;
  };

  const items: PlanItem[] = pending.map((e) => {
    const amount = Number(e.amount);
    return {
      key: `g-${e.id}`,
      kind: "gasto",
      id: e.id,
      first: true,
      description: [e.subcategory, e.provider].filter(Boolean).join(" · ") || e.description,
      category: e.category,
      houseName: e.house?.name ?? "Común",
      dueDate: e.dueDate!,
      amount,
      currency: e.currency,
      amountUsd: Number(e.amountUsd),
      source: "fijo",
      overdue: e.dueDate! < t,
    };
  });

  for (const r of recurring) {
    const history = r.expenses.filter((x) => x.currency === r.currency).map((x) => Number(x.amount));
    let amount: number | null = null;
    let source: PlanItem["source"] = "sin-monto";
    if (history.length) {
      amount = Math.round((history.reduce((s, x) => s + x, 0) / history.length) * 100) / 100;
      source = "historial";
    } else if (r.estimatedAmount != null) {
      amount = Number(r.estimatedAmount);
      source = "estimado";
    }
    let due = r.nextDueDate;
    let n = 0;
    while (due <= limit && n < 60) {
      items.push({
        key: `r-${r.id}-${n}`,
        kind: "recurrente",
        id: r.id,
        first: n === 0,
        description: [r.subcategory, r.provider].filter(Boolean).join(" · ") || r.description,
        category: r.category,
        houseName: r.house?.name ?? "Común",
        dueDate: due,
        amount,
        currency: r.currency,
        amountUsd: usd(amount, r.currency),
        source,
        overdue: due < t,
      });
      n++;
      due = addMonths(r.nextDueDate, r.frequencyMonths * n);
    }
  }

  items.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime() || a.houseName.localeCompare(b.houseName));

  const months = new Map<string, MonthTotal>();
  for (const i of items) {
    // los vencidos se suman al mes actual: hay que pagarlos ya
    const m = (i.overdue ? t : i.dueDate).toISOString().slice(0, 7);
    const mt = months.get(m) ?? { month: m, byCurrency: {}, usd: 0, count: 0, withoutAmount: 0 };
    mt.count++;
    if (i.amount == null) mt.withoutAmount++;
    else mt.byCurrency[i.currency] = (mt.byCurrency[i.currency] ?? 0) + i.amount;
    mt.usd += i.amountUsd ?? 0;
    months.set(m, mt);
  }

  const used = new Set(items.filter((i) => i.amount != null).map((i) => i.currency));
  const missingRates = [...rates.entries()].filter(([c, r]) => r == null && used.has(c)).map(([c]) => c);
  return { items, months: [...months.values()].sort((a, b) => a.month.localeCompare(b.month)), missingRates, today: t };
}
