import type { Role } from "@/generated/prisma/enums";

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Administrador",
  GASTOS: "Gestión de gastos",
  OPERACIONES: "Operaciones",
  INVERSOR: "Inversor",
  HUESPED: "Huésped",
};

export const ROLES = Object.keys(ROLE_LABELS) as Role[];

/** Permisos por módulo. Cada etapa nueva agrega su permiso acá. */
export type Permission =
  | "houses:read"
  | "houses:write"
  | "users:manage"
  | "expenses:read"
  | "expenses:write"
  | "calendar:read"
  | "calendar:write"
  | "dashboard:read";

const PERMISSIONS: Record<Role, Permission[]> = {
  ADMIN: [
    "houses:read",
    "houses:write",
    "users:manage",
    "expenses:read",
    "expenses:write",
    "calendar:read",
    "calendar:write",
    "dashboard:read",
  ],
  GASTOS: ["houses:read", "expenses:read", "expenses:write", "dashboard:read"],
  OPERACIONES: ["houses:read", "calendar:read", "calendar:write"],
  INVERSOR: ["houses:read", "expenses:read", "calendar:read", "dashboard:read"],
  HUESPED: [],
};

export function can(role: Role, permission: Permission) {
  return PERMISSIONS[role].includes(permission);
}

/** Roles que ven solo las casas asignadas (no todas). */
export function seesOnlyAssignedHouses(role: Role) {
  return role === "INVERSOR";
}
