import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { BookingForm } from "../../booking-form";
import { saveBooking } from "../../actions";

export const metadata: Metadata = { title: "Nueva reserva" };

export default async function NuevaReservaPage({ searchParams }: PageProps<"/panel/calendario/reservas/nueva">) {
  await requirePermission("calendar:write");
  const { casa } = await searchParams;
  const houses = await db.house.findMany({ where: { status: { not: "INACTIVA" } }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  return (
    <>
      <PageHeader title="Nueva reserva" description="Reservas directas o bloqueos. Las de Airbnb y Booking se importan solas." />
      <BookingForm
        action={saveBooking.bind(null, null)}
        initial={{ houseId: typeof casa === "string" ? casa : "", source: "DIRECTA", status: "CONFIRMADA", currency: "USD" }}
        houses={houses}
        external={false}
        readOnly={false}
      />
    </>
  );
}
