import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { can, seesOnlyAssignedHouses } from "@/lib/roles";
import { HOUSE_STATUS_LABELS, HOUSE_STATUS_TONE } from "@/lib/houses";
import { Badge, ButtonLink, FormMessage, PageHeader } from "@/components/ui";
import { HouseForm } from "../house-form";
import { deleteHouse, updateHouse } from "../actions";
import { DeleteHouseButton } from "./delete-button";

export const metadata: Metadata = { title: "Casa" };

export default async function CasaPage({ params, searchParams }: PageProps<"/panel/casas/[id]">) {
  const user = await requirePermission("houses:read");
  const { id } = await params;
  const { creada } = await searchParams;

  const house = await db.house.findFirst({
    where: {
      id,
      ...(seesOnlyAssignedHouses(user.role) ? { investors: { some: { userId: user.id } } } : {}),
    },
  });
  if (!house) notFound();

  const canWrite = can(user.role, "houses:write");
  const initial = Object.fromEntries(
    Object.entries(house).map(([k, v]) => [k, v == null ? "" : String(v)]),
  );

  return (
    <>
      <PageHeader
        title={house.name}
        description={house.lot ? `Lote ${house.lot}` : undefined}
        actions={
          <>
            <Badge tone={HOUSE_STATUS_TONE[house.status]}>{HOUSE_STATUS_LABELS[house.status]}</Badge>
            <ButtonLink href="/panel/casas" variant="secondary">
              Volver
            </ButtonLink>
          </>
        }
      />
      {creada && (
        <div className="mb-4">
          <FormMessage message="Casa creada" ok />
        </div>
      )}
      <HouseForm
        action={updateHouse.bind(null, house.id)}
        initial={initial}
        submitLabel="Guardar cambios"
        readOnly={!canWrite}
      />
      {canWrite && (
        <div className="mt-10 border-t border-stone-200 pt-6">
          <DeleteHouseButton action={deleteHouse.bind(null, house.id)} name={house.name} />
        </div>
      )}
    </>
  );
}
