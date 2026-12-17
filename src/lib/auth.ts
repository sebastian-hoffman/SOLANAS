import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { readSession } from "@/lib/session";
import { can, type Permission } from "@/lib/roles";
import type { Prisma } from "@/generated/prisma/client";
import type { Role } from "@/generated/prisma/enums";

/** Usuario actual (verificado contra la base en cada request). */
export const getCurrentUser = cache(async () => {
  const session = await readSession();
  if (!session) return null;
  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, role: true, active: true },
  });
  if (!user || !user.active) return null;
  return user;
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requirePermission(permission: Permission) {
  const user = await requireUser();
  if (!can(user.role, permission)) redirect("/panel/sin-acceso");
  return user;
}

/** Filtro de casas visibles para el usuario (los inversores solo ven las suyas). */
export function houseWhere(user: { id: string; role: Role }): Prisma.HouseWhereInput {
  return user.role === "INVERSOR" ? { investors: { some: { userId: user.id } } } : {};
}
