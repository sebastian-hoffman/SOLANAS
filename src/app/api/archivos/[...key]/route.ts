import { getCurrentUser } from "@/lib/auth";
import { can } from "@/lib/roles";
import { getFile } from "@/lib/storage";

const TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
  pdf: "application/pdf",
};

export async function GET(_req: Request, ctx: RouteContext<"/api/archivos/[...key]">) {
  const { key: parts } = await ctx.params;
  const key = parts.join("/");
  if (key.includes("..")) return new Response("No encontrado", { status: 404 });

  const isPublic = key.startsWith("public/");
  if (!isPublic) {
    const user = await getCurrentUser();
    if (!user || !can(user.role, "expenses:read")) {
      return new Response("No autorizado", { status: 401 });
    }
  }

  const data = await getFile(key);
  if (!data) return new Response("No encontrado", { status: 404 });
  const ext = key.split(".").pop() ?? "";
  return new Response(Buffer.from(data), {
    headers: {
      "Content-Type": TYPES[ext] ?? "application/octet-stream",
      "Cache-Control": isPublic ? "public, max-age=31536000, immutable" : "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
