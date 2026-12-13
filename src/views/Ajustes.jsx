import React, { useState } from "react";
import { Copy, Plus, Trash2 } from "lucide-react";
import { Btn, BtnBorrar, Empty, Field, Head, Num, Select, Sheet } from "../ui.jsx";
import { copiar, costoHora, fmtDate, isoDate, itemsDe, money, porFechaDesc, uid, UMBRAL_STOCK_BAJO } from "../lib.js";
import { DEMO } from "../data.js";

const CF = [["consumoW", "Consumo de la impresora (W)"], ["precioKwh", "Precio del kWh"], ["vidaUtilHs", "Vida útil (horas)"], ["costoEquipo", "Costo del equipo"],
  ["pla", "Kilo de PLA ($)"], ["petg", "Kilo de PETG ($)"], ["horasDia", "Horas de impresión por día"]];

// Formulario genérico: campos = [[clave, etiqueta, "num" | "txt"]]
function Form({ titulo, item, campos, onGuardar, onBorrar, onClose, children }) {
  const [f, setF] = useState(item);
  return (
    <Sheet title={titulo} onClose={onClose} footer={<>
      {onBorrar && <BtnBorrar onConfirm={() => { onBorrar(); onClose(); }}><Trash2 size={15} /> Eliminar</BtnBorrar>}
      <Btn kind="accent" onClick={() => {
        const d = { ...f };
        campos.forEach(([k, , t]) => { if (t === "num") d[k] = Number(d[k]) || 0; });
        onGuardar(d);
        onClose();
      }}>Guardar</Btn>
    </>}>
      {children?.(f, setF)}
      <div className="form">
        {campos.map(([k, l, t]) => (
          <Field key={k} label={l}>{t === "num" ? <Num min={undefined} value={f[k]} onChange={(v) => setF({ ...f, [k]: v })} /> : <input value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} />}</Field>
        ))}
      </div>
    </Sheet>
  );
}

export function Stock({ s }) {
  const [edit, setEdit] = useState(null);
  const lista = [...s.insumos].sort((a, b) => Number(a.stockRestante) - Number(b.stockRestante));
  const nuevo = { tipo: "Filamento", material: "PLA", color: "", acabado: "Matte", marca: "", pesoRollo: 1000, costoRollo: 0, costoPorGramo: 0, stockRestante: 1000 };
  return (
    <div className="page">
      <Head title="Stock de filamento" sub="Tocá uno para ajustar los gramos o sumar un rollo."><Btn kind="accent" onClick={() => setEdit(nuevo)}><Plus size={16} /> Filamento</Btn></Head>
      {lista.length === 0 ? <Empty>No hay filamentos cargados.</Empty> : (
        <div className="cards">
          {lista.map((i) => {
            const n = Number(i.stockRestante) || 0;
            return (
              <button type="button" className="card order" key={i.id} onClick={() => setEdit(i)}>
                <span className="order-top"><span><b>{i.color} {i.acabado}</b><small>{i.marca} · ${i.costoPorGramo}/g</small></span><strong className={n < UMBRAL_STOCK_BAJO ? "bad" : ""}>{Math.round(n)} g</strong></span>
                <span className="bar" style={{ flex: "none" }}><i className={n < UMBRAL_STOCK_BAJO ? "low" : ""} style={{ width: `${Math.max(0, Math.min(100, (n / (Number(i.pesoRollo) || 1000)) * 100))}%` }} /></span>
              </button>
            );
          })}
        </div>
      )}
      {edit && (
        <Form
          titulo={edit.id ? `${edit.color} ${edit.acabado}` : "Nuevo filamento"} item={edit} onClose={() => setEdit(null)}
          campos={[["stockRestante", "Quedan (g)", "num"], ["costoPorGramo", "Costo por gramo", "num"], ["color", "Color"], ["acabado", "Acabado"], ["marca", "Marca"], ["material", "Material"], ["pesoRollo", "Peso del rollo (g)", "num"], ["costoRollo", "Costo del rollo", "num"]]}
          onGuardar={(d) => { d.id ? s.patch("insumos", d.id, d) : s.add("insumos", { ...d, id: uid() }); s.avisar("Stock guardado"); }}
          onBorrar={edit.id ? () => s.del("insumos", edit.id) : null}
        >
          {(f, setF) => <Btn onClick={() => setF({ ...f, stockRestante: Math.max(0, Number(f.stockRestante) || 0) + (Number(f.pesoRollo) || 1000) })}><Plus size={15} /> Sumar un rollo de {f.pesoRollo || 1000} g</Btn>}
        </Form>
      )}
    </div>
  );
}

export function Facturacion({ s, ventaInicial }) {
  const [f, setF] = useState({ ventaId: ventaInicial || "", cuit: "", tipo: "Factura C" });
  const ventas = [...s.ventas].sort(porFechaDesc).filter((v) => !s.facturas.some((x) => x.ventaId === v.id));
  const v = ventas.find((x) => x.id === f.ventaId);
  const texto = (x) => `${x.tipo} — Nintai Design House\nFecha: ${fmtDate(x.fecha)}\nCliente: ${x.cliente}${x.cuit ? `\nCUIT/DNI: ${x.cuit}` : ""}\n${itemsDe(x).map((i) => `${i.cantidad}x ${i.nombre} — ${money(i.precioUnitario)}`).join("\n")}\nTotal: ${money(x.total)}`;
  function emitir() {
    s.add("facturas", {
      id: uid(), fecha: isoDate(), cliente: v.cliente, cuit: f.cuit, tipo: f.tipo, ventaId: v.id,
      items: JSON.stringify([{ nombre: v.productoNombre, cantidad: v.cantidad, precioUnitario: v.precioUnitario }]),
      subtotal: v.total, impuestos: 0, total: v.total, estado: "Emitida",
    });
    setF({ ...f, ventaId: "", cuit: "" });
    s.avisar("Comprobante guardado");
  }
  return (
    <div className="page">
      <Head title="Comprobantes" sub="Registro interno. La factura electrónica válida se emite en ARCA." />
      <section className="card stack">
        <div className="form">
          <Field label="Venta" wide><select value={v ? f.ventaId : ""} onChange={(e) => setF({ ...f, ventaId: e.target.value })}><option value="">Elegí una venta</option>{ventas.map((x) => <option key={x.id} value={x.id}>{x.cliente} — {x.productoNombre} — {money(x.total)} ({fmtDate(x.fecha)})</option>)}</select></Field>
          <Field label="CUIT o DNI"><input inputMode="numeric" value={f.cuit} onChange={(e) => setF({ ...f, cuit: e.target.value })} placeholder="Opcional" /></Field>
          <Field label="Tipo"><Select value={f.tipo} options={["Factura C", "Recibo", "Factura A"]} onChange={(t) => setF({ ...f, tipo: t })} /></Field>
        </div>
        <Btn kind="accent" disabled={!v} onClick={emitir}>Guardar comprobante{v ? ` por ${money(v.total)}` : ""}</Btn>
      </section>
      {s.facturas.length === 0 ? <Empty>Todavía no hay comprobantes.</Empty> : (
        <div className="card list">{[...s.facturas].sort(porFechaDesc).map((x) => (
          <div className="row" key={x.id}><span className="row-main"><b>{x.cliente}</b><small>{x.tipo} · {fmtDate(x.fecha)}</small></span><b>{money(x.total)}</b>
            <button type="button" className="icon" aria-label="Copiar comprobante" onClick={async () => s.avisar((await copiar(texto(x))) ? "Copiado" : "No se pudo copiar")}><Copy size={17} /></button></div>
        ))}</div>
      )}
    </div>
  );
}

export default function Ajustes({ s }) {
  const [canal, setCanal] = useState(null);
  const [cf, setCf] = useState(false);
  const [wa, setWa] = useState(String(s.costos.whatsapp || ""));
  const [copiando, setCopiando] = useState(false);
  const waNum = wa.replace(/\D/g, "");
  async function copiarAhora() {
    setCopiando(true);
    try { await s.hacerCopia(true); s.avisar("Copia de seguridad lista en tu Drive"); } catch (e) { console.error(e); s.avisar("No se pudo hacer la copia.", "error"); }
    setCopiando(false);
  }
  return (
    <div className="page">
      <Head title="Ajustes" />
      <div className="two">
        <section className="card">
          <div className="section-title"><h2>Canales de venta</h2><Btn size="sm" onClick={() => setCanal({ canal: "", comisionPct: 0, impuestosPct: 0, multiplicador: 1 })}><Plus size={14} /> Canal</Btn></div>
          <p className="small muted">El recargo se aplica solo al cotizar.</p>
          <div className="list">{s.canales.map((c) => (
            <div className="row" key={c.id}><button type="button" className="row-main" onClick={() => setCanal(c)}><b>{c.canal}</b><small>Comisión {c.comisionPct}% · Impuestos {c.impuestosPct}%</small></button><b>x{c.multiplicador}</b></div>
          ))}</div>
        </section>
        <section className="card">
          <div className="section-title"><h2>Costo de impresión</h2><Btn size="sm" onClick={() => setCf(true)}>Editar</Btn></div>
          <p className="small muted">Cada hora de impresión te cuesta {money(costoHora(s.costos))}. Para que un cambio del filamento llegue a tus precios, hacelo desde Productos, en «Precios».</p>
          <div className="list">{CF.map(([k, l]) => <div className="row" key={k}><span className="row-main">{l}</span><b>{Number(s.costos[k]) ? Number(s.costos[k]).toLocaleString("es-AR") : "Sin cargar"}</b></div>)}</div>
        </section>
        <section className="card stack">
          <h2>Catálogo para clientes</h2>
          <Field label="WhatsApp que recibe las consultas" hint="Queda público. Si lo dejás vacío, las consultas van a tu Instagram."><input type="tel" inputMode="tel" placeholder="Ej: 2235551234" value={wa} onChange={(e) => setWa(e.target.value)} /></Field>
          <div><Btn disabled={waNum === String(s.costos.whatsapp || "")} onClick={() => { s.setCosto("whatsapp", Number(waNum) || ""); s.avisar("WhatsApp guardado"); }}>Guardar</Btn></div>
        </section>
        {!DEMO && (
          <section className="card stack">
            <h2>Copia de seguridad</h2>
            <p className="small muted">Una vez por semana, al abrir la app, se guarda una copia de la planilla en tu Google Drive. Quedan las últimas 8.</p>
            <p>{s.copia?.fecha ? <>Última copia: <b>{new Date(s.copia.fecha).toLocaleDateString("es-AR")}</b></> : "Todavía no hay copias."}</p>
            <div className="head-actions">
              <Btn disabled={copiando} onClick={copiarAhora}>{copiando ? "Copiando…" : "Hacer una ahora"}</Btn>
              {s.copia?.carpeta && <a className="btn btn-ghost" href={s.copia.carpeta} target="_blank" rel="noreferrer">Ver copias</a>}
            </div>
          </section>
        )}
      </div>
      <p className="small muted">{DEMO ? "Modo demo: nada de lo que cambies se guarda." : "Los datos se guardan en tu Google Sheet y queda una copia en este dispositivo para abrir más rápido."}</p>
      {canal && (
        <Form titulo={canal.id ? "Editar canal" : "Nuevo canal"} item={canal} onClose={() => setCanal(null)}
          campos={[["canal", "Nombre"], ["multiplicador", "Multiplicador de precio", "num"], ["comisionPct", "Comisión (%)", "num"], ["impuestosPct", "Impuestos (%)", "num"]]}
          onGuardar={(d) => (d.id ? s.patch("canales", d.id, d) : s.add("canales", { ...d, id: uid() }))}
          onBorrar={canal.id ? () => s.del("canales", canal.id) : null} />
      )}
      {cf && (
        <Form titulo="Costo de impresión" item={s.costos} onClose={() => setCf(false)} campos={CF.map(([k, l]) => [k, l, "num"])}
          onGuardar={(d) => CF.forEach(([k]) => { if (d[k] !== s.costos[k]) s.setCosto(k, d[k]); })} />
      )}
    </div>
  );
}
