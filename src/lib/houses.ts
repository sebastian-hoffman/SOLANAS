import type { HouseStatus } from "@/generated/prisma/enums";

export const HOUSE_STATUS_LABELS: Record<HouseStatus, string> = {
  EN_CONSTRUCCION: "En construcción",
  EN_ALQUILER: "En alquiler",
  INACTIVA: "Inactiva",
};

export const HOUSE_STATUS_TONE: Record<HouseStatus, "amber" | "green" | "stone"> = {
  EN_CONSTRUCCION: "amber",
  EN_ALQUILER: "green",
  INACTIVA: "stone",
};

export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
