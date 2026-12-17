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
import { HousePhotos } from "./photos";
import { deletePhoto, makeCover, uploadPhoto } from "./photo-actions";
import { fileUrl } from "@/lib/storage";
import { CopyLink } from "@/components/copy-link";
import { formatDay } from "@/lib/dates";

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
    include: { photos: { orderBy: { order: "asc" } } },
  });
  if (!house) notFound();

  const canWrite = can(user.role, "houses:write");
  const { photos, ...fields } = house;
  const initial = Object.fromEntries(
    Object.entries(fields).map(([k, v]) => [k, v == null ? "" : String(v)]),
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
      <div className="mb-8 flex flex-col gap-6">
        <HousePhotos
          photos={photos.map((p) => ({ id: p.id, url: fileUrl(p.key) }))}
          canWrite={canWrite}
          upload={uploadPhoto.bind(null, house.id)}
          remove={deletePhoto}
          cover={makeCover}
        />
        {canWrite && (
          <section className="grid gap-4 rounded-lg border border-stone-200 bg-white p-5 sm:grid-cols-2">
            <CopyLink path={`/casas/${house.slug}`} label="Página pública de la casa" />
            <div className="flex flex-col gap-1">
              <CopyLink
                path={`/api/ical/${house.icalExportToken}`}
                label="Calendario para importar en Airbnb / Booking"
              />
              <p className="text-xs text-stone-500">
                Pegalo en Airbnb y Booking para que bloqueen las reservas directas y los bloqueos cargados acá.
                {house.icalLastSync && ` Última sincronización: ${formatDay(house.icalLastSync, { hour: "2-digit", minute: "2-digit", timeZone: "America/Montevideo" })}.`}
                {house.icalLastError && ` Error: ${house.icalLastError}`}
              </p>
            </div>
          </section>
        )}
      </div>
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
