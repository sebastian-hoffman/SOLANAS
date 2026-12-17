import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { can, ROLE_LABELS } from "@/lib/roles";
import { logout } from "@/app/login/actions";
import { Nav, type NavItem } from "./nav";

export default async function PanelLayout({ children }: LayoutProps<"/panel">) {
  const user = await requireUser();

  const items: NavItem[] = [{ href: "/panel", label: "Inicio" }];
  if (can(user.role, "houses:read")) items.push({ href: "/panel/casas", label: "Casas" });
  if (can(user.role, "expenses:read"))
    items.push({ href: "/panel/gastos", label: "Gastos" });
  if (can(user.role, "expenses:write"))
    items.push({ href: "/panel/proveedores", label: "Proveedores" });
  if (can(user.role, "calendar:read"))
    items.push({ href: "/panel/calendario", label: "Calendario" });
  if (can(user.role, "inventory:read"))
    items.push({ href: "/panel/inventario", label: "Inventario" });
  if (can(user.role, "dashboard:read"))
    items.push({ href: "/panel/dashboard", label: "Dashboard" });
  if (can(user.role, "users:manage"))
    items.push({ href: "/panel/usuarios", label: "Usuarios" });
  items.push({ href: "/panel/cuenta", label: "Mi cuenta" });

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b border-stone-200 bg-white md:w-60 md:border-r md:border-b-0">
        <div className="flex h-full flex-col gap-6 p-4">
          <Link href="/panel" className="px-3 text-xl font-semibold tracking-tight text-teal-800">
            Solanas
          </Link>
          <Nav items={items} />
          <div className="mt-auto border-t border-stone-200 px-3 pt-4">
            <p className="text-sm font-medium text-stone-800">{user.name}</p>
            <p className="text-xs text-stone-500">{ROLE_LABELS[user.role]}</p>
            <form action={logout} className="mt-3">
              <button type="submit" className="text-sm text-stone-600 hover:text-stone-900">
                Cerrar sesión
              </button>
            </form>
          </div>
        </div>
      </aside>
      <main className="flex-1 p-4 md:p-8">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>
    </div>
  );
}
