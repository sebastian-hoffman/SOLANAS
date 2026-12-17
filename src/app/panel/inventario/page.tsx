import type { Metadata } from "next";
import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { can } from "@/lib/roles";
import { formatDay } from "@/lib/dates";
import { missingQty } from "@/lib/inventory";
import { ButtonLink, Card, PageHeader } from "@/components/ui";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Inventario" };

export default async function InventarioPage({ searchParams }: PageProps<"/panel/inventario">) {
  const user = await requirePermission("inventory:read");
  const { categoria } = await searchParams;
  const canWrite = can(user.role, "inventory:write");

  const [products, houses, items] = await Promise.all([
    db.product.findMany({ where: { active: true }, orderBy: [{ category: "asc" }, { name: "asc" }] }),
    db.house.findMany({ where: { status: { not: "INACTIVA" } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.houseItem.findMany(),
  ]);
  const categories = [...new Set(products.map((p) => p.category))];
  const shown = typeof categoria === "string" && categoria ? products.filter((p) => p.category === categoria) : products;

  const item = (houseId: string, productId: string) => items.find((i) => i.houseId === houseId && i.productId === productId);
  const cell = (houseId: string, p: (typeof products)[number]) => {
    const it = item(houseId, p.id);
    const expected = it?.expected ?? p.defaultQty;
    const current = it?.current ?? null;
    return { expected, current, missing: missingQty(expected, current) };
  };

  // Lista de compras: faltantes por producto, con detalle por casa.
  const shopping = shown
    .map((p) => {
      const perHouse = houses
        .map((h) => ({ house: h, missing: cell(h.id, p).missing }))
        .filter((x) => x.missing > 0);
      return { product: p, total: perHouse.reduce((s, x) => s + x.missing, 0), perHouse };
    })
    .filter((x) => x.total > 0);

  const lastCheck = new Map<string, Date>();
  for (const i of items) {
    if (i.checkedAt && (!lastCheck.get(i.houseId) || i.checkedAt > lastCheck.get(i.houseId)!)) lastCheck.set(i.houseId, i.checkedAt);
  }

  return (
    <>
      <PageHeader
        title="Inventario"
        description="Qué falta en cada casa y qué hay que comprar"
        actions={
          canWrite && (
            <ButtonLink href="/panel/inventario/productos" variant="secondary">
              Productos
            </ButtonLink>
          )
        }
      />

      {products.length === 0 ? (
        <Card className="text-sm text-stone-600">
          Todavía no hay productos definidos.{" "}
          {canWrite && (
            <Link href="/panel/inventario/productos" className="font-medium text-teal-800 hover:underline">
              Definí la lista de productos
            </Link>
          )}
        </Card>
      ) : (
        <>
          <Card className="mb-6">
            <h2 className="mb-3 font-semibold">Hacer un control</h2>
            <p className="mb-3 text-sm text-stone-600">Elegí la casa y anotá cuántos hay de cada producto.</p>
            <div className="flex flex-wrap gap-2">
              {houses.map((h) => (
                <Link
                  key={h.id}
                  href={`/panel/inventario/casa/${h.id}`}
                  className="rounded-md border border-stone-300 bg-white px-3 py-2 text-sm hover:border-teal-600"
                >
                  <span className="font-medium">{h.name}</span>
                  <span className="block text-xs text-stone-500">
                    {lastCheck.get(h.id) ? `Último control ${formatDay(lastCheck.get(h.id), { year: undefined })}` : "Sin controlar"}
                  </span>
                </Link>
              ))}
            </div>
          </Card>

          <div className="mb-4 flex flex-wrap gap-2 text-sm">
            <Link
              href="/panel/inventario"
              className={`rounded-full border px-3 py-1 ${!categoria ? "border-teal-700 bg-teal-700 text-white" : "border-stone-300 bg-white"}`}
            >
              Todo
            </Link>
            {categories.map((c) => (
              <Link
                key={c}
                href={`?categoria=${encodeURIComponent(c)}`}
                className={`rounded-full border px-3 py-1 ${categoria === c ? "border-teal-700 bg-teal-700 text-white" : "border-stone-300 bg-white"}`}
              >
                {c}
              </Link>
            ))}
          </div>

          <Card className="mb-6" id="lista-compras">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-semibold">Lista de compras</h2>
              {shopping.length > 0 && <PrintButton />}
            </div>
            {shopping.length === 0 ? (
              <p className="text-sm text-stone-600">No falta nada en las casas controladas.</p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {shopping.map(({ product, total, perHouse }) => (
                  <li key={product.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm">
                    <span>
                      <span className="font-semibold">
                        {total} {product.unit === "unidades" ? "" : `${product.unit} de `}
                        {product.name.toLowerCase()}
                      </span>
                      <span className="block text-xs text-stone-500">{product.category}</span>
                    </span>
                    <span className="text-stone-600">{perHouse.map((x) => `${x.house.name} (${x.missing})`).join(" · ")}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="overflow-x-auto p-0 print:hidden">
            <table className="w-full text-left text-sm" style={{ minWidth: 240 + houses.length * 110 }}>
              <thead className="border-b border-stone-200 bg-stone-50 text-xs text-stone-500">
                <tr>
                  <th className="sticky left-0 bg-stone-50 px-4 py-3 uppercase">Producto</th>
                  {houses.map((h) => (
                    <th key={h.id} className="px-3 py-3 text-center font-semibold">
                      <Link href={`/panel/inventario/casa/${h.id}`} className="hover:underline">
                        {h.name}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <tr key={p.id} className="border-b border-stone-100 last:border-0">
                    <th scope="row" className="sticky left-0 bg-white px-4 py-2 font-medium">
                      {p.name}
                      <span className="block text-xs font-normal text-stone-500">{p.category}</span>
                    </th>
                    {houses.map((h) => {
                      const c = cell(h.id, p);
                      return (
                        <td key={h.id} className="px-3 py-2 text-center">
                          {c.current == null ? (
                            <span className="text-stone-400">— / {c.expected}</span>
                          ) : c.missing > 0 ? (
                            <span className="rounded bg-red-50 px-2 py-0.5 font-medium text-red-700">
                              {c.current} / {c.expected}
                            </span>
                          ) : (
                            <span className="text-emerald-700">
                              {c.current} / {c.expected}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <p className="mt-2 text-xs text-stone-500 print:hidden">Cada celda muestra hay / debería haber. Rojo = falta. Gris = todavía no se contó.</p>
        </>
      )}
    </>
  );
}
