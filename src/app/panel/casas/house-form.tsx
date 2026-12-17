"use client";

import { useActionState } from "react";
import type { HouseFormState } from "./actions";
import { Button, Field, FormMessage, Input, Select, Textarea } from "@/components/ui";
import { HOUSE_STATUS_LABELS } from "@/lib/houses";

type Action = (prev: HouseFormState, formData: FormData) => Promise<HouseFormState>;

export type HouseValues = Record<string, string>;

export function HouseForm({
  action,
  initial,
  submitLabel,
  readOnly = false,
}: {
  action: Action;
  initial: HouseValues;
  submitLabel: string;
  readOnly?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const values = state?.values ?? initial;
  const errors = state?.errors ?? {};

  const text = (
    name: string,
    label: string,
    { hint, ...props }: React.ComponentProps<"input"> & { hint?: string } = {},
  ) => (
    <Field label={label} htmlFor={name} error={errors[name]} hint={hint}>
      <Input id={name} name={name} defaultValue={values[name] ?? ""} disabled={readOnly} {...props} />
    </Field>
  );
  const area = (name: string, label: string) => (
    <Field label={label} htmlFor={name} error={errors[name]} className="sm:col-span-2">
      <Textarea id={name} name={name} defaultValue={values[name] ?? ""} disabled={readOnly} />
    </Field>
  );

  return (
    // Remontar el form tras cada respuesta para que los valores devueltos se apliquen (incluye selects).
    <form key={state ? JSON.stringify(state) : "init"} action={formAction} className="flex flex-col gap-8">
      <Section title="Datos generales">
        {text("name", "Nombre", { required: true, placeholder: "Casa 1" })}
        <Field label="Estado" htmlFor="status" error={errors.status}>
          <Select id="status" name="status" defaultValue={values.status || "EN_CONSTRUCCION"} disabled={readOnly}>
            {Object.entries(HOUSE_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        {text("lot", "Lote / unidad")}
        {text("address", "Dirección")}
        {text("bedrooms", "Dormitorios", { type: "number", min: 0 })}
        {text("bathrooms", "Baños", { type: "number", min: 0 })}
        {text("maxGuests", "Huéspedes máx.", { type: "number", min: 0 })}
        {text("slug", "Dirección web pública", {
          placeholder: "se genera del nombre",
          hint: "Se usará para la página pública de la casa: /casas/<este-valor>",
        })}
        {area("description", "Descripción")}
      </Section>

      <Section title="Información para huéspedes">
        {text("checkInTime", "Check-in desde", { placeholder: "15:00" })}
        {text("checkOutTime", "Check-out hasta", { placeholder: "11:00" })}
        {text("wifiName", "Wi-Fi (red)")}
        {text("wifiPassword", "Wi-Fi (contraseña)")}
        {text("whatsapp", "WhatsApp de contacto", { placeholder: "+598 9…" })}
        <div />
        {text("mapsUrl", "Link de Google Maps", { type: "url" })}
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-stone-700">
          <input
            type="checkbox"
            name="publicVisible"
            defaultChecked={values.publicVisible !== "false" && values.publicVisible !== ""}
            disabled={readOnly}
            className="h-4 w-4 accent-teal-700"
          />
          Mostrar página pública de la casa
        </label>
        {area("arrivalInfo", "Cómo llegar / instrucciones de llegada")}
        {area("houseRules", "Reglas de la casa")}
        {area("areaTips", "Recomendaciones de la zona")}
      </Section>

      <Section title="Calendarios externos (iCal)">
        {text("airbnbIcalUrl", "URL iCal de Airbnb", { type: "url" })}
        {text("bookingIcalUrl", "URL iCal de Booking", { type: "url" })}
      </Section>

      <Section title="Notas internas">{area("notes", "Notas")}</Section>

      {!readOnly && (
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={pending}>
            {pending ? "Guardando…" : submitLabel}
          </Button>
          <FormMessage message={state?.message} ok />
        </div>
      )}
    </form>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-lg border border-stone-200 bg-white p-5">
      <legend className="px-1 text-sm font-semibold text-stone-800">{title}</legend>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}
