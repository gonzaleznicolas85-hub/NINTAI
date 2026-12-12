import React, { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Empty, Head, Kpi, Seg } from "../ui.jsx";
import { ESTADOS_COMPLETOS, isoDate, money } from "../lib.js";

const agrupar = (l, clave, valor) => {
  const m = {};
  l.forEach((x) => { const k = clave(x) || "Sin dato"; m[k] = (m[k] || 0) + (Number(valor(x)) || 0); });
  return Object.entries(m);
};
const corto = (n) =>
  n === 0 ? "$0"
    : Math.abs(n) >= 1e6 ? `$${(n / 1e6).toLocaleString("es-AR", { maximumFractionDigits: 1 })} M`
    : `$${Math.round(n / 1000)} mil`;

function Ranking({ datos, formato }) {
  const max = Math.max(...datos.map(([, v]) => v), 1);
  return (
    <div className="stack">
      {datos.map(([k, v]) => (
        <div key={k}><div className="total small"><span>{k}</span><b>{formato(v)}</b></div><div className="bar"><i style={{ width: `${(v / max) * 100}%` }} /></div></div>
      ))}
    </div>
  );
}

export default function Reportes({ s }) {
  const [periodo, setPeriodo] = useState("todo");
  const hoy = isoDate();
  const desde = { mes: hoy.slice(0, 7), anio: hoy.slice(0, 4), todo: "" }[periodo];
  const ventas = useMemo(() => s.ventas.filter((v) => ESTADOS_COMPLETOS.includes(v.estado) && String(v.fecha).startsWith(desde)), [s.ventas, desde]);
  const gastos = s.gastos.filter((g) => String(g.fecha).startsWith(desde)).reduce((a, g) => a + (Number(g.monto) || 0), 0);
  const total = ventas.reduce((a, v) => a + (Number(v.total) || 0), 0);
  // Los productos a medida no tienen costo cargado: su ganancia no se suma, para no inflarla.
  const bruta = ventas.reduce((a, v) => {
    const p = s.productos.find((x) => x.id === v.productoId);
    return p ? a + (Number(v.total) || 0) - (Number(p.costoFinal) || 0) * (Number(v.cantidad) || 1) : a;
  }, 0);
  const porMes = agrupar(ventas, (v) => String(v.fecha).slice(0, 7), (v) => v.total).sort().map(([m, t]) => ({ mes: `${m.slice(5)}/${m.slice(2, 4)}`, total: t }));
  const porProducto = agrupar(ventas, (v) => v.productoNombre, (v) => v.cantidad || 1).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const porCanal = agrupar(ventas, (v) => v.canal, (v) => v.total).sort((a, b) => b[1] - a[1]);

  return (
    <div className="page">
      <Head title="Reportes" sub="Cuenta las ventas entregadas o finalizadas." />
      <Seg value={periodo} onChange={setPeriodo} options={[["mes", "Este mes"], ["anio", "Este año"], ["todo", "Todo"]]} />
      <div className="kpis">
        <Kpi label="Ventas" value={money(total)} sub={`${ventas.length} pedidos`} />
        <Kpi label="Ganancia neta" value={money(bruta - gastos)} tone={bruta - gastos >= 0 ? "ok" : "bad"} sub="Sin contar ventas a medida" />
        <Kpi label="Gastos" value={money(gastos)} />
        <Kpi label="Venta promedio" value={money(ventas.length ? total / ventas.length : 0)} />
      </div>
      {ventas.length === 0 ? <Empty>No hay ventas cerradas en este período.</Empty> : (
        <>
          <section className="card stack">
            <h2>Ventas por mes</h2>
            <ResponsiveContainer width="100%" height={230}>
              <BarChart data={porMes} margin={{ left: 0, right: 4, top: 6, bottom: 0 }}>
                <CartesianGrid stroke="#ddd7c5" vertical={false} />
                <XAxis dataKey="mes" tick={{ fontSize: 12, fill: "#5d6459" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: "#5d6459" }} axisLine={false} tickLine={false} width={62} tickFormatter={corto} />
                <Tooltip formatter={(v) => [money(v), "Ventas"]} cursor={{ fill: "#e9e4d5" }} contentStyle={{ borderRadius: 10, border: "1px solid #ddd7c5" }} />
                <Bar dataKey="total" fill="#2f5d55" radius={[4, 4, 0, 0]} maxBarSize={54} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </section>
          <div className="two">
            <section className="card stack"><h2>Más vendidos</h2><Ranking datos={porProducto} formato={(v) => `${v} u.`} /></section>
            <section className="card stack"><h2>Por canal</h2><Ranking datos={porCanal} formato={money} /></section>
          </div>
        </>
      )}
    </div>
  );
}
