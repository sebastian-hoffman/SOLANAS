import type { Metadata } from "next";
import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { Badge, Button, ButtonLink, Card, PageHeader } from "@/components/ui";
import { ProductForm } from "./product-form";
import { loadSuggested, saveProduct, toggleProduct } from "../actions";

export const metadata: Metadata = { title: "Productos" };

export default async function ProductosPage({ searchParams }: PageProps<"/panel/inventario/productos">) {
  await requirePermission("inventory:write");
  const { editar } = await searchParams;
  const products = await db.product.findMany({ orderBy: [{ active: "desc" }, { category: "asc" }, { name: "asc" }] });
  const editing = products.find((p) => p.id === editar);

  return (
    <>
      <PageHeader
        title="Productos"
        description="Lo que cada casa tiene que tener: cubiertos, blancos, cocina, limpieza…"
        actions={
          <ButtonLink href="/panel/inventario" variant="secondary">
            Volver al inventario
          </ButtonLink>
        }
      />
      <Card className="mb-6">
        <h2 className="mb-4 font-semibold">{editing ? `Editar: ${editing.name}` : "Nuevo producto"}</h2>
        <ProductForm
          key={editing?.id ?? "nuevo"}
          action={saveProduct.bind(null, editing?.id ?? null)}
          initial={
            editing
              ? {
                  id: editing.id,
                  name: editing.name,
                  category: editing.category,
                  unit: editing.unit,
                  defaultQty: String(editing.defaultQty),
                  notes: editing.notes ?? "",
                }
              : {}
          }
        />
      </Card>
      {products.length === 0 ? (
        <Card className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-stone-600">
            Todavía no hay productos. Podés arrancar con una lista sugerida (cubiertos, vajilla, blancos, baño…) y ajustarla.
          </p>
          <form action={loadSuggested}>
            <Button type="submit">Cargar lista sugerida</Button>
          </form>
        </Card>
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3">Producto</th>
                <th className="px-4 py-3">Categoría</th>
                <th className="px-4 py-3 text-right">Estándar por casa</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-b border-stone-100 last:border-0">
                  <td className="px-4 py-3">
                    <Link href={`?editar=${p.id}`} className="font-medium text-teal-800 hover:underline">
                      {p.name}
                    </Link>
                    {!p.active && (
                      <span className="ml-2">
                        <Badge>Inactivo</Badge>
                      </span>
                    )}
                    {p.notes && <span className="block text-xs text-stone-500">{p.notes}</span>}
                  </td>
                  <td className="px-4 py-3">{p.category}</td>
                  <td className="px-4 py-3 text-right">
                    {p.defaultQty} {p.unit}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <form action={toggleProduct.bind(null, p.id, !p.active)}>
                      <button className="text-xs text-stone-600 hover:underline">{p.active ? "Desactivar" : "Reactivar"}</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
