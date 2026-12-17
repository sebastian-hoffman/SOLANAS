import type { Metadata } from "next";
import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/roles";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Usuarios" };

export default async function UsuariosPage() {
  await requirePermission("users:manage");
  const users = await db.user.findMany({
    orderBy: [{ active: "desc" }, { name: "asc" }],
    select: { id: true, name: true, email: true, role: true, active: true },
  });
  return (
    <>
      <PageHeader
        title="Usuarios y roles"
        description="Quién entra a la plataforma y qué puede hacer"
        actions={<ButtonLink href="/panel/usuarios/nuevo">Nuevo usuario</ButtonLink>}
      />
      <Card className="overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
            <tr>
              <th className="px-4 py-3">Nombre</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Rol</th>
              <th className="px-4 py-3">Estado</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-stone-100 last:border-0 hover:bg-stone-50">
                <td className="px-4 py-3 font-medium">
                  <Link href={`/panel/usuarios/${u.id}`} className="text-teal-800 hover:underline">
                    {u.name}
                  </Link>
                </td>
                <td className="px-4 py-3 text-stone-600">{u.email}</td>
                <td className="px-4 py-3">{ROLE_LABELS[u.role]}</td>
                <td className="px-4 py-3">
                  {u.active ? <Badge tone="green">Activo</Badge> : <Badge>Inactivo</Badge>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
