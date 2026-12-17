import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { houseWhere, requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/roles";
import { toDayString } from "@/lib/dates";
import { nights, SOURCE_LABELS } from "@/lib/bookings";
import { Button, ButtonLink, FormMessage, PageHeader } from "@/components/ui";
import { CopyLink } from "@/components/copy-link";
import { BookingForm } from "../../booking-form";
import { deleteBooking, saveBooking } from "../../actions";

export const metadata: Metadata = { title: "Reserva" };

export default async function ReservaPage({ params, searchParams }: PageProps<"/panel/calendario/reservas/[id]">) {
  const user = await requirePermission("calendar:read");
  const { id } = await params;
  const { creada } = await searchParams;
  const b = await db.booking.findFirst({ where: { id, house: houseWhere(user) }, include: { house: true } });
  if (!b) notFound();
  const canWrite = can(user.role, "calendar:write");
  const external = b.source === "AIRBNB" || b.source === "BOOKING";
  const houses = await db.house.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });

  return (
    <>
      <PageHeader
        title={`${b.house.name} · ${b.guestName ?? SOURCE_LABELS[b.source]}`}
        description={`${SOURCE_LABELS[b.source]} · ${nights(b.checkIn, b.checkOut)} noches${b.status === "CANCELADA" ? " · CANCELADA" : ""}`}
        actions={
          <ButtonLink href={`/panel/calendario?mes=${toDayString(b.checkIn).slice(0, 7)}`} variant="secondary">
            Volver al calendario
          </ButtonLink>
        }
      />
      {creada && (
        <div className="mb-4">
          <FormMessage message="Reserva creada" ok />
        </div>
      )}
      {b.source !== "BLOQUEO" && canWrite && (
        <div className="mb-6 rounded-lg border border-teal-200 bg-teal-50 p-4">
          <CopyLink path={`/huesped/${b.accessCode}`} label="Link del portal del huésped (mandalo por WhatsApp o Airbnb)" />
        </div>
      )}
      <BookingForm
        action={saveBooking.bind(null, b.id)}
        initial={{
          id: b.id,
          houseId: b.houseId,
          source: b.source,
          status: b.status,
          checkIn: toDayString(b.checkIn),
          checkOut: toDayString(b.checkOut),
          guestName: b.guestName ?? "",
          guestPhone: b.guestPhone ?? "",
          guestEmail: b.guestEmail ?? "",
          guests: b.guests?.toString() ?? "",
          amount: b.amount?.toString() ?? "",
          currency: b.currency ?? "USD",
          notes: b.notes ?? "",
        }}
        houses={houses}
        external={external}
        readOnly={!canWrite}
      />
      {canWrite && (
        <form action={deleteBooking.bind(null, b.id)} className="mt-8 border-t border-stone-200 pt-6">
          <Button variant="secondary" type="submit">
            {external ? "Marcar como cancelada" : "Eliminar"}
          </Button>
        </form>
      )}
    </>
  );
}
