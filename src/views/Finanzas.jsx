import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Btn, BtnBorrar, Empty, Field, Filtros, Head, Kpi, Num, Seg, Select, Sheet } from "../ui.jsx";
import { CATEGORIAS_GASTO, ESTADOS_VENTA, fmtDate, fmtDia, incluye, isoDate, money, pagadoDe, porFechaDesc, saldoDe, TIPOS_GASTO, uid } from "../lib.js";
import { pagarRecurrente } from "./Inicio.jsx";

const suma = (l, f) => l.reduce((a, x) => a + (Number(f(x)) || 0), 0);

function FormGasto({ g, s, onClose }) {
  const [f, setF] = useState(g || { fecha: isoDate(), categoria: "Insumos", descripcion: "", monto: "", tipo: "Variable" });
  const set = (c) => setF((x) => ({ ...x, ...c }));
  function guardar() {
    const datos = { ...f, monto: Number(f.monto) };
    if (g) s.patch("gastos", g.id, datos);
    else s.add("gastos", { ...datos, id: uid() });
    s.avisar("Gasto guardado");
    onClose();
  }
  return (
    <Sheet title={g ? "Editar gasto" : "Nuevo gasto"} onClose={onClose} footer={<>
      {g && <BtnBorrar onConfirm={() => { s.del("gastos", g.id); onClose(); }}><Trash2 size={15} /> Eliminar</BtnBorrar>}
      <Btn kind="accent" disabled={!(Number(f.monto) > 0)} onClick={guardar}>Guardar</Btn>
    </>}>
      <div className="form">
        <Field label="Monto"><Num value={f.monto} onChange={(v) => set({ monto: v })} placeholder="0" /></Field>
        <Field label="Fecha"><input type="date" value={f.fecha} onChange={(e) => set({ fecha: e.target.value })} /></Field>
        <Field label="¿En qué?" wide><input value={f.descripcion} onChange={(e) => set({ descripcion: e.target.value })} placeholder="Ej: rollo PLA negro" /></Field>
        <Field label="Categoría"><Select value={f.categoria} options={CATEGORIAS_GASTO} onChange={(v) => set({ categoria: v })} /></Field>
        <Field label="Tipo"><Select value={f.tipo} options={TIPOS_GASTO} onChange={(v) => set({ tipo: v })} /></Field>
      </div>
    </Sheet>
  );
}

function FormRecurrente({ r, s, onClose }) {
  const [f, setF] = useState(r || { concepto: "", monto: "", frecuencia: "Mensual", proximoPago: isoDate(), categoria: "Servicio" });
  const set = (c) => setF((x) => ({ ...x, ...c }));
  function guardar() {
    const datos = { ...f, monto: Number(f.monto) };
    if (r) s.patch("recurrentes", r.id, datos);
    else s.add("recurrentes", { ...datos, id: uid(), activo: true });
    onClose();
  }
  return (
    <Sheet title={r ? "Editar pago fijo" : "Nuevo pago fijo"} onClose={onClose} footer={<>
      {r && <BtnBorrar onConfirm={() => { s.del("recurrentes", r.id); onClose(); }}><Trash2 size={15} /> Eliminar</BtnBorrar>}
      <Btn kind="accent" disabled={!f.concepto.trim() || !(Number(f.monto) > 0)} onClick={guardar}>Guardar</Btn>
    </>}>
      <div className="form">
        <Field label="Concepto" wide><input value={f.concepto} onChange={(e) => set({ concepto: e.target.value })} placeholder="Ej: Alquiler del taller" /></Field>
        <Field label="Monto"><Num value={f.monto} onChange={(v) => set({ monto: v })} /></Field>
        <Field label="Cada cuánto"><Select value={f.frecuencia} options={["Semanal", "Mensual", "Anual"]} onChange={(v) => set({ frecuencia: v })} /></Field>
        <Field label="Próximo pago" wide><input type="date" value={f.proximoPago} onChange={(e) => set({ proximoPago: e.target.value })} /></Field>
      </div>
    </Sheet>
  );
}

export default function Finanzas({ s, nav }) {
  const [vista, setVista] = useState("gastos");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState([]);
  const [tipo, setTipo] = useState([]);
  const [estado, setEstado] = useState([]);
  const [canal, setCanal] = useState([]);
  const [form, setForm] = useState(null); // { tipo: "gasto" | "fijo", item? }

  const cobrado = suma(s.ventas, pagadoDe);
  const gastado = suma(s.gastos, (g) => g.monto);
  const gastos = s.gastos.filter((g) => incluye(q, g.descripcion, g.categoria) && (!cat.length || cat.includes(g.categoria)) && (!tipo.length || tipo.includes(g.tipo))).sort(porFechaDesc);
  const ingresos = s.ventas.filter((v) => incluye(q, v.cliente, v.productoNombre) && (!estado.length || estado.includes(v.estado)) && (!canal.length || canal.includes(v.canal))).sort(porFechaDesc);
  const grupos = vista === "gastos"
    ? [{ label: "Categoría", options: CATEGORIAS_GASTO, value: cat, onChange: setCat }, { label: "Tipo", options: TIPOS_GASTO, value: tipo, onChange: setTipo }]
    : [{ label: "Estado", options: ESTADOS_VENTA, value: estado, onChange: setEstado }, { label: "Canal", options: [...new Set(s.ventas.map((v) => v.canal).filter(Boolean))], value: canal, onChange: setCanal }];

  return (
    <div className="page">
      <Head title="Finanzas"><Btn kind="accent" onClick={() => setForm({ tipo: vista === "fijos" ? "fijo" : "gasto" })}><Plus size={16} /> {vista === "fijos" ? "Pago fijo" : "Gasto"}</Btn></Head>
      <div className="kpis three">
        <Kpi label="Cobrado" value={money(cobrado)} tone="ok" sub={`${money(suma(s.ventas, saldoDe))} por cobrar`} />
        <Kpi label="Gastado" value={money(gastado)} tone="bad" />
        <Kpi label="Saldo" value={money(cobrado - gastado)} sub="Cobrado menos gastado" />
      </div>
      <Seg value={vista} onChange={(v) => { setVista(v); setQ(""); }} options={[["gastos", "Gastos"], ["ingresos", "Ingresos"], ["fijos", "Pagos fijos"]]} />
      {vista !== "fijos" && <Filtros key={vista} q={q} onQ={setQ} placeholder={vista === "gastos" ? "Buscar gasto" : "Buscar cliente o producto"} grupos={grupos} />}

      {vista === "gastos" && (gastos.length ? (
        <div className="card list">
          <div className="section-title small muted"><span>{gastos.length} gastos</span><b>{money(suma(gastos, (g) => g.monto))}</b></div>
          {gastos.map((g) => (
            <div className="row" key={g.id}><button type="button" className="row-main" onClick={() => setForm({ tipo: "gasto", item: g })}><b>{g.descripcion || g.categoria}</b><small>{fmtDate(g.fecha)} · {g.categoria} · {g.tipo}</small></button><b>{money(g.monto)}</b></div>
          ))}
        </div>
      ) : <Empty>No hay gastos para mostrar.</Empty>)}

      {vista === "ingresos" && (ingresos.length ? (
        <div className="card list">
          <div className="section-title small muted"><span>{ingresos.length} ventas</span><b>{money(suma(ingresos, (v) => v.total))}</b></div>
          {ingresos.map((v) => (
            <div className="row" key={v.id}>
              <button type="button" className="row-main" onClick={() => nav.verVenta(v.id)}><b>{v.cliente}</b><small>{fmtDate(v.fecha)} · {v.productoNombre}</small><small>{v.metodoPago} · {v.estado}</small></button>
              <span style={{ textAlign: "right" }}><b>{money(v.total)}</b>{saldoDe(v) > 0 && <><br /><small className="bad">falta {money(saldoDe(v))}</small></>}</span>
            </div>
          ))}
        </div>
      ) : <Empty>No hay ventas para mostrar.</Empty>)}

      {vista === "fijos" && (s.recurrentes.length ? (
        <div className="card list">
          {s.recurrentes.map((r) => (
            <div className="row" key={r.id}>
              <button type="button" className="row-main" onClick={() => setForm({ tipo: "fijo", item: r })}><b>{r.concepto}</b><small>{money(r.monto)} · {r.frecuencia} · vence {fmtDia(r.proximoPago)}</small></button>
              <Btn size="sm" onClick={() => pagarRecurrente(s, r)}>Pagado</Btn>
            </div>
          ))}
        </div>
      ) : <Empty>Cargá alquiler, suscripciones o servicios y te avisamos en Inicio una semana antes.</Empty>)}

      {form?.tipo === "gasto" && <FormGasto g={form.item} s={s} onClose={() => setForm(null)} />}
      {form?.tipo === "fijo" && <FormRecurrente r={form.item} s={s} onClose={() => setForm(null)} />}
    </div>
  );
}
