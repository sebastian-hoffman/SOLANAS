import type { ExpenseCategory, ExpenseStatus } from "@/generated/prisma/enums";

export const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  SERVICIO: "Servicio",
  MANTENIMIENTO: "Mantenimiento",
  LIMPIEZA: "Limpieza",
  IMPUESTO: "Impuesto / tributo",
  EQUIPAMIENTO: "Equipamiento",
  OTRO: "Otro",
};

export const CATEGORIES = Object.keys(CATEGORY_LABELS) as ExpenseCategory[];

export const STATUS_LABELS: Record<ExpenseStatus, string> = {
  PENDIENTE: "Pendiente",
  PAGADO: "Pagado",
};

/** Sugerencias para el campo "tipo" (se puede escribir cualquier otro). */
export const SUBCATEGORY_SUGGESTIONS = [
  "Luz",
  "Agua",
  "Internet",
  "Gas",
  "TV / cable",
  "Celular",
  "Jardinería",
  "Piscina",
  "Plomería",
  "Electricidad",
  "Pintura",
  "Limpieza",
  "Blancos",
  "Contribución inmobiliaria",
  "Seguro",
  "Gastos comunes",
];
