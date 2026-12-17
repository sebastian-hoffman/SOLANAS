export const PRODUCT_CATEGORIES = ["Cocina", "Vajilla y cubiertos", "Blancos", "Baño", "Limpieza", "Electro", "Exterior", "Otro"];

/** Lista sugerida para arrancar el catálogo (cantidades pensadas para una casa de ~6 huéspedes). */
export const SUGGESTED_PRODUCTS: { name: string; category: string; unit?: string; defaultQty: number }[] = [
  { name: "Tenedores", category: "Vajilla y cubiertos", defaultQty: 8 },
  { name: "Cuchillos", category: "Vajilla y cubiertos", defaultQty: 8 },
  { name: "Cucharas", category: "Vajilla y cubiertos", defaultQty: 8 },
  { name: "Cucharitas", category: "Vajilla y cubiertos", defaultQty: 8 },
  { name: "Platos playos", category: "Vajilla y cubiertos", defaultQty: 8 },
  { name: "Platos hondos", category: "Vajilla y cubiertos", defaultQty: 8 },
  { name: "Platos de postre", category: "Vajilla y cubiertos", defaultQty: 8 },
  { name: "Vasos", category: "Vajilla y cubiertos", defaultQty: 8 },
  { name: "Copas", category: "Vajilla y cubiertos", defaultQty: 8 },
  { name: "Tazas", category: "Vajilla y cubiertos", defaultQty: 8 },
  { name: "Ollas", category: "Cocina", defaultQty: 3 },
  { name: "Sartenes", category: "Cocina", defaultQty: 2 },
  { name: "Juego de utensilios de cocina", category: "Cocina", unit: "juegos", defaultQty: 1 },
  { name: "Tabla de picar", category: "Cocina", defaultQty: 2 },
  { name: "Cafetera", category: "Electro", defaultQty: 1 },
  { name: "Pava eléctrica", category: "Electro", defaultQty: 1 },
  { name: "Juego de sábanas (2 plazas)", category: "Blancos", unit: "juegos", defaultQty: 4 },
  { name: "Juego de sábanas (1 plaza)", category: "Blancos", unit: "juegos", defaultQty: 4 },
  { name: "Almohadas", category: "Blancos", defaultQty: 8 },
  { name: "Acolchados", category: "Blancos", defaultQty: 4 },
  { name: "Toallas", category: "Baño", defaultQty: 8 },
  { name: "Toallones", category: "Baño", defaultQty: 8 },
  { name: "Toallas de piscina", category: "Baño", defaultQty: 6 },
  { name: "Alfombra de baño", category: "Baño", defaultQty: 2 },
  { name: "Secador de pelo", category: "Electro", defaultQty: 1 },
  { name: "Escoba y pala", category: "Limpieza", unit: "juegos", defaultQty: 1 },
  { name: "Balde y lampazo", category: "Limpieza", unit: "juegos", defaultQty: 1 },
  { name: "Reposeras", category: "Exterior", defaultQty: 6 },
  { name: "Utensilios de parrilla", category: "Exterior", unit: "juegos", defaultQty: 1 },
];

export function missingQty(expected: number, current: number | null) {
  return current == null ? 0 : Math.max(0, expected - current);
}
