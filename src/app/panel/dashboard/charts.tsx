"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const INCOME = "#009488";
const EXPENSE = "#C9711F";

const usd = (v: number) => `USD ${new Intl.NumberFormat("es-UY", { maximumFractionDigits: 0 }).format(v)}`;

export function MonthlyChart({ data }: { data: { month: string; ingresos: number; gastos: number }[] }) {
  return (
    <div>
      <div className="mb-2 flex gap-4 text-xs text-stone-700">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: INCOME }} />
          Ingresos
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: EXPENSE }} />
          Gastos
        </span>
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={2} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#EDEBE5" />
            <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: "#D6D2C7" }} tick={{ fontSize: 12, fill: "#57534C" }} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={64}
              tick={{ fontSize: 12, fill: "#57534C" }}
              tickFormatter={(v: number) => new Intl.NumberFormat("es-UY", { notation: "compact" }).format(v)}
            />
            <Tooltip
              cursor={{ fill: "rgba(0,0,0,0.04)" }}
              formatter={(v, name) => [usd(Number(v)), name === "ingresos" ? "Ingresos" : "Gastos"]}
              contentStyle={{ borderRadius: 8, border: "1px solid #E4E1D8", fontSize: 13 }}
            />
            <Bar dataKey="ingresos" fill={INCOME} radius={[4, 4, 0, 0]} maxBarSize={22} />
            <Bar dataKey="gastos" fill={EXPENSE} radius={[4, 4, 0, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
