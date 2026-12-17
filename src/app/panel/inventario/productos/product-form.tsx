"use client";

import { useActionState } from "react";
import type { ProductState } from "../actions";
import { Button, Field, FormMessage, Input, Select } from "@/components/ui";
import { PRODUCT_CATEGORIES } from "@/lib/inventory";

export function ProductForm({
  action,
  initial,
}: {
  action: (prev: ProductState, fd: FormData) => Promise<ProductState>;
  initial: Record<string, string>;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form key={state?.ok ?? "f"} action={formAction} className="grid gap-4 sm:grid-cols-4">
      <Field label="Producto" htmlFor="p-name" className="sm:col-span-2">
        <Input id="p-name" name="name" defaultValue={initial.name} placeholder="Ej. Tenedores" required />
      </Field>
      <Field label="Categoría" htmlFor="p-cat">
        <Select id="p-cat" name="category" defaultValue={initial.category || "Vajilla y cubiertos"}>
          {PRODUCT_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Select>
      </Field>
      <Field label="Unidad" htmlFor="p-unit">
        <Select id="p-unit" name="unit" defaultValue={initial.unit || "unidades"}>
          <option>unidades</option>
          <option>juegos</option>
          <option>pares</option>
          <option>paquetes</option>
        </Select>
      </Field>
      <Field label="Cantidad estándar por casa" htmlFor="p-qty" hint="Se puede ajustar en cada casa">
        <Input id="p-qty" name="defaultQty" type="number" min={0} defaultValue={initial.defaultQty || "0"} />
      </Field>
      <Field label="Notas" htmlFor="p-notes" className="sm:col-span-3">
        <Input id="p-notes" name="notes" defaultValue={initial.notes} placeholder="Marca, modelo, dónde se compra…" />
      </Field>
      <div className="flex items-center gap-3 sm:col-span-4">
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : initial.id ? "Guardar cambios" : "Agregar producto"}
        </Button>
        <FormMessage message={state?.error ?? state?.ok} ok={!!state?.ok} />
      </div>
    </form>
  );
}
