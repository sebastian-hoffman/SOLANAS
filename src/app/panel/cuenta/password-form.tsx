"use client";

import { useActionState } from "react";
import { changePassword } from "./actions";
import { Button, Field, FormMessage, Input } from "@/components/ui";

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, undefined);
  return (
    <form action={action} className="flex max-w-sm flex-col gap-4">
      <Field label="Contraseña actual" htmlFor="current">
        <Input id="current" name="current" type="password" autoComplete="current-password" required />
      </Field>
      <Field label="Nueva contraseña" htmlFor="next">
        <Input id="next" name="next" type="password" autoComplete="new-password" required />
      </Field>
      <Field label="Repetir nueva contraseña" htmlFor="confirm">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <FormMessage message={state?.error ?? state?.ok} ok={!!state?.ok} />
      <Button type="submit" disabled={pending}>
        {pending ? "Guardando…" : "Cambiar contraseña"}
      </Button>
    </form>
  );
}
