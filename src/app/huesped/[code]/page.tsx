import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { addDays, diffDays, formatDay, today } from "@/lib/dates";
import { nights } from "@/lib/bookings";
import { Gallery, InfoCard, WhatsAppButton, whatsappLink } from "@/components/house-public";
import { CheckoutList } from "./checkout-list";

export const metadata: Metadata = {
  title: "Tu estadía · Solanas",
  robots: { index: false, follow: false },
};

/** Días antes de la llegada desde los que se muestran Wi-Fi y acceso. */
const SENSITIVE_DAYS_BEFORE = 2;

export default async function PortalHuespedPage({ params }: PageProps<"/huesped/[code]">) {
  const { code } = await params;
  const booking = await db.booking.findUnique({
    where: { accessCode: code },
    include: { house: { include: { photos: { orderBy: { order: "asc" } } } } },
  });
  if (!booking || booking.source === "BLOQUEO") notFound();
  const house = booking.house;
  const t = today();
  const cancelled = booking.status === "CANCELADA";
  const finished = booking.checkOut < t;
  const daysToArrival = diffDays(booking.checkIn, t);
  const inStay = !cancelled && booking.checkIn <= t && t <= booking.checkOut;
  const showSensitive = !cancelled && t >= addDays(booking.checkIn, -SENSITIVE_DAYS_BEFORE) && t <= booking.checkOut;
  const wa = whatsappLink(
    house.whatsapp,
    `Hola, soy ${booking.guestName ?? "huésped"} de ${house.name} (${formatDay(booking.checkIn)})`,
  );
  const firstName = booking.guestName?.split(" ")[0];
  const hasSensitive = Boolean(house.wifiName || house.wifiPassword || house.accessInfo);
  const checkoutTasks = (house.checkoutInfo ?? "")
    .split("\n")
    .map((l) => l.replace(/^[-•*\s]+/, "").trim())
    .filter(Boolean);

  const greeting = cancelled
    ? "Esta reserva fue cancelada."
    : finished
      ? "¡Gracias por tu visita! Esperamos verte de nuevo."
      : inStay
        ? `${firstName ? `Hola ${firstName}, ` : ""}¡que disfrutes la estadía!`
        : daysToArrival === 1
          ? `${firstName ? `Hola ${firstName}, ` : ""}¡llegás mañana!`
          : `${firstName ? `Hola ${firstName}, ` : ""}¡te esperamos! Faltan ${daysToArrival} días.`;

  const day = (d: Date) => formatDay(d, { weekday: "short", day: "numeric", month: "short", year: undefined });

  return (
    <main className="min-h-screen bg-stone-100 pb-12">
      <div className="mx-auto max-w-xl bg-stone-50 sm:my-6 sm:overflow-hidden sm:rounded-2xl sm:shadow">
        <Gallery photos={house.photos.slice(0, 6)} name={house.name} />
        <div className="relative -mt-10 flex flex-col gap-4 p-5">
          <section className="rounded-2xl bg-white p-5 shadow-md">
            <p className="text-xs text-stone-500">Complejo Solanas · Uruguay</p>
            <h1 className="text-2xl font-semibold tracking-tight">{house.name}</h1>
            <p className="mt-1 text-stone-700">{greeting}</p>
            {!cancelled && (
              <>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-teal-50 p-3">
                    <p className="text-xs text-teal-800">Llegada</p>
                    <p className="font-semibold">{day(booking.checkIn)}</p>
                    {house.checkInTime && <p className="text-xs text-stone-600">desde las {house.checkInTime}</p>}
                  </div>
                  <div className="rounded-xl bg-teal-50 p-3">
                    <p className="text-xs text-teal-800">Salida</p>
                    <p className="font-semibold">{day(booking.checkOut)}</p>
                    {house.checkOutTime && <p className="text-xs text-stone-600">hasta las {house.checkOutTime}</p>}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                  <span>
                    {nights(booking.checkIn, booking.checkOut)} noches
                    {booking.guests ? ` · ${booking.guests} huéspedes` : ""}
                  </span>
                  {!finished && (
                    <a href={`/huesped/${code}/ics`} className="font-medium text-teal-800 hover:underline">
                      Agregar a mi calendario
                    </a>
                  )}
                </div>
              </>
            )}
          </section>

          {wa && !cancelled && <WhatsAppButton href={wa} />}

          {!cancelled && !finished && (
            <>
              {(house.arrivalInfo || house.mapsUrl) && (
                <InfoCard title="Cómo llegar">
                  {house.arrivalInfo}
                  {house.mapsUrl && (
                    <>
                      {house.arrivalInfo ? "\n" : ""}
                      <a href={house.mapsUrl} target="_blank" rel="noopener" className="font-medium text-teal-800 hover:underline">
                        Abrir en el mapa
                      </a>
                    </>
                  )}
                </InfoCard>
              )}

              {hasSensitive &&
                (showSensitive ? (
                  <>
                    {house.accessInfo && <InfoCard title="Acceso a la casa">{house.accessInfo}</InfoCard>}
                    {(house.wifiName || house.wifiPassword) && (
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
                  </>
                ) : (
                  <section className="rounded-2xl border border-dashed border-stone-300 p-5 text-sm text-stone-600">
                    <h2 className="mb-1 text-base font-semibold text-stone-800">Acceso y Wi-Fi</h2>
                    El código de acceso y los datos del Wi-Fi aparecen acá desde el{" "}
                    {formatDay(addDays(booking.checkIn, -SENSITIVE_DAYS_BEFORE), { year: undefined })}.
                  </section>
                ))}

              {house.houseManual && <InfoCard title="Cómo usar la casa">{house.houseManual}</InfoCard>}
              {house.houseRules && <InfoCard title="Reglas de la casa">{house.houseRules}</InfoCard>}
              {checkoutTasks.length > 0 && (
                <InfoCard title={`Antes de irte${house.checkOutTime ? ` (hasta las ${house.checkOutTime})` : ""}`}>
                  <CheckoutList tasks={checkoutTasks} />
                </InfoCard>
              )}
              {house.emergencyInfo && <InfoCard title="Emergencias y teléfonos útiles">{house.emergencyInfo}</InfoCard>}
            </>
          )}
          {house.areaTips && !cancelled && <InfoCard title="Recomendaciones de la zona">{house.areaTips}</InfoCard>}
          <p className="text-center text-xs text-stone-400">Este link es personal: no lo compartas fuera de tu grupo.</p>
        </div>
      </div>
    </main>
  );
}
