import "server-only";
import { db } from "@/lib/db";
import type { Currency } from "@/generated/prisma/enums";

export const CURRENCIES: Currency[] = ["UYU", "USD", "ARS"];

export function formatMoney(amount: number | string | { toString(): string } | null | undefined, currency: string) {
  if (amount == null) return "—";
  const n = Number(amount.toString());
  return `${currency} ${new Intl.NumberFormat("es-UY", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n)}`;
}

export function formatUsd(amount: number | string | { toString(): string } | null | undefined) {
  if (amount == null) return "—";
  return `USD ${new Intl.NumberFormat("es-UY", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(amount.toString()))}`;
}

/**
 * Tipo de cambio (unidades de moneda por 1 USD) para un día.
 * 1) USD = 1. 2) Si ya está guardado para ese día, se usa. 3) Se consulta un servicio público
 * (open.er-api.com) y se guarda. 4) Si falla, se usa el último guardado. Devuelve null si no hay nada.
 */
export async function getRate(currency: Currency, day: Date): Promise<number | null> {
  if (currency === "USD") return 1;
  const stored = await db.exchangeRate.findUnique({ where: { date_currency: { date: day, currency } } });
  if (stored) return Number(stored.perUsd);

  const isRecent = Date.now() - day.getTime() < 3 * 86_400_000;
  if (isRecent) {
    try {
      const res = await fetch("https://open.er-api.com/v6/latest/USD", { signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        const json = (await res.json()) as { rates?: Record<string, number> };
        for (const c of ["UYU", "ARS"] as const) {
          const v = json.rates?.[c];
          if (v) {
            await db.exchangeRate.upsert({
              where: { date_currency: { date: day, currency: c } },
              create: { date: day, currency: c, perUsd: v, source: "open.er-api.com" },
              update: {},
            });
          }
        }
        const v = json.rates?.[currency];
        if (v) return v;
      }
    } catch {
      // sin conexión: se usa el último guardado
    }
  }

  const last = await db.exchangeRate.findFirst({
    where: { currency, date: { lte: day } },
    orderBy: { date: "desc" },
  });
  if (last) return Number(last.perUsd);
  const any = await db.exchangeRate.findFirst({ where: { currency }, orderBy: { date: "desc" } });
  return any ? Number(any.perUsd) : null;
}

export async function saveManualRate(currency: Currency, day: Date, perUsd: number) {
  if (currency === "USD") return;
  await db.exchangeRate.upsert({
    where: { date_currency: { date: day, currency } },
    create: { date: day, currency, perUsd, source: "manual" },
    update: { perUsd, source: "manual" },
  });
}

export function toUsd(amount: number, perUsd: number) {
  return Math.round((amount / perUsd) * 100) / 100;
}
