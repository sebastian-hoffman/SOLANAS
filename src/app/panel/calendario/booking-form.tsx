"use client";

import { useActionState } from "react";
import type { BookingFormState } from "./actions";
import { Button, Field, FormMessage, Input, Select, Textarea } from "@/components/ui";

export function BookingForm({
  action,
  initial,
  houses,
  external,
  readOnly,
}: {
  action: (prev: BookingFormState, fd: FormData) => Promise<BookingFormState>;
  initial: Record<string, string>;
  houses: { id: string; name: string }[];
  external: boolean;
  readOnly: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const values = state?.values ?? initial;
  const errors = state?.errors ?? {};
  const lock = external || readOnly;

  return (
    <form key={JSON.stringify(state ?? null)} action={formAction} className="flex flex-col gap-6">
      <div className="grid gap-4 rounded-lg border border-stone-200 bg-white p-5 sm:grid-cols-2">
        <Field label="Casa" htmlFor="houseId" error={errors.houseId}>
          <Select id="houseId" name="houseId" defaultValue={values.houseId} disabled={lock} required>
            <option value="">Elegir…</option>
            {houses.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </Select>
          {lock && <input type="hidden" name="houseId" value={values.houseId} />}
        </Field>
        <Field label="Canal" htmlFor="source" error={errors.source}>
          <Select id="source" name="source" defaultValue={values.source || "DIRECTA"} disabled={lock}>
            {external ? (
              <option value={values.source}>{values.source === "AIRBNB" ? "Airbnb" : "Booking"}</option>
            ) : (
              <>
                <option value="DIRECTA">Reserva directa</option>
                <option value="BLOQUEO">Bloqueo (mantenimiento, uso propio)</option>
              </>
            )}
          </Select>
          {lock && <input type="hidden" name="source" value={values.source} />}
        </Field>
        <Field label="Llegada" htmlFor="checkIn" error={errors.checkIn}>
          <Input id="checkIn" name="checkIn" type="date" defaultValue={values.checkIn} disabled={lock} required />
          {lock && <input type="hidden" name="checkIn" value={values.checkIn} />}
        </Field>
        <Field label="Salida" htmlFor="checkOut" error={errors.checkOut}>
          <Input id="checkOut" name="checkOut" type="date" defaultValue={values.checkOut} disabled={lock} required />
          {lock && <input type="hidden" name="checkOut" value={values.checkOut} />}
        </Field>
        <Field label="Huésped" htmlFor="guestName">
          <Input id="guestName" name="guestName" defaultValue={values.guestName} disabled={readOnly} />
        </Field>
        <Field label="Cantidad de huéspedes" htmlFor="guests">
          <Input id="guests" name="guests" type="number" min={1} defaultValue={values.guests} disabled={readOnly} />
        </Field>
        <Field label="Teléfono / WhatsApp" htmlFor="guestPhone">
          <Input id="guestPhone" name="guestPhone" defaultValue={values.guestPhone} disabled={readOnly} />
        </Field>
        <Field label="Email" htmlFor="guestEmail">
          <Input id="guestEmail" name="guestEmail" type="email" defaultValue={values.guestEmail} disabled={readOnly} />
        </Field>
        <Field label="Importe cobrado" htmlFor="amount" error={errors.amount} hint="Para el dashboard de ingresos">
          <Input id="amount" name="amount" inputMode="decimal" defaultValue={values.amount} disabled={readOnly} />
        </Field>
        <Field label="Moneda" htmlFor="currency">
          <Select id="currency" name="currency" defaultValue={values.currency || "USD"} disabled={readOnly}>
            <option value="USD">USD</option>
            <option value="UYU">UYU</option>
            <option value="ARS">ARS</option>
          </Select>
        </Field>
        <Field label="Estado" htmlFor="status">
          <Select id="status" name="status" defaultValue={values.status || "CONFIRMADA"} disabled={readOnly}>
            <option value="CONFIRMADA">Confirmada</option>
            <option value="CANCELADA">Cancelada</option>
          </Select>
        </Field>
        <Field label="Notas internas" htmlFor="notes" className="sm:col-span-2">
          <Textarea id="notes" name="notes" defaultValue={values.notes} disabled={readOnly} />
        </Field>
      </div>
      {external && (
        <p className="text-sm text-stone-600">
          Las fechas de esta reserva vienen del calendario de {values.source === "AIRBNB" ? "Airbnb" : "Booking"} y se actualizan solas.
          Podés completar los datos del huésped y el importe.
        </p>
      )}
      {state?.warning === "overlap" && (
        <label className="flex items-center gap-2 text-sm text-amber-900">
          <input type="checkbox" name="confirmOverlap" className="h-4 w-4 accent-amber-700" />
          Guardar igual aunque se superponga
        </label>
      )}
      {!readOnly && (
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={pending}>
            {pending ? "Guardando…" : initial.id ? "Guardar cambios" : "Crear reserva"}
          </Button>
          <FormMessage message={state?.message} ok />
        </div>
      )}
    </form>
  );
}
