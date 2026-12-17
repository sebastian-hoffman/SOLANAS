import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { HouseForm } from "../house-form";
import { createHouse } from "../actions";

export const metadata: Metadata = { title: "Nueva casa" };

export default async function NuevaCasaPage() {
  await requirePermission("houses:write");
  return (
    <>
      <PageHeader title="Nueva casa" />
      <HouseForm action={createHouse} initial={{ status: "EN_CONSTRUCCION" }} submitLabel="Crear casa" />
    </>
  );
}
