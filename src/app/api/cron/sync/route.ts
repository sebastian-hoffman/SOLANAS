import { syncAll } from "@/lib/ical";

// Para un cron externo (ej. servicio Cron de Railway): GET /api/cron/sync con header
// "Authorization: Bearer <CRON_SECRET>".
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("No autorizado", { status: 401 });
  }
  const houses = await syncAll();
  return Response.json({ ok: true, houses });
}
