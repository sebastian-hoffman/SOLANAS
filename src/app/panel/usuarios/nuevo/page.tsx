import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { UserForm } from "../user-form";
import { saveUser } from "../actions";

export const metadata: Metadata = { title: "Nuevo usuario" };

export default async function NuevoUsuarioPage() {
  await requirePermission("users:manage");
  const houses = await db.house.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
  return (
    <>
      <PageHeader title="Nuevo usuario" />
      <UserForm
        action={saveUser.bind(null, null)}
        initial={{ role: "OPERACIONES", active: "on" }}
        houses={houses}
        initialHouseIds={[]}
        isNew
      />
    </>
  );
}
