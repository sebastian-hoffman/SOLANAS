import type { Metadata } from "next";
import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { can, seesOnlyAssignedHouses } from "@/lib/roles";
import { HOUSE_STATUS_LABELS, HOUSE_STATUS_TONE } from "@/lib/houses";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
import type { HouseStatus } from "@/generated/prisma/enums";

export const metadata: Metadata = { title: "Casas" };

const STATUSES = Object.keys(HOUSE_STATUS_LABELS) as HouseStatus[];

export default async function CasasPage({ searchParams }: PageProps<"/panel/casas">) {
  const user = await requirePermission("houses:read");
  const { estado } = await searchParams;
  const status = STATUSES.find((s) => s === estado);

  const houses = await db.house.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(seesOnlyAssignedHouses(user.role) ? { investors: { some: { userId: user.id } } } : {}),
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true, status: true, lot: true, bedrooms: true, maxGuests: true },
  });

  return (
    <>
      <PageHeader
        title="Casas"
        description="Alta, baja y modificación de las casas del complejo"
        actions={
          can(user.role, "houses:write") && <ButtonLink href="/panel/casas/nueva">Nueva casa</ButtonLink>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <FilterLink href="/panel/casas" active={!status} label="Todas" />
        {STATUSES.map((s) => (
          <FilterLink
            key={s}
            href={`/panel/casas?estado=${s}`}
            active={status === s}
            label={HOUSE_STATUS_LABELS[s]}
          />
        ))}
      </div>
      {houses.length === 0 ? (
        <Card className="text-center text-sm text-stone-600">No hay casas para mostrar.</Card>
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3">Lote</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Dormitorios</th>
                <th className="px-4 py-3 text-right">Huéspedes</th>
              </tr>
            </thead>
            <tbody>
              {houses.map((h) => (
                <tr key={h.id} className="border-b border-stone-100 last:border-0 hover:bg-stone-50">
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/panel/casas/${h.id}`} className="text-teal-800 hover:underline">
                      {h.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-stone-600">{h.lot ?? "—"}</td>
                  <td className="px-4 py-3">
                    <Badge tone={HOUSE_STATUS_TONE[h.status]}>{HOUSE_STATUS_LABELS[h.status]}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right">{h.bedrooms ?? "—"}</td>
                  <td className="px-4 py-3 text-right">{h.maxGuests ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}

function FilterLink({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      className={`rounded-full border px-3 py-1 ${
        active
          ? "border-teal-700 bg-teal-700 text-white"
          : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
      }`}
    >
      {label}
    </Link>
  );
}
