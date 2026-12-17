import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/roles";
import { Card, PageHeader } from "@/components/ui";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Mi cuenta" };

export default async function CuentaPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="Mi cuenta" description={`${user.email} · ${ROLE_LABELS[user.role]}`} />
      <Card>
        <h2 className="mb-4 font-semibold">Cambiar contraseña</h2>
        <PasswordForm />
      </Card>
    </>
  );
}
