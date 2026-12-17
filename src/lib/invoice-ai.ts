import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

export function invoiceAiEnabled() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

const ExtractedInvoice = z.object({
  provider: z
    .string()
    .nullable()
    .describe("Empresa o persona que emite la factura, ej. UTE, OSE, Antel. Si es un proveedor de la lista, usá exactamente ese nombre"),
  providerTaxId: z.string().nullable().describe("RUT (Uruguay) o CUIT (Argentina) del emisor, tal como aparece"),
  description: z.string().describe("Concepto breve del gasto, en español"),
  category: z.enum(["SERVICIO", "MANTENIMIENTO", "LIMPIEZA", "IMPUESTO", "EQUIPAMIENTO", "OTRO"]),
  subcategory: z.string().nullable().describe("Tipo concreto: Luz, Agua, Internet, Jardinería, Plomería, etc."),
  amount: z.number().nullable().describe("Total a pagar, como número (sin separadores de miles)"),
  currency: z.enum(["UYU", "USD", "ARS"]).nullable(),
  issueDate: z.string().nullable().describe("Fecha de emisión en formato YYYY-MM-DD"),
  dueDate: z.string().nullable().describe("Fecha de vencimiento en formato YYYY-MM-DD"),
  invoiceNumber: z.string().nullable(),
  houseId: z.string().nullable().describe("id de la casa de la lista si la factura permite identificarla; si no, null"),
  notes: z.string().nullable().describe("Dudas o datos que no se pudieron leer con seguridad"),
});

export type ExtractedInvoice = z.infer<typeof ExtractedInvoice>;

const SYSTEM = `Leés facturas y comprobantes de gastos de un complejo de casas de alquiler en Uruguay.
Extraé los datos pedidos. Las facturas suelen estar en pesos uruguayos (UYU, "$" o "$U"), dólares (USD, "U$S") o pesos argentinos (ARS).
En Uruguay las fechas se escriben día/mes/año: convertilas a YYYY-MM-DD.
Los importes usan punto para miles y coma para decimales ("3.840,50" = 3840.50).
Usá el total final a pagar. Si un dato no aparece o no se lee con seguridad, devolvé null y explicalo en notes.
Si el emisor coincide con un proveedor de la lista dada (por RUT o por nombre, aunque esté escrito distinto), devolvé en provider el nombre exacto de la lista.
Para houseId, elegí solo de la lista de casas dada, comparando nombre, lote, dirección o número de cliente/servicio; si hay dudas, null.`;

export async function extractInvoice(
  file: Buffer,
  contentType: string,
  houses: { id: string; name: string; lot: string | null; address: string | null }[],
  suppliers: { name: string; taxId: string | null }[] = [],
): Promise<ExtractedInvoice> {
  const client = new Anthropic();
  const data = file.toString("base64");
  const source =
    contentType === "application/pdf"
      ? ({ type: "document", source: { type: "base64", media_type: "application/pdf", data } } as const)
      : ({
          type: "image",
          source: {
            type: "base64",
            media_type: contentType as "image/jpeg" | "image/png" | "image/webp" | "image/gif",
            data,
          },
        } as const);

  const response = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(ExtractedInvoice) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: [
          source,
          {
            type: "text",
            text: `Casas del complejo:\n${houses
              .map((h) => `- id=${h.id} · ${h.name}${h.lot ? ` · lote ${h.lot}` : ""}${h.address ? ` · ${h.address}` : ""}`)
              .join("\n") || "(sin casas cargadas)"}\n\nProveedores registrados:\n${
              suppliers.map((p) => `- ${p.name}${p.taxId ? ` · RUT ${p.taxId}` : ""}`).join("\n") || "(ninguno)"
            }\n\nExtraé los datos de esta factura.`,
          },
        ],
      },
    ],
  });

  if (response.stop_reason === "refusal" || !response.parsed_output) {
    throw new Error("No se pudo leer la factura");
  }
  const out = response.parsed_output;
  // Solo aceptar ids de casas reales.
  if (out.houseId && !houses.some((h) => h.id === out.houseId)) out.houseId = null;
  return out;
}
