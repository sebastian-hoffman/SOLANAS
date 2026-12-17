"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { deleteFile, IMAGE_TYPES, MAX_UPLOAD_BYTES, newKey, putFile } from "@/lib/storage";

export async function uploadPhoto(houseId: string, formData: FormData): Promise<{ error?: string }> {
  await requirePermission("houses:write");
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "No se recibió el archivo" };
  if (!IMAGE_TYPES.includes(file.type)) return { error: `${file.name}: formato no soportado (usá JPG, PNG o WEBP)` };
  if (file.size > MAX_UPLOAD_BYTES) return { error: `${file.name}: supera los 15 MB` };

  const house = await db.house.findUnique({ where: { id: houseId }, select: { id: true } });
  if (!house) return { error: "Casa inexistente" };

  const key = newKey(`public/casas/${houseId}`, file.type);
  try {
    await putFile(key, Buffer.from(await file.arrayBuffer()), file.type);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No se pudo guardar la foto" };
  }
  const count = await db.housePhoto.count({ where: { houseId } });
  await db.housePhoto.create({ data: { houseId, key, contentType: file.type, order: count } });
  revalidatePath(`/panel/casas/${houseId}`);
  return {};
}

export async function deletePhoto(photoId: string) {
  await requirePermission("houses:write");
  const photo = await db.housePhoto.delete({ where: { id: photoId } });
  await deleteFile(photo.key);
  revalidatePath(`/panel/casas/${photo.houseId}`);
}

export async function makeCover(photoId: string) {
  await requirePermission("houses:write");
  const photo = await db.housePhoto.findUniqueOrThrow({ where: { id: photoId } });
  const photos = await db.housePhoto.findMany({ where: { houseId: photo.houseId }, orderBy: { order: "asc" } });
  const ordered = [photo, ...photos.filter((p) => p.id !== photoId)];
  await db.$transaction(ordered.map((p, i) => db.housePhoto.update({ where: { id: p.id }, data: { order: i } })));
  revalidatePath(`/panel/casas/${photo.houseId}`);
}
