"use client";

import { useActionState } from "react";
import type { SupplierState } from "./actions";
import { Button, Field, FormMessage, Input, Select, Textarea } from "@/components/ui";
import { CATEGORY_LABELS, SUBCATEGORY_SUGGESTIONS } from "@/lib/expenses";

export function SupplierForm({
  action,
  initial,
}: {
  action: (prev: SupplierState, fd: FormData) => Promise<SupplierState>;
  initial: Record<string, string>;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const v = { ...initial, ...(state?.values ?? {}) };
  return (
    <form key={state ? JSON.stringify(state) : "init"} action={formAction} className="grid gap-4 sm:grid-cols-3">
      <Field label="Nombre" htmlFor="s-name" className="sm:col-span-2">
        <Input id="s-name" name="name" defaultValue={v.name} placeholder="Ej. UTE, Jardinería Pérez" required />
      </Field>
      <Field label="RUT / CUIT" htmlFor="s-tax" hint="Sirve para reconocerlo en las facturas">
        <Input id="s-tax" name="taxId" defaultValue={v.taxId} />
      </Field>
      <Field label="Categoría habitual" htmlFor="s-cat">
        <Select id="s-cat" name="category" defaultValue={v.category ?? ""}>
          <option value="">—</option>
          {Object.entries(CATEGORY_LABELS).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Tipo habitual" htmlFor="s-sub">
        <Input id="s-sub" name="subcategory" list="s-subcats" defaultValue={v.subcategory} placeholder="Luz, Jardinería…" />
        <datalist id="s-subcats">
          {SUBCATEGORY_SUGGESTIONS.map((x) => (
            <option key={x} value={x} />
          ))}
        </datalist>
      </Field>
      <Field label="Moneda habitual" htmlFor="s-cur">
        <Select id="s-cur" name="currency" defaultValue={v.currency ?? ""}>
          <option value="">—</option>
          <option value="UYU">UYU</option>
          <option value="USD">USD</option>
          <option value="ARS">ARS</option>
        </Select>
      </Field>
      <Field label="Contacto" htmlFor="s-contact">
        <Input id="s-contact" name="contactName" defaultValue={v.contactName} />
      </Field>
      <Field label="Teléfono / WhatsApp" htmlFor="s-phone">
        <Input id="s-phone" name="phone" type="tel" defaultValue={v.phone} />
      </Field>
      <Field label="Email" htmlFor="s-email">
        <Input id="s-email" name="email" type="email" defaultValue={v.email} />
      </Field>
      <Field label="Datos de pago" htmlFor="s-pay" className="sm:col-span-3" hint="Cuenta bancaria, número de cliente, medio de pago">
        <Input id="s-pay" name="paymentInfo" defaultValue={v.paymentInfo} />
      </Field>
      <Field label="Notas" htmlFor="s-notes" className="sm:col-span-3">
        <Textarea id="s-notes" name="notes" rows={2} defaultValue={v.notes} />
      </Field>
      <div className="flex items-center gap-4 sm:col-span-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : initial.name ? "Guardar cambios" : "Agregar proveedor"}
        </Button>
        <FormMessage message={state?.error ?? state?.ok} ok={!!state?.ok} />
      </div>
    </form>
  );
}
