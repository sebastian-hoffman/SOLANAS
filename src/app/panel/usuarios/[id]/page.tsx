import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { ButtonLink, PageHeader } from "@/components/ui";
import { UserForm } from "../user-form";
import { saveUser } from "../actions";

export const metadata: Metadata = { title: "Usuario" };

export default async function UsuarioPage({ params }: PageProps<"/panel/usuarios/[id]">) {
  await requirePermission("users:manage");
  const { id } = await params;
  const [user, houses] = await Promise.all([
    db.user.findUnique({ where: { id }, include: { investments: { select: { houseId: true } } } }),
    db.house.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!user) notFound();
  return (
    <>
      <PageHeader
        title={user.name}
        actions={
          <ButtonLink href="/panel/usuarios" variant="secondary">
            Volver
          </ButtonLink>
        }
      />
      <UserForm
        action={saveUser.bind(null, user.id)}
        initial={{
          name: user.name,
          email: user.email,
          phone: user.phone ?? "",
          role: user.role,
          active: user.active ? "on" : "",
        }}
        houses={houses}
        initialHouseIds={user.investments.map((i) => i.houseId)}
        isNew={false}
      />
    </>
  );
}
