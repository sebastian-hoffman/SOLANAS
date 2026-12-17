import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/roles";
import { missingQty } from "@/lib/inventory";
import { ButtonLink, Card, PageHeader } from "@/components/ui";
import { CountForm } from "./count-form";
import { saveCount } from "../../actions";

export const metadata: Metadata = { title: "Control de inventario" };

export default async function InventarioCasaPage({ params }: PageProps<"/panel/inventario/casa/[id]">) {
  const user = await requirePermission("inventory:read");
  const { id } = await params;
  const house = await db.house.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!house) notFound();
  const [products, items] = await Promise.all([
    db.product.findMany({ where: { active: true }, orderBy: [{ category: "asc" }, { name: "asc" }] }),
    db.houseItem.findMany({ where: { houseId: id } }),
  ]);
  const rows = products.map((p) => {
    const it = items.find((i) => i.productId === p.id);
    return {
      id: p.id,
      name: p.name,
      category: p.category,
      unit: p.unit,
      defaultQty: p.defaultQty,
      expected: it?.expected ?? null,
      current: it?.current ?? null,
    };
  });
  const missing = rows
    .map((r) => ({ ...r, missing: missingQty(r.expected ?? r.defaultQty, r.current) }))
    .filter((r) => r.missing > 0);

  return (
    <>
      <PageHeader
        title={`Inventario · ${house.name}`}
        description="Anotá cuántos hay. 'Debería haber' vacío usa la cantidad estándar."
        actions={
          <ButtonLink href="/panel/inventario" variant="secondary">
            Volver
          </ButtonLink>
        }
      />
      {missing.length > 0 && (
        <Card className="mb-6">
          <h2 className="mb-2 font-semibold">Falta en esta casa</h2>
          <p className="text-sm text-stone-700">{missing.map((m) => `${m.missing} ${m.name.toLowerCase()}`).join(" · ")}</p>
        </Card>
      )}
      {products.length === 0 ? (
        <Card className="text-sm text-stone-600">Todavía no hay productos definidos.</Card>
      ) : can(user.role, "inventory:write") ? (
        <CountForm action={saveCount.bind(null, house.id)} rows={rows} />
      ) : (
        <Card className="text-sm text-stone-600">Solo lectura: tu rol no puede modificar el inventario.</Card>
      )}
    </>
  );
}
