"use client";

import { useActionState, useRef, useState } from "react";
import type { AnalyzeResult, ExpenseFormState } from "./actions";
import { Button, Field, FormMessage, Input, Select } from "@/components/ui";
import { CATEGORY_LABELS, SUBCATEGORY_SUGGESTIONS } from "@/lib/expenses";
import { SupplierInput, type SupplierChoice } from "@/components/supplier-input";

type Action = (prev: ExpenseFormState, formData: FormData) => Promise<ExpenseFormState>;

export function ExpenseForm({
  action,
  analyze,
  initial,
  houses,
  suppliers,
  isNew,
  aiEnabled,
  invoiceUrl,
}: {
  action: Action;
  analyze?: (fd: FormData) => Promise<AnalyzeResult>;
  initial: Record<string, string>;
  houses: { id: string; name: string }[];
  suppliers: SupplierChoice[];
  isNew: boolean;
  aiEnabled: boolean;
  invoiceUrl?: string | null;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [analysis, setAnalysis] = useState<AnalyzeResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const values = { ...initial, ...(analysis?.values ?? {}), ...(state?.values ?? {}) };
  const errors = state?.errors ?? {};
  const [status, setStatus] = useState(values.status || "PENDIENTE");

  async function onFile(file: File | undefined) {
    if (!file || !analyze) return;
    setAnalyzing(true);
    const fd = new FormData();
    fd.append("file", file);
    const res = await analyze(fd);
    setAnalysis(res);
    setAnalyzing(false);
  }

  const formKey = JSON.stringify([state ?? null, analysis?.invoiceKey ?? null]);
  const invoiceKey = analysis?.invoiceKey ?? values.invoiceKey;

  return (
    <div className="flex flex-col gap-6">
      {isNew && analyze && (
        <section className="rounded-lg border-2 border-dashed border-stone-300 bg-white p-5">
          <input
            ref={fileInput}
            type="file"
            accept="image/*,application/pdf"
            capture="environment"
            className="hidden"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex-1">
              <p className="font-semibold">
                {analysis?.invoiceKey ? `Factura adjunta: ${analysis.invoiceName}` : "Subí la factura (foto o PDF)"}
              </p>
              <p className="text-sm text-stone-600">
                {aiEnabled
                  ? "Leemos proveedor, fechas, importe, moneda y casa. Revisá los datos antes de guardar."
                  : "Se adjunta al gasto. Para leerla automáticamente hay que configurar ANTHROPIC_API_KEY."}
              </p>
            </div>
            <Button type="button" variant={analysis ? "secondary" : "primary"} disabled={analyzing} onClick={() => fileInput.current?.click()}>
              {analyzing ? (aiEnabled ? "Leyendo factura…" : "Subiendo…") : analysis ? "Cambiar archivo" : "Subir factura"}
            </Button>
          </div>
          {analysis?.error && (
            <div className="mt-3">
              <FormMessage message={analysis.error} />
            </div>
          )}
          {analysis?.aiUsed && (
            <p className="mt-3 rounded-md bg-teal-50 px-3 py-2 text-sm text-teal-900">
              Datos completados automáticamente. Revisalos antes de guardar.
              {analysis.notes ? ` Nota: ${analysis.notes}` : ""}
            </p>
          )}
        </section>
      )}

      <form key={formKey} action={formAction} className="flex flex-col gap-6">
        <input type="hidden" name="invoiceKey" value={invoiceKey ?? ""} />
        <input type="hidden" name="invoiceContentType" value={analysis?.invoiceContentType ?? values.invoiceContentType ?? ""} />
        <input type="hidden" name="invoiceName" value={analysis?.invoiceName ?? values.invoiceName ?? ""} />
        <input type="hidden" name="extracted" value={analysis?.values ? JSON.stringify({ ...analysis.values, notes: analysis.notes }) : ""} />
        <input type="hidden" name="recurringId" value={values.recurringId ?? ""} />
        <input type="hidden" name="providerTaxId" value={values.providerTaxId ?? ""} />

        <div className="grid gap-4 rounded-lg border border-stone-200 bg-white p-5 sm:grid-cols-2">
          <Field label="Casa" htmlFor="houseId" error={errors.houseId}>
            <Select id="houseId" name="houseId" defaultValue={values.houseId ?? ""}>
              <option value="">Común del complejo</option>
              {houses.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Categoría" htmlFor="category" error={errors.category}>
            <Select id="category" name="category" defaultValue={values.category || "SERVICIO"}>
              {Object.entries(CATEGORY_LABELS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Tipo" htmlFor="subcategory" error={errors.subcategory} hint="Ej. Luz, Agua, Internet, Jardinería">
            <Input id="subcategory" name="subcategory" list="subcats" defaultValue={values.subcategory} />
            <datalist id="subcats">
              {SUBCATEGORY_SUGGESTIONS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </Field>
          <Field label="Proveedor" htmlFor="provider" error={errors.provider}>
            <SupplierInput id="provider" suppliers={suppliers} defaultValue={values.provider} />
          </Field>
          <Field label="Descripción" htmlFor="description" error={errors.description} className="sm:col-span-2">
            <Input id="description" name="description" defaultValue={values.description} required />
          </Field>
          <Field label="Importe" htmlFor="amount" error={errors.amount}>
            <Input id="amount" name="amount" inputMode="decimal" defaultValue={values.amount} required />
          </Field>
          <Field label="Moneda" htmlFor="currency" error={errors.currency}>
            <Select id="currency" name="currency" defaultValue={values.currency || "UYU"}>
              <option value="UYU">Pesos uruguayos (UYU)</option>
              <option value="USD">Dólares (USD)</option>
              <option value="ARS">Pesos argentinos (ARS)</option>
            </Select>
          </Field>
          <Field label="Fecha de la factura" htmlFor="issueDate" error={errors.issueDate}>
            <Input id="issueDate" name="issueDate" type="date" defaultValue={values.issueDate} required />
          </Field>
          <Field label="Vencimiento" htmlFor="dueDate" error={errors.dueDate}>
            <Input id="dueDate" name="dueDate" type="date" defaultValue={values.dueDate} />
          </Field>
          <Field label="Estado" htmlFor="status" error={errors.status}>
            <Select id="status" name="status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="PENDIENTE">Pendiente de pago</option>
              <option value="PAGADO">Pagado</option>
            </Select>
          </Field>
          {status === "PAGADO" ? (
            <Field label="Fecha de pago" htmlFor="paidAt" error={errors.paidAt}>
              <Input id="paidAt" name="paidAt" type="date" defaultValue={values.paidAt} />
            </Field>
          ) : (
            <input type="hidden" name="paidAt" value="" />
          )}
          <Field
            label="Tipo de cambio (opcional)"
            htmlFor="perUsd"
            error={errors.perUsd}
            hint="Unidades por 1 USD. Vacío = cotización del día de la factura."
          >
            <Input id="perUsd" name="perUsd" inputMode="decimal" defaultValue={values.perUsd} />
          </Field>
        </div>

        {isNew && !values.recurringId && (
          <label className="flex flex-wrap items-center gap-2 text-sm text-stone-700">
            <input type="checkbox" name="makeRecurring" defaultChecked={values.makeRecurring === "on"} className="h-4 w-4 accent-teal-700" />
            Es un gasto que se repite cada
            <select name="frequencyMonths" defaultValue={values.frequencyMonths || "1"} className="rounded border border-stone-300 px-2 py-1">
              <option value="1">mes</option>
              <option value="2">2 meses</option>
              <option value="3">3 meses</option>
              <option value="6">6 meses</option>
              <option value="12">año</option>
            </select>
            : avisarme antes del próximo vencimiento
          </label>
        )}
        {!isNew || values.recurringId ? (
          <>
            <input type="hidden" name="makeRecurring" value="" />
            <input type="hidden" name="frequencyMonths" value="1" />
          </>
        ) : null}

        {invoiceUrl && (
          <a href={invoiceUrl} target="_blank" className="text-sm font-medium text-teal-800 hover:underline">
            Ver factura adjunta
          </a>
        )}

        <div className="flex items-center gap-4">
          <Button type="submit" disabled={pending || analyzing}>
            {pending ? "Guardando…" : isNew ? "Guardar gasto" : "Guardar cambios"}
          </Button>
          <FormMessage message={state?.message} ok />
        </div>
      </form>
    </div>
  );
}
