import "server-only";
import { db } from "@/lib/db";
import { addDays, today } from "@/lib/dates";
import type { Prisma } from "@/generated/prisma/client";

export type Due = {
  kind: "gasto" | "recurrente";
  id: string;
  description: string;
  houseName: string;
  dueDate: Date;
  amount: string | null;
  currency: string;
  overdue: boolean;
  remind: boolean; // dentro del período de aviso
};

/** Vencimientos próximos: gastos pendientes con vencimiento y gastos recurrentes aún no cargados. */
export async function upcomingDues(houseFilter: Prisma.HouseWhereInput, days = 30): Promise<Due[]> {
  const t = today();
  const limit = addDays(t, days);
  const [pending, recurring] = await Promise.all([
    db.expense.findMany({
      where: { status: "PENDIENTE", dueDate: { not: null, lte: limit }, ...houseFilterFor(houseFilter) },
      include: { house: { select: { name: true } } },
      orderBy: { dueDate: "asc" },
    }),
    db.recurringExpense.findMany({
      where: { active: true, nextDueDate: { lte: limit }, ...houseFilterFor(houseFilter) },
      include: { house: { select: { name: true } } },
      orderBy: { nextDueDate: "asc" },
    }),
  ]);
  const dues: Due[] = [
    ...pending.map((e) => ({
      kind: "gasto" as const,
      id: e.id,
      description: [e.subcategory, e.provider].filter(Boolean).join(" · ") || e.description,
      houseName: e.house?.name ?? "Común",
      dueDate: e.dueDate!,
      amount: e.amount.toString(),
      currency: e.currency,
      overdue: e.dueDate! < t,
      remind: true,
    })),
    ...recurring.map((r) => ({
      kind: "recurrente" as const,
      id: r.id,
      description: [r.subcategory, r.provider].filter(Boolean).join(" · ") || r.description,
      houseName: r.house?.name ?? "Común",
      dueDate: r.nextDueDate,
      amount: r.estimatedAmount?.toString() ?? null,
      currency: r.currency,
      overdue: r.nextDueDate < t,
      remind: r.nextDueDate <= addDays(t, r.reminderDays),
    })),
  ];
  return dues.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
}

/** Convierte un filtro de casas ({investors: …}) en filtro por relación house. */
function houseFilterFor(houseFilter: Prisma.HouseWhereInput) {
  return Object.keys(houseFilter).length ? { house: houseFilter } : {};
}
