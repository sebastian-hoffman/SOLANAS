"use client";

import { useActionState } from "react";
import type { RecurringState } from "../actions";
import { Button, Field, FormMessage, Input, Select } from "@/components/ui";
import { CATEGORY_LABELS, SUBCATEGORY_SUGGESTIONS } from "@/lib/expenses";
import { SupplierInput, type SupplierChoice } from "@/components/supplier-input";

export function RecurringForm({
  action,
  initial,
  houses,
  suppliers,
}: {
  action: (prev: RecurringState, fd: FormData) => Promise<RecurringState>;
  initial: Record<string, string>;
  houses: { id: string; name: string }[];
  suppliers: SupplierChoice[];
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form key={state?.ok ?? "f"} action={formAction} className="grid gap-4 sm:grid-cols-3">
      <Field label="Casa" htmlFor="r-house">
        <Select id="r-house" name="houseId" defaultValue={initial.houseId ?? ""}>
          <option value="">Común del complejo</option>
          {houses.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Categoría" htmlFor="r-cat">
        <Select id="r-cat" name="category" defaultValue={initial.category || "SERVICIO"}>
          {Object.entries(CATEGORY_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Tipo" htmlFor="r-sub">
        <Input id="r-sub" name="subcategory" list="r-subcats" defaultValue={initial.subcategory} />
        <datalist id="r-subcats">
          {SUBCATEGORY_SUGGESTIONS.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </Field>
      <Field label="Proveedor" htmlFor="r-prov">
        <SupplierInput id="r-prov" suppliers={suppliers} defaultValue={initial.provider} />
      </Field>
      <Field label="Descripción" htmlFor="r-desc" className="sm:col-span-2">
        <Input id="r-desc" name="description" defaultValue={initial.description} required />
      </Field>
      <Field label="Importe estimado" htmlFor="r-amt">
        <Input id="r-amt" name="estimatedAmount" inputMode="decimal" defaultValue={initial.estimatedAmount} />
      </Field>
      <Field label="Moneda" htmlFor="r-cur">
        <Select id="r-cur" name="currency" defaultValue={initial.currency || "UYU"}>
          <option value="UYU">UYU</option>
          <option value="USD">USD</option>
          <option value="ARS">ARS</option>
        </Select>
      </Field>
      <Field label="Se repite cada" htmlFor="r-freq">
        <Select id="r-freq" name="frequencyMonths" defaultValue={initial.frequencyMonths || "1"}>
          <option value="1">1 mes</option>
          <option value="2">2 meses</option>
          <option value="3">3 meses</option>
          <option value="6">6 meses</option>
          <option value="12">12 meses</option>
        </Select>
      </Field>
      <Field label="Próximo vencimiento" htmlFor="r-next">
        <Input id="r-next" name="nextDueDate" type="date" defaultValue={initial.nextDueDate} required />
      </Field>
      <Field label="Avisar días antes" htmlFor="r-rem">
        <Input id="r-rem" name="reminderDays" type="number" min={0} max={30} defaultValue={initial.reminderDays || "3"} />
      </Field>
      <div className="flex items-end gap-3 sm:col-span-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : initial.id ? "Guardar cambios" : "Agregar recurrente"}
        </Button>
        <FormMessage message={state?.error ?? state?.ok} ok={!!state?.ok} />
      </div>
    </form>
  );
}
