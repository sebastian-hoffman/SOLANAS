import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db";
import { fileUrl } from "@/lib/storage";
import { Gallery, InfoCard, WhatsAppButton, whatsappLink } from "@/components/house-public";

const getHouse = cache((slug: string) =>
  db.house.findFirst({
    where: { slug, publicVisible: true, status: { not: "INACTIVA" } },
    include: { photos: { orderBy: { order: "asc" } } },
  }),
);

export async function generateMetadata({ params }: PageProps<"/casas/[slug]">): Promise<Metadata> {
  const house = await getHouse((await params).slug);
  if (!house) return { title: "Casa no encontrada" };
  return {
    title: `${house.name} · Complejo Solanas`,
    description: house.description?.slice(0, 160) ?? "Casa en el complejo Solanas, Uruguay",
    openGraph: house.photos[0] ? { images: [fileUrl(house.photos[0].key)] } : undefined,
  };
}

export default async function CasaPublicaPage({ params }: PageProps<"/casas/[slug]">) {
  const house = await getHouse((await params).slug);
  if (!house) notFound();
  const wa = whatsappLink(house.whatsapp, `Hola, quiero consultar por ${house.name} en Solanas`);
  const facts = [
    house.maxGuests && `${house.maxGuests} huéspedes`,
    house.bedrooms && `${house.bedrooms} dormitorios`,
    house.bathrooms && `${house.bathrooms} baños`,
  ].filter(Boolean);

  return (
    <main className="min-h-screen bg-stone-100 pb-12">
      <div className="mx-auto max-w-3xl bg-stone-50 sm:my-6 sm:overflow-hidden sm:rounded-2xl sm:shadow">
        <Gallery photos={house.photos} name={house.name} />
        <div className="flex flex-col gap-4 p-5">
          <div>
            <p className="text-sm text-stone-500">Complejo Solanas · Uruguay</p>
            <h1 className="text-3xl font-semibold tracking-tight">{house.name}</h1>
            {house.status === "EN_CONSTRUCCION" && (
              <p className="mt-1 inline-block rounded-full bg-amber-100 px-3 py-0.5 text-sm text-amber-900">Próximamente</p>
            )}
            {facts.length > 0 && <p className="mt-2 text-stone-700">{facts.join(" · ")}</p>}
          </div>
          {wa && <WhatsAppButton href={wa} label="Consultar disponibilidad" />}
          {house.description && <InfoCard title="La casa">{house.description}</InfoCard>}
          {(house.checkInTime || house.checkOutTime) && (
            <InfoCard title="Horarios">
              {house.checkInTime && `Check-in desde las ${house.checkInTime}`}
              {house.checkInTime && house.checkOutTime && "\n"}
              {house.checkOutTime && `Check-out hasta las ${house.checkOutTime}`}
            </InfoCard>
          )}
          {house.houseRules && <InfoCard title="Reglas de la casa">{house.houseRules}</InfoCard>}
          {house.areaTips && <InfoCard title="La zona">{house.areaTips}</InfoCard>}
          {house.mapsUrl && (
            <a href={house.mapsUrl} target="_blank" rel="noopener" className="text-center text-sm font-medium text-teal-800 hover:underline">
              Ver ubicación en el mapa
            </a>
          )}
        </div>
      </div>
    </main>
  );
}
