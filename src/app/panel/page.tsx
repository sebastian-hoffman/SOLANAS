import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { can, seesOnlyAssignedHouses } from "@/lib/roles";
import { HOUSE_STATUS_LABELS } from "@/lib/houses";
import { Card, PageHeader } from "@/components/ui";
import type { HouseStatus } from "@/generated/prisma/enums";

export const metadata: Metadata = { title: "Inicio" };

export default async function PanelHome() {
  const user = await requireUser();

  if (!can(user.role, "houses:read")) {
    return (
      <Card>
        <h1 className="text-lg font-semibold">Hola, {user.name}</h1>
        <p className="mt-2 text-sm text-stone-600">
          Muy pronto vas a ver acá la información de tu reserva y de la casa.
        </p>
      </Card>
    );
  }

  const where = seesOnlyAssignedHouses(user.role)
    ? { investors: { some: { userId: user.id } } }
    : {};
  const grouped = await db.house.groupBy({ by: ["status"], where, _count: true });
  const counts = Object.fromEntries(grouped.map((g) => [g.status, g._count])) as Partial<
    Record<HouseStatus, number>
  >;
  const total = grouped.reduce((sum, g) => sum + g._count, 0);

  return (
    <>
      <PageHeader title={`Hola, ${user.name}`} description="Resumen del complejo" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Casas" value={total} href="/panel/casas" />
        <Stat
          label={HOUSE_STATUS_LABELS.EN_ALQUILER}
          value={counts.EN_ALQUILER ?? 0}
          href="/panel/casas?estado=EN_ALQUILER"
        />
        <Stat
          label={HOUSE_STATUS_LABELS.EN_CONSTRUCCION}
          value={counts.EN_CONSTRUCCION ?? 0}
          href="/panel/casas?estado=EN_CONSTRUCCION"
        />
      </div>
      <Card className="mt-6">
        <h2 className="font-semibold">Próximas etapas</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-stone-600">
          <li>Gastos por casa (mantenimiento y servicios) con carga de facturas y lectura automática.</li>
          <li>Vencimientos de gastos recurrentes y alertas.</li>
          <li>Calendario de reservas sincronizado con Airbnb y Booking.</li>
          <li>Portal del huésped y página pública de cada casa.</li>
          <li>Dashboard de gestión (ocupación, ingresos, gastos en USD).</li>
        </ul>
      </Card>
    </>
  );
}

function Stat({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <Link href={href}>
      <Card className="transition hover:border-teal-300">
        <p className="text-sm text-stone-500">{label}</p>
        <p className="mt-1 text-3xl font-semibold text-stone-900">{value}</p>
      </Card>
    </Link>
  );
}
