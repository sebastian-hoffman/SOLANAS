"use client";

import { useActionState, useRef } from "react";
import type { CountState } from "../../actions";
import { Button, FormMessage } from "@/components/ui";

type Row = {
  id: string;
  name: string;
  category: string;
  unit: string;
  defaultQty: number;
  expected: number | null;
  current: number | null;
};

export function CountForm({ action, rows }: { action: (p: CountState, fd: FormData) => Promise<CountState>; rows: Row[] }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const form = useRef<HTMLFormElement>(null);
  const categories = [...new Set(rows.map((r) => r.category))];

  function fillAll() {
    for (const r of rows) {
      const input = form.current?.elements.namedItem(`current_${r.id}`) as HTMLInputElement | null;
      const exp = form.current?.elements.namedItem(`expected_${r.id}`) as HTMLInputElement | null;
      if (input && input.value === "") input.value = exp?.value || String(r.defaultQty);
    }
  }

  return (
    <form ref={form} action={formAction} className="flex flex-col gap-6">
      {categories.map((cat) => (
        <section key={cat} className="rounded-lg border border-stone-200 bg-white">
          <h2 className="border-b border-stone-100 px-4 py-3 text-sm font-semibold">{cat}</h2>
          <div className="grid grid-cols-[1fr_5.5rem_5.5rem] items-center gap-x-3 px-4 pt-2 text-xs text-stone-500">
            <span />
            <span className="text-center">Hay</span>
            <span className="text-center">Debería haber</span>
          </div>
          <ul>
            {rows
              .filter((r) => r.category === cat)
              .map((r) => (
                <li key={r.id} className="grid grid-cols-[1fr_5.5rem_5.5rem] items-center gap-x-3 px-4 py-2">
                  <label htmlFor={`current_${r.id}`} className="text-sm">
                    {r.name}
                    {r.unit !== "unidades" && <span className="text-xs text-stone-500"> ({r.unit})</span>}
                  </label>
                  <input
                    id={`current_${r.id}`}
                    name={`current_${r.id}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    defaultValue={r.current ?? ""}
                    className="h-11 w-full rounded-md border border-stone-300 text-center text-base focus:border-teal-600 focus:outline-none"
                  />
                  <input
                    name={`expected_${r.id}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    aria-label={`${r.name}: debería haber`}
                    placeholder={String(r.defaultQty)}
                    defaultValue={r.expected ?? ""}
                    className="h-11 w-full rounded-md border border-stone-200 bg-stone-50 text-center text-base text-stone-600 focus:border-teal-600 focus:outline-none"
                  />
                </li>
              ))}
          </ul>
        </section>
      ))}
      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-stone-200 bg-stone-50/95 py-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : "Guardar control"}
        </Button>
        <Button type="button" variant="secondary" onClick={fillAll}>
          Completar vacíos con lo estándar
        </Button>
        <FormMessage message={state?.error ?? state?.ok} ok={!!state?.ok} />
      </div>
    </form>
  );
}
