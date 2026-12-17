import "server-only";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";

/**
 * Almacenamiento de archivos (fotos y facturas).
 * - Producción: bucket S3-compatible (Railway Bucket o Cloudflare R2) con S3_* en el entorno.
 * - Desarrollo: carpeta local .uploads/ si no hay bucket configurado.
 *
 * Las claves que empiezan con "public/" se sirven sin login (fotos de casas);
 * el resto requiere permisos (facturas).
 */

const LOCAL_DIR = path.join(process.cwd(), ".uploads");

let client: S3Client | null = null;
function s3() {
  if (!process.env.S3_BUCKET) return null;
  client ??= new S3Client({
    endpoint: process.env.S3_ENDPOINT,
    region: process.env.S3_REGION || "auto",
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
    },
  });
  return client;
}

export function storageConfigured() {
  return Boolean(process.env.S3_BUCKET) || process.env.NODE_ENV !== "production";
}

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/gif": "gif",
  "application/pdf": "pdf",
};

export function newKey(prefix: string, contentType: string) {
  return `${prefix}/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${EXT[contentType] ?? "bin"}`;
}

function safeLocalPath(key: string) {
  const full = path.join(LOCAL_DIR, key);
  if (!full.startsWith(LOCAL_DIR + path.sep)) throw new Error("Clave inválida");
  return full;
}

export async function putFile(key: string, body: Buffer, contentType: string) {
  const c = s3();
  if (c) {
    await c.send(
      new PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key, Body: body, ContentType: contentType }),
    );
    return;
  }
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_UPLOADS !== "true") {
    throw new Error("Falta configurar el almacenamiento de archivos (S3_BUCKET)");
  }
  const full = safeLocalPath(key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, body);
}

export async function getFile(key: string): Promise<Uint8Array | null> {
  const c = s3();
  try {
    if (c) {
      const res = await c.send(new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
      return res.Body ? await res.Body.transformToByteArray() : null;
    }
    return await readFile(safeLocalPath(key));
  } catch {
    return null;
  }
}

export async function deleteFile(key: string) {
  const c = s3();
  try {
    if (c) await c.send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
    else await unlink(safeLocalPath(key));
  } catch {
    // si ya no existe, no pasa nada
  }
}

export function fileUrl(key: string) {
  return `/api/archivos/${key}`;
}

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic"];
export const INVOICE_TYPES = [...IMAGE_TYPES, "application/pdf"];
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
