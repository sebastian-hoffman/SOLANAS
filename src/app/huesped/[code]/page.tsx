import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { addDays, formatDay, today } from "@/lib/dates";
import { nights } from "@/lib/bookings";
import { Gallery, InfoCard, WhatsAppButton, whatsappLink } from "@/components/house-public";

export const metadata: Metadata = {
  title: "Tu estadía · Solanas",
  robots: { index: false, follow: false },
};

export default async function PortalHuespedPage({ params }: PageProps<"/huesped/[code]">) {
  const { code } = await params;
  const booking = await db.booking.findUnique({
    where: { accessCode: code },
    include: { house: { include: { photos: { orderBy: { order: "asc" } } } } },
  });
  if (!booking || booking.source === "BLOQUEO") notFound();
  const house = booking.house;
  const t = today();
  const active = booking.status === "CONFIRMADA" && booking.checkOut >= addDays(t, -2);
  const wa = whatsappLink(house.whatsapp, `Hola, soy ${booking.guestName ?? "huésped"} de ${house.name} (${formatDay(booking.checkIn)})`);
  const firstName = booking.guestName?.split(" ")[0];

  return (
    <main className="min-h-screen bg-stone-100 pb-12">
      <div className="mx-auto max-w-xl bg-stone-50 sm:my-6 sm:overflow-hidden sm:rounded-2xl sm:shadow">
        <Gallery photos={house.photos.slice(0, 1)} name={house.name} />
        <div className="relative -mt-10 flex flex-col gap-4 p-5">
          <section className="rounded-2xl bg-white p-5 shadow-md">
            <p className="text-xs text-stone-500">Complejo Solanas · Uruguay</p>
            <h1 className="text-2xl font-semibold tracking-tight">{house.name}</h1>
            <p className="mt-1 text-stone-700">
              {booking.status === "CANCELADA"
                ? "Esta reserva fue cancelada."
                : active
                  ? `${firstName ? `Hola ${firstName}, ` : ""}¡te esperamos!`
                  : "Gracias por tu visita."}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-teal-50 p-3">
                <p className="text-xs text-teal-800">Llegada</p>
                <p className="font-semibold">{formatDay(booking.checkIn, { weekday: "short", day: "numeric", month: "short", year: undefined })}</p>
                {house.checkInTime && <p className="text-xs text-stone-600">desde {house.checkInTime}</p>}
              </div>
              <div className="rounded-xl bg-teal-50 p-3">
                <p className="text-xs text-teal-800">Salida</p>
                <p className="font-semibold">{formatDay(booking.checkOut, { weekday: "short", day: "numeric", month: "short", year: undefined })}</p>
                {house.checkOutTime && <p className="text-xs text-stone-600">hasta {house.checkOutTime}</p>}
              </div>
            </div>
            <p className="mt-3 text-xs text-stone-500">
              {nights(booking.checkIn, booking.checkOut)} noches{booking.guests ? ` · ${booking.guests} huéspedes` : ""}
            </p>
          </section>

          {wa && <WhatsAppButton href={wa} />}

          {active && (house.wifiName || house.wifiPassword) && (
            <InfoCard title="Wi-Fi">
              {house.wifiName && (
                <span className="flex justify-between">
                  <span className="text-stone-500">Red</span>
                  <span className="font-medium">{house.wifiName}</span>
                </span>
              )}
              {house.wifiPassword && (
                <span className="flex justify-between">
                  <span className="text-stone-500">Clave</span>
                  <span className="font-mono font-medium">{house.wifiPassword}</span>
                </span>
              )}
            </InfoCard>
          )}
          {active && house.arrivalInfo && (
            <InfoCard title="Cómo llegar">
              {house.arrivalInfo}
              {house.mapsUrl && (
                <>
                  {"\n"}
                  <a href={house.mapsUrl} target="_blank" rel="noopener" className="font-medium text-teal-800 hover:underline">
                    Abrir en el mapa
                  </a>
                </>
              )}
            </InfoCard>
          )}
          {house.houseRules && <InfoCard title="Reglas de la casa">{house.houseRules}</InfoCard>}
          {house.areaTips && <InfoCard title="Recomendaciones de la zona">{house.areaTips}</InfoCard>}
        </div>
      </div>
    </main>
  );
}
