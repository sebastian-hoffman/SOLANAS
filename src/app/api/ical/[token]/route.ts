import { exportCalendar } from "@/lib/ical";

export async function GET(_req: Request, ctx: RouteContext<"/api/ical/[token]">) {
  const { token } = await ctx.params;
  const body = await exportCalendar(token.replace(/\.ics$/, ""));
  if (!body) return new Response("No encontrado", { status: 404 });
  return new Response(body, {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "no-store" },
  });
}
