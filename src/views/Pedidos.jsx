import React, { useState } from "react";
import { ArrowRight, Layers, MessageCircle, Pencil, Plus, Trash2, Paperclip, Receipt } from "lucide-react";
import { Btn, BtnBorrar, Empty, Field, Filtros, Head, Num, Pago, Seg, Select, Sheet, Subir } from "../ui.jsx";
import {
  abrirWhatsapp, coloresDe, diasHasta, ESTADOS_COMPLETOS, ESTADOS_VENTA, fmtDate, fmtDia, incluye, isoDate, itemsDe,
  METODOS_PAGO, money, nombreProducto, pagadoDe, parseJSON, porFechaDesc, saldoDe, siguienteEstado, textoPresupuesto, uid,
} from "../lib.js";
import { borradorDe, CamposCliente, ConfirmarPedido } from "./Cotizar.jsx";
import { devolverFilamento } from "./Empezar.jsx";

const ACCION = { "En preparación": "Empezar", Completado: "Marcar listo", Entregado: "Marcar entregado", Finalizado: "Finalizar" };

export function mensajeVenta(v) {
  const saldo = saldoDe(v);
  const hola = `¡Hola ${v.cliente}!`;
  if (ESTADOS_COMPLETOS.includes(v.estado)) {
    return saldo ? `${hola} ¿Cómo va? Te recuerdo que quedó un saldo de ${money(saldo)} por ${v.productoNombre}. ¡Gracias! 忍` : `${hola} Gracias por tu compra en Nintai 忍 ¿Qué te pareció ${v.productoNombre}?`;
  }
  if (v.estado === "Completado") return `${hola} Tu pedido (${v.productoNombre}) ya está listo 忍${saldo ? ` El saldo es de ${money(saldo)}.` : ""} ¿Cuándo coordinamos la entrega?`;
  return `${hola} Te cuento que tu pedido (${v.productoNombre}) está en marcha 忍${v.fechaEntrega ? ` Entrega estimada: ${fmtDate(v.fechaEntrega)}.` : ""}`;
}

export function EntregaTag({ v }) {
  if (ESTADOS_COMPLETOS.includes(v.estado) || !v.fechaEntrega) return null;
  const d = diasHasta(v.fechaEntrega);
  return <span className={`tag ${d < 0 ? "late" : d <= 2 ? "soon" : ""}`}>{d < 0 ? "Atrasado, era " : "Entrega "}{fmtDia(v.fechaEntrega)}</span>;
}

function Tarjeta({ v, s, nav, conEstado }) {
  const sig = siguienteEstado(v.estado);
  return (
    <article className="card order">
      <button type="button" className="order-top" onClick={() => nav.verVenta(v.id)}>
        <span><b>{v.cliente || "Sin nombre"}</b><small>{Number(v.cantidad) > 1 ? `${v.cantidad}× ` : ""}{v.productoNombre}</small>{coloresDe(v) && <small>{coloresDe(v)}</small>}</span>
        <strong>{money(v.total)}</strong>
      </button>
      <div className="tags">
        {conEstado && <span className={`tag ${ESTADOS_COMPLETOS.includes(v.estado) ? "good" : ""}`}>{v.estado}</span>}
        <EntregaTag v={v} />
        <span className="tag">Pedido {fmtDate(v.fecha)}</span>
      </div>
      <Pago total={Number(v.total) || 0} pagado={pagadoDe(v)} />
      <div className="order-actions">
        {sig && sig !== "Finalizado" ? (
          <Btn size="sm" kind="primary" onClick={() => nav.cambiarEstado(v, sig)}>{ACCION[sig]} <ArrowRight size={14} /></Btn>
        ) : (
          <Btn size="sm" onClick={() => nav.verVenta(v.id)}>{saldoDe(v) ? "Registrar pago" : "Ver pedido"}</Btn>
        )}
        <Btn size="sm" aria-label={`Escribir a ${v.cliente} por WhatsApp`} onClick={() => abrirWhatsapp(v.telefono, mensajeVenta(v))}><MessageCircle size={16} /></Btn>
      </div>
    </article>
  );
}

function FormVenta({ v, s, onClose }) {
  const [f, setF] = useState({ ...v, telefono: String(v.telefono || "") });
  const set = (c) => setF((x) => ({ ...x, ...c }));
  const prod = s.productos.find((p) => p.id === f.productoId);
  const lampara = /l[aá]mpara/i.test(prod?.categoria || "");
  const total = Math.round((Number(f.precioUnitario) || 0) * (Number(f.cantidad) || 1));
  function guardar() {
    const { pagos, estado, ...campos } = f; // los pagos y el estado se manejan desde el detalle
    s.patch("ventas", v.id, {
      ...campos, cantidad: Number(f.cantidad) || 1, precioUnitario: Number(f.precioUnitario) || 0, total,
      productoNombre: prod ? (f.productoId === v.productoId ? v.productoNombre : nombreProducto(prod)) : f.descripcionMedida || v.productoNombre,
    });
    s.avisar("Pedido actualizado");
    onClose();
  }
  return (
    <Sheet title="Editar pedido" onClose={onClose} footer={<Btn kind="accent" onClick={guardar}>Guardar cambios ({money(total)})</Btn>}>
      <div className="form">
        <CamposCliente s={s} value={f} onChange={set} />
        <Field label="Producto" wide>
          <select value={prod ? f.productoId : ""} onChange={(e) => {
            const p = s.productos.find((x) => x.id === e.target.value);
            set({ productoId: e.target.value, ...(p ? { precioUnitario: p.precioVenta } : { descripcionMedida: f.descripcionMedida || v.productoNombre }) });
          }}>
            <option value="">A medida / otro</option>
            {s.productos.map((p) => <option key={p.id} value={p.id}>{nombreProducto(p)} — {money(p.precioVenta)}</option>)}
          </select>
        </Field>
        {!prod && <Field label="Descripción" wide><input value={f.descripcionMedida || ""} placeholder={v.productoNombre} onChange={(e) => set({ descripcionMedida: e.target.value })} /></Field>}
        {lampara ? (
          <>
            <Field label="Color de tulipa"><input value={f.colorTulipa || ""} onChange={(e) => set({ colorTulipa: e.target.value })} /></Field>
            <Field label="Color de base"><input value={f.colorBase || ""} onChange={(e) => set({ colorBase: e.target.value })} /></Field>
          </>
        ) : <Field label="Color" wide><input value={f.color || ""} onChange={(e) => set({ color: e.target.value })} /></Field>}
        <Field label="Cantidad"><Num value={f.cantidad} min="1" step="1" onChange={(x) => set({ cantidad: x })} /></Field>
        <Field label="Precio por unidad" hint={prod && Number(f.precioUnitario) !== Number(prod.precioVenta) ? `En catálogo: ${money(prod.precioVenta)}` : ""}><Num value={f.precioUnitario} onChange={(x) => set({ precioUnitario: x })} /></Field>
        <Field label="Fecha de venta"><input type="date" value={f.fecha || ""} onChange={(e) => set({ fecha: e.target.value })} /></Field>
        <Field label="Entrega prometida"><input type="date" value={f.fechaEntrega || ""} onChange={(e) => set({ fechaEntrega: e.target.value })} /></Field>
        <Field label="Canal"><Select value={f.canal} options={s.canales.map((c) => c.canal)} onChange={(x) => set({ canal: x })} /></Field>
        <Field label="Forma de pago"><Select value={f.metodoPago} options={METODOS_PAGO} onChange={(x) => set({ metodoPago: x })} /></Field>
        <Field label="Notas" wide><textarea value={f.notas || ""} onChange={(e) => set({ notas: e.target.value })} /></Field>
      </div>
    </Sheet>
  );
}

export function DetalleVenta({ v, s, nav, onClose }) {
  const [editar, setEditar] = useState(false);
  const [monto, setMonto] = useState("");
  const [metodo, setMetodo] = useState(v.metodoPago || "Transferencia");
  const [fecha, setFecha] = useState(isoDate());
  const pagos = parseJSON(v.pagos);
  const usado = parseJSON(v.filamento);
  const saldo = saldoDe(v);
  const idx = ESTADOS_VENTA.indexOf(v.estado);
  const factura = s.facturas.find((f) => f.ventaId === v.id);

  if (editar) return <FormVenta v={v} s={s} onClose={() => setEditar(false)} />;

  const guardarPagos = (lista) => s.patch("ventas", v.id, { pagos: lista.length ? JSON.stringify(lista) : "" });
  function cobrar() {
    const m = Number(monto);
    if (!(m > 0)) return;
    guardarPagos([...pagos, { id: uid(), fecha, monto: m, metodoPago: metodo }]);
    setMonto("");
    if (s.faltan.includes("pagos")) s.avisar("Ojo: falta la columna «pagos» en tu planilla y este pago no va a quedar guardado. Mirá el aviso en Inicio.", "error");
    else s.avisar(`Pago de ${money(m)} registrado`);
  }

  return (
    <Sheet title={v.cliente || "Pedido"} onClose={onClose} footer={<>
      <Btn kind="wa" onClick={() => abrirWhatsapp(v.telefono, mensajeVenta(v))}><MessageCircle size={16} /> Escribirle</Btn>
      <Btn onClick={() => setEditar(true)}><Pencil size={15} /> Editar</Btn>
    </>}>
      <div>
        <div className="order-top"><span><b>{v.productoNombre}</b><small>{v.cantidad} × {money(v.precioUnitario)}{coloresDe(v) ? ` · ${coloresDe(v)}` : ""}</small><small>{fmtDate(v.fecha)} · {v.canal}</small></span><strong>{money(v.total)}</strong></div>
        {v.notas && <p className="small" style={{ marginTop: 8 }}>{v.notas}</p>}
      </div>

      <div className="stack">
        <div className="section-title"><h3>Estado</h3><EntregaTag v={v} /></div>
        <div className="steps">
          {ESTADOS_VENTA.map((e, i) => (
            <button type="button" key={e} className={i <= idx ? "done" : ""} aria-pressed={i === idx} onClick={() => nav.cambiarEstado(v, e)}>{e}</button>
          ))}
        </div>
        {usado.length > 0 ? (
          <div className="row">
            <span className="row-main"><b>Filamento usado</b><small>{usado.map((x) => `${x.nombre}: ${x.gramos} g`).join(" · ")}</small></span>
            <Btn size="sm" onClick={() => { devolverFilamento(s, v); s.avisar("Filamento devuelto al stock"); }}>Devolver</Btn>
          </div>
        ) : idx > 0 && v.estado !== "Finalizado" && s.insumos.length > 0 && (
          <div><Btn size="sm" onClick={() => nav.descontar(v)}><Layers size={15} /> Descontar filamento</Btn></div>
        )}
      </div>

      <div className="card">
        <div className="section-title"><h3>Cobros</h3><b className={saldo ? "bad" : "ok"}>{saldo ? `Falta ${money(saldo)}` : "Cobrado"}</b></div>
        <Pago total={Number(v.total) || 0} pagado={pagadoDe(v)} />
        {v.estado === "Finalizado" && <p className="small muted" style={{ marginTop: 8 }}>Finalizado cuenta como cobrado por completo.</p>}
        <div className="list">
          {pagos.map((p) => (
            <div className="row" key={p.id}>
              <span className="row-main"><b>{money(p.monto)}</b><small>{fmtDate(p.fecha)} · {p.metodoPago}</small></span>
              <button type="button" className="icon" aria-label={`Borrar pago de ${money(p.monto)}`} onClick={() => guardarPagos(pagos.filter((x) => x.id !== p.id))}><Trash2 size={16} /></button>
            </div>
          ))}
        </div>
        {saldo > 0 && (
          <div className="stack" style={{ marginTop: 12 }}>
            <div className="form">
              <Field label="Monto recibido"><Num value={monto} placeholder={String(saldo)} onChange={setMonto} /></Field>
              <Field label="Forma de pago"><Select value={metodo} options={METODOS_PAGO} onChange={setMetodo} /></Field>
              <Field label="Fecha"><input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></Field>
              <Field label="Atajo"><Btn onClick={() => setMonto(String(saldo))}>Todo el saldo</Btn></Field>
            </div>
            <Btn kind="primary" disabled={!(Number(monto) > 0)} onClick={cobrar}><Plus size={15} /> Registrar pago</Btn>
          </div>
        )}
      </div>

      <div className="head-actions">
        {v.comprobanteUrl && <a className="btn btn-ghost" href={v.comprobanteUrl} target="_blank" rel="noreferrer"><Paperclip size={15} /> Ver comprobante</a>}
        <Subir accept="image/*,application/pdf" onFile={async (file) => {
          try {
            const url = await s.subirArchivo(file);
            s.patch("ventas", v.id, { comprobanteNombre: file.name, comprobanteUrl: url });
            s.avisar("Comprobante guardado");
          } catch { s.avisar("No se pudo subir el archivo.", "error"); }
        }}>{v.comprobanteUrl ? "Cambiar" : "Comprobante"}</Subir>
        {!factura && <Btn onClick={() => { onClose(); nav.ir("facturacion", v.id); }}><Receipt size={15} /> Facturar</Btn>}
        <BtnBorrar onConfirm={() => { s.del("ventas", v.id); s.avisar("Pedido eliminado"); onClose(); }}><Trash2 size={15} /> Eliminar</BtnBorrar>
      </div>
    </Sheet>
  );
}

function Presupuestos({ s, nav, q }) {
  const [aceptar, setAceptar] = useState(null);
  const lista = s.presupuestos.filter((p) => incluye(q, p.cliente)).sort(porFechaDesc);
  if (!lista.length) return <Empty action={<Btn kind="accent" onClick={() => nav.cotizar()}><Plus size={16} /> Armar presupuesto</Btn>}>{q ? "Ningún presupuesto coincide." : "Todavía no armaste presupuestos."}</Empty>;
  return (
    <div className="cards">
      {lista.map((p) => {
        const items = itemsDe(p);
        const vence = diasHasta(p.validoHasta);
        const abierto = p.estado === "Enviado";
        return (
          <article key={p.id} className="card order">
            <button type="button" className="order-top" onClick={() => nav.cotizar(borradorDe(p))}>
              <span><b>{p.cliente}</b><small>{items.map((it) => `${it.cantidad}× ${it.nombre}`).join(", ")}</small></span><strong>{money(p.total)}</strong>
            </button>
            <div className="tags">
              {!abierto && <span className={`tag ${p.estado === "Aceptado" ? "good" : ""}`}>{p.estado}</span>}
              <span className="tag">Enviado {fmtDia(p.fecha)}</span>
              {abierto && vence !== null && <span className={`tag ${vence < 0 ? "late" : vence <= 2 ? "soon" : ""}`}>{vence < 0 ? "Venció" : "Vence"} {fmtDia(p.validoHasta)}</span>}
            </div>
            {abierto ? (
              <div className="order-actions">
                <Btn size="sm" kind="primary" onClick={() => setAceptar({ ...p, items, canal: items[0]?.canal || s.canales[0]?.canal || "", sena: items[0]?.sena })}>Aceptó, crear pedido</Btn>
                <Btn size="sm" aria-label={`Reenviar a ${p.cliente} por WhatsApp`} onClick={() => abrirWhatsapp(p.telefono, textoPresupuesto({ ...p, items }))}><MessageCircle size={16} /></Btn>
                <Btn size="sm" onClick={() => s.patch("presupuestos", p.id, { estado: "Rechazado" })}>No va</Btn>
              </div>
            ) : (
              <div className="order-actions">
                <Btn size="sm" onClick={() => nav.cotizar({ ...borradorDe(p), id: null })}>Cotizar de nuevo</Btn>
                <BtnBorrar size="sm" onConfirm={() => s.del("presupuestos", p.id)}><Trash2 size={15} aria-label="Eliminar" /></BtnBorrar>
              </div>
            )}
          </article>
        );
      })}
      {aceptar && (
        <ConfirmarPedido s={s} datos={aceptar} onClose={() => setAceptar(null)} onListo={() => {
          s.patch("presupuestos", aceptar.id, { estado: "Aceptado" });
          setAceptar(null);
          nav.verPedidos("activos");
        }} />
      )}
    </div>
  );
}

export default function Pedidos({ s, nav, vista, setVista }) {
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState([]);
  const [canal, setCanal] = useState([]);
  const [pago, setPago] = useState([]);
  const pasa = (v) =>
    incluye(q, v.cliente, v.productoNombre, v.notas) && (!canal.length || canal.includes(v.canal)) &&
    (!pago.length || pago.includes(v.metodoPago)) && (vista !== "todos" || !estado.length || estado.includes(v.estado));
  const activos = s.ventas.filter((v) => !ESTADOS_COMPLETOS.includes(v.estado));
  const porCobrar = s.ventas.filter((v) => saldoDe(v) > 0);
  const abiertos = s.presupuestos.filter((p) => p.estado === "Enviado").length;
  const entrega = (a, b) => String(a.fechaEntrega || "9").localeCompare(String(b.fechaEntrega || "9")) || porFechaDesc(b, a);
  const lista = (vista === "cobrar" ? porCobrar : s.ventas).filter(pasa).sort(porFechaDesc);
  const grupos = [
    ...(vista === "todos" ? [{ label: "Estado", options: ESTADOS_VENTA, value: estado, onChange: setEstado }] : []),
    { label: "Canal", options: s.canales.map((c) => c.canal), value: canal, onChange: setCanal },
    { label: "Pago", options: METODOS_PAGO, value: pago, onChange: setPago },
  ];

  return (
    <div className="page">
      <Head title="Pedidos"><Btn kind="accent" onClick={() => nav.cotizar()}><Plus size={16} /> Nuevo</Btn></Head>
      <Seg value={vista} onChange={setVista} options={[
        ["activos", `En curso ${activos.length}`], ["cobrar", `Por cobrar ${porCobrar.length}`],
        ["presupuestos", `Presupuestos ${abiertos}`], ["todos", "Todos"],
      ]} />
      <Filtros q={q} onQ={setQ} placeholder={vista === "presupuestos" ? "Buscar cliente" : "Buscar cliente o producto"} grupos={vista === "presupuestos" ? [] : grupos} />

      {vista === "presupuestos" && <Presupuestos s={s} nav={nav} q={q} />}
      {vista === "activos" && (activos.length === 0
        ? <Empty action={<Btn kind="accent" onClick={() => nav.cotizar()}><Plus size={16} /> Nueva cotización</Btn>}>No hay pedidos en curso.</Empty>
        : (
          <div className="board">
            {ESTADOS_VENTA.slice(0, 3).map((e) => {
              const col = activos.filter((v) => v.estado === e).filter(pasa).sort(entrega);
              return (
                <section key={e} className="column">
                  <h3>{e}<span className="muted">{col.length}</span></h3>
                  {col.length ? col.map((v) => <Tarjeta key={v.id} v={v} s={s} nav={nav} />) : <p className="small muted">Nada por acá.</p>}
                </section>
              );
            })}
          </div>
        ))}
      {(vista === "cobrar" || vista === "todos") && (lista.length
        ? <div className="cards">{lista.map((v) => <Tarjeta key={v.id} v={v} s={s} nav={nav} conEstado />)}</div>
        : <Empty>{vista === "cobrar" && !q ? "No te deben nada." : "Ningún pedido coincide."}</Empty>)}
    </div>
  );
}
