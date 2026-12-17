"use client";

import { useActionState, useState } from "react";
import type { UserFormState } from "./actions";
import { Button, Field, FormMessage, Input, Select } from "@/components/ui";
import { ROLE_LABELS } from "@/lib/roles";

type Action = (prev: UserFormState, formData: FormData) => Promise<UserFormState>;

export function UserForm({
  action,
  initial,
  houses,
  initialHouseIds,
  isNew,
}: {
  action: Action;
  initial: Record<string, string>;
  houses: { id: string; name: string }[];
  initialHouseIds: string[];
  isNew: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const values = state?.values ?? initial;
  const errors = state?.errors ?? {};
  const [role, setRole] = useState(values.role || "OPERACIONES");

  return (
    <form key={state ? JSON.stringify(state) : "init"} action={formAction} className="flex max-w-2xl flex-col gap-6">
      <div className="grid gap-4 rounded-lg border border-stone-200 bg-white p-5 sm:grid-cols-2">
        <Field label="Nombre" htmlFor="name" error={errors.name}>
          <Input id="name" name="name" defaultValue={values.name} required />
        </Field>
        <Field label="Email (usuario)" htmlFor="email" error={errors.email}>
          <Input id="email" name="email" type="email" defaultValue={values.email} required />
        </Field>
        <Field label="Teléfono" htmlFor="phone" error={errors.phone}>
          <Input id="phone" name="phone" defaultValue={values.phone} />
        </Field>
        <Field label="Rol" htmlFor="role" error={errors.role}>
          <Select id="role" name="role" value={role} onChange={(e) => setRole(e.target.value)}>
            {Object.entries(ROLE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label={isNew ? "Contraseña" : "Nueva contraseña"}
          htmlFor="password"
          error={errors.password}
          hint={isNew ? "Mínimo 8 caracteres" : "Dejala vacía para no cambiarla"}
        >
          <Input id="password" name="password" type="password" autoComplete="new-password" required={isNew} />
        </Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-stone-700">
          <input
            type="checkbox"
            name="active"
            defaultChecked={values.active === "on"}
            className="h-4 w-4 accent-teal-700"
          />
          Usuario activo
        </label>
      </div>

      {role === "INVERSOR" && (
        <fieldset className="rounded-lg border border-stone-200 bg-white p-5">
          <legend className="px-1 text-sm font-semibold text-stone-800">Casas que puede ver</legend>
          {houses.length === 0 ? (
            <p className="text-sm text-stone-600">Todavía no hay casas cargadas.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {houses.map((h) => (
                <label key={h.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="houseIds"
                    value={h.id}
                    defaultChecked={initialHouseIds.includes(h.id)}
                    className="h-4 w-4 accent-teal-700"
                  />
                  {h.name}
                </label>
              ))}
            </div>
          )}
        </fieldset>
      )}

      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : isNew ? "Crear usuario" : "Guardar cambios"}
        </Button>
        <FormMessage message={state?.message} ok />
      </div>
    </form>
  );
}
