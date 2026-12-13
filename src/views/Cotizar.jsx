import React, { useEffect, useMemo, useRef, useState } from "react";
import { Plus, X, MessageCircle, Copy, ShoppingBag, ChevronRight, Calculator, Image as Imagen } from "lucide-react";
import { Btn, Field, Filtros, Foto, Head, Num, Select, Sheet, Stepper, Empty } from "../ui.jsx";
import {
  addDays, abrirWhatsapp, calcularCosto, clientesDe, copiar, fmtDate, incluye, isoDate, itemsDe, MATERIALES, METODOS_PAGO, money,
  nombreProducto, precioCanal, precioKilo, redondear, repartirTotal, revisarMaterial, sugerirEntrega, textoPresupuesto,
  totales, uid,
} from "../lib.js";
import ImagenPresupuesto from "./ImagenPresupuesto.jsx";

export const borradorNuevo = (extra = {}) => ({
  id: null, cliente: "", telefono: "", canal: "", items: [], descuento: 0, sena: 50, dias: 7, ...extra,
});

export function borradorDe(p) {
  const items = itemsDe(p);
  const { subtotal } = totales(items);
  return borradorNuevo({
    id: p.id, cliente: p.cliente, telefono: String(p.telefono || ""), items, canal: items[0]?.canal || "",
    sena: items[0]?.sena ?? 50, descuento: items[0]?.descuento ?? (subtotal ? Math.round((1 - p.total / subtotal) * 100) : 0),
  });
}

// Campos de cliente con autocompletado: elegir uno conocido trae su teléfono.
export function CamposCliente({ s, value, onChange }) {
  const clientes = useMemo(() => clientesDe(s.ventas, s.presupuestos), [s.ventas, s.presupuestos]);
  return (
    <>
      <Field label="Cliente">
        <input
          list="lista-clientes" autoComplete="off" placeholder="Nombre" value={value.cliente}
          onChange={(e) => {
            const c = clientes.find((x) => x.nombre === e.target.value);
            onChange({ cliente: e.target.value, ...(c?.telefono ? { telefono: c.telefono } : {}) });
          }}
        />
        <datalist id="lista-clientes">{clientes.map((c) => <option key={c.id} value={c.nombre} />)}</datalist>
      </Field>
      <Field label="WhatsApp">
        <input type="tel" inputMode="tel" placeholder="Ej: 2235551234" value={value.telefono || ""} onChange={(e) => onChange({ telefono: e.target.value })} />
      </Field>
    </>
  );
}

function AMedida({ s, onAdd, onClose }) {
  // Primero el precio general de cada material; después, cada rollo con su propio costo.
  const filamentos = [
    ...MATERIALES.map((m) => ({ clave: m, material: m, gramo: precioKilo(s.costos, m) / 1000, nombre: m })),
    ...s.insumos.map((i) => ({ clave: i.id, material: i.material || "PLA", gramo: Number(i.costoPorGramo), nombre: [i.marca, i.material, i.color].filter(Boolean).join(" ") })),
  ].filter((x) => x.gramo > 0);
  const [f, setF] = useState({
    nombre: "", cantidad: 1, gramos: "", horas: "", filamento: filamentos[0]?.clave,
    manoObra: "", insumos: "", packaging: 1203, margen: 0.5, precio: "",
  });
  const set = (c) => setF((x) => ({ ...x, ...c }));
  const fil = filamentos.find((x) => x.clave === f.filamento);
  const calc = calcularCosto({ ...f, costoGramo: fil?.gramo }, s.costos);
  const conCosto = Number(f.gramos) > 0 || Number(f.horas) > 0;
  const precio = f.precio !== "" ? Number(f.precio) : conCosto ? calc.precio : 0;
  return (
    <Sheet
      title="Producto a medida" onClose={onClose}
      footer={
        <Btn kind="accent" disabled={!f.nombre.trim() || !precio} onClick={() => onAdd({
          nombre: f.nombre.trim(), cantidad: f.cantidad, precio, costo: conCosto ? calc.costoFinal : null,
          gramos: Number(f.gramos) || 0, horas: Number(f.horas) || 0, material: fil?.material || "PLA",
        })}>
          <Plus size={16} /> Agregar por {money(precio * f.cantidad)}
        </Btn>
      }
    >
      <div className="form">
        <Field label="¿Qué es?" wide><input value={f.nombre} onChange={(e) => set({ nombre: e.target.value })} placeholder="Ej: Urna cerámica 20 cm" /></Field>
        <Field label="Peso (gramos)"><Num value={f.gramos} onChange={(v) => set({ gramos: v })} placeholder="120" /></Field>
        <Field label="Horas de impresión"><Num value={f.horas} onChange={(v) => set({ horas: v })} placeholder="6" /></Field>
        <Field label="Filamento" wide>
          <select value={f.filamento} onChange={(e) => set({ filamento: e.target.value })}>
            {filamentos.map((x) => <option key={x.clave} value={x.clave}>{x.nombre}: {money(x.gramo * 1000)} el kilo</option>)}
          </select>
        </Field>
      </div>
      <details>
        <summary>Mano de obra, insumos y packaging</summary>
        <div className="form">
          <Field label="Mano de obra"><Num value={f.manoObra} onChange={(v) => set({ manoObra: v })} placeholder="0" /></Field>
          <Field label="Insumos (cable, rosca…)"><Num value={f.insumos} onChange={(v) => set({ insumos: v })} placeholder="0" /></Field>
          <Field label="Packaging"><Num value={f.packaging} onChange={(v) => set({ packaging: v })} /></Field>
        </div>
      </details>
      <div className="form">
        <Field label="Ganancia sobre el costo (%)"><Num value={Math.round(f.margen * 100)} onChange={(v) => set({ margen: Number(v) / 100, precio: "" })} /></Field>
        <Field label="Precio por unidad"><Num value={f.precio} onChange={(v) => set({ precio: v })} placeholder={conCosto ? String(calc.precio) : "Ej: 23000"} /></Field>
      </div>
      <div className="total"><span>Cantidad</span><Stepper value={f.cantidad} onChange={(v) => set({ cantidad: v })} /></div>
      {conCosto && (
        <div className="result">
          <span>Te cuesta<b>{money(calc.costoFinal)}</b></span>
          <span>Precio sugerido<b>{money(calc.precio)}</b></span>
          <span>Ganás<b className={precio >= calc.costoFinal ? "ok" : "bad"}>{money(precio - calc.costoFinal)}</b></span>
        </div>
      )}
    </Sheet>
  );
}

// Convierte los ítems de una cotización en pedidos. La seña se imputa a los pedidos en orden.
const hs = (n) => `${Math.round(n)} h`;

function AvisoEntrega({ e, porDia, elegida }) {
  if (!e.propias && !e.enCola) return <p className="small muted wide">Cargá las horas de impresión del producto para que la app calcule la fecha.</p>;
  return (
    <p className="small muted wide">
      Podés llegar el <b>{fmtDate(e.fecha)}</b>: {e.enCola > 0 && `${hs(e.enCola)} de impresión en cola + `}
      {e.propias ? `${hs(e.propias)} de este pedido` : "este pedido, que no tiene horas cargadas"}, a {porDia} h por día y un día para terminarlo.
      {e.sinHoras > 0 && ` No cuenta ${e.sinHoras} en curso sin horas cargadas.`}
      {elegida && elegida < e.fecha && <b className="bad"> La fecha elegida es muy justa.</b>}
    </p>
  );
}

export function ConfirmarPedido({ s, datos, onClose, onListo }) {
  const [entrega] = useState(() => sugerirEntrega(datos.items, s));
  const [f, setF] = useState({
    cliente: datos.cliente, telefono: String(datos.telefono || ""), fechaEntrega: entrega.propias || entrega.enCola ? entrega.fecha : addDays(isoDate(), 7), metodoPago: "Transferencia",
    recibido: "", notas: "",
  });
  const set = (c) => setF((x) => ({ ...x, ...c }));
  const sugerida = redondear((datos.total * (Number(datos.sena) || 0)) / 100);

  function confirmar() {
    const montos = repartirTotal(datos.items, datos.total);
    let seniaRestante = Number(f.recibido) || 0;
    const hoy = isoDate();
    datos.items.forEach((it, i) => {
      const prod = s.productos.find((p) => p.id === it.productoId);
      const lampara = /l[aá]mpara/i.test(prod?.categoria || "");
      const pago = i === datos.items.length - 1 ? seniaRestante : Math.min(seniaRestante, montos[i]);
      seniaRestante -= pago;
      s.add("ventas", {
        id: uid(), fecha: hoy, cliente: f.cliente.trim(), telefono: f.telefono, productoId: prod ? prod.id : "",
        productoNombre: it.nombre, descripcionMedida: prod ? "" : it.nombre,
        ...(prod ? {} : { gramos: it.gramos || "", horas: it.horas || "", material: it.material || "" }),
        color: lampara ? "" : it.color || "", colorTulipa: lampara ? it.color || "" : "", colorBase: "",
        cantidad: it.cantidad, precioUnitario: montos[i] / it.cantidad, total: montos[i],
        canal: datos.canal, metodoPago: f.metodoPago, estado: "Ingresado", notas: f.notas,
        comprobanteNombre: "", comprobanteUrl: "", fechaEntrega: f.fechaEntrega,
        pagos: pago ? JSON.stringify([{ id: uid(), fecha: hoy, monto: pago, metodoPago: f.metodoPago }]) : "",
      });
    });
    s.avisar(datos.items.length > 1 ? `${datos.items.length} pedidos creados` : "Pedido creado");
    onListo(f);
  }

  return (
    <Sheet title="Confirmar pedido" onClose={onClose} footer={<Btn kind="accent" disabled={!f.cliente.trim()} onClick={confirmar}>Crear pedido por {money(datos.total)}</Btn>}>
      <div className="form">
        <CamposCliente s={s} value={f} onChange={set} />
        <Field label="Entrega prometida"><input type="date" value={f.fechaEntrega} onChange={(e) => set({ fechaEntrega: e.target.value })} /></Field>
        <Field label="Forma de pago"><Select value={f.metodoPago} options={METODOS_PAGO} onChange={(v) => set({ metodoPago: v })} /></Field>
        <AvisoEntrega e={entrega} porDia={Number(s.costos.horasDia) || 12} elegida={f.fechaEntrega} />
        <Field label="¿Cuánto te pagó ya?" wide><Num value={f.recibido} placeholder="0" max={datos.total} onChange={(v) => set({ recibido: v === "" ? "" : String(Math.min(Number(v), datos.total)) })} /></Field>
        <div className="chips wide">
          {sugerida > 0 && sugerida < datos.total && <button type="button" className="chip" onClick={() => set({ recibido: String(sugerida) })}>Seña {money(sugerida)}</button>}
          <button type="button" className="chip" onClick={() => set({ recibido: String(datos.total) })}>Todo {money(datos.total)}</button>
          <button type="button" className="chip" onClick={() => set({ recibido: "" })}>Nada todavía</button>
        </div>
        <Field label="Notas" wide><textarea value={f.notas} onChange={(e) => set({ notas: e.target.value })} placeholder="Detalles del pedido…" /></Field>
      </div>
    </Sheet>
  );
}

function Material({ m }) {
  if (!m.lista.length && !m.sinColor) return null;
  return (
    <div className="material" role="status">
      <b>¿Llegás con el filamento?</b>
      {m.lista.map((g) => (
        <p key={g.material + g.color} className={g.alcanza ? "ok" : "bad"}>
          {g.alcanza ? "✓" : "✕"} {g.color} ({g.material}): necesitás {g.gramos} g
          {g.colores.length ? ` y tenés ${g.colores.map((c) => `${c.libre} g${g.colores.length > 1 ? ` de ${c.color}` : ""}`).join(" y ")} libres${g.alcanza && g.repartido ? ", entre varios rollos" : ""}` : ", no lo tenés en stock"}
        </p>
      ))}
      {m.sinColor > 0 && <p className="muted">Elegí el color para revisar {m.sinColor} g.</p>}
    </div>
  );
}

export default function Cotizar({ s, nav, borrador: b, setBorrador }) {
  const [q, setQ] = useState("");
  const [cats, setCats] = useState([]);
  const [aMedida, setAMedida] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [imagen, setImagen] = useState(null); // presupuesto guardado que se muestra como imagen
  const set = (c) => setBorrador((x) => ({ ...x, ...c }));

  // El botón flotante desaparece cuando el resumen ya está a la vista.
  const resumen = useRef(null);
  const [enResumen, setEnResumen] = useState(false);
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => setEnResumen(e.isIntersecting), { rootMargin: "0px 0px -25% 0px" });
    o.observe(resumen.current);
    return () => o.disconnect();
  }, []);

  const canal = b.canal || s.canales[0]?.canal || "";
  const multDe = (c) => s.canales.find((x) => x.canal === c)?.multiplicador || 1;
  const { subtotal, total, ahorro } = totales(b.items, b.descuento);
  const costo = b.items.reduce((a, it) => a + (it.costo == null ? 0 : it.costo * it.cantidad), 0);
  const sinCosto = b.items.some((it) => it.costo == null);
  const categorias = useMemo(() => [...new Set(s.productos.map((p) => p.categoria).filter(Boolean))], [s.productos]);
  const visibles = s.productos.filter((p) => (!cats.length || cats.includes(p.categoria)) && incluye(q, nombreProducto(p)));
  const material = useMemo(() => revisarMaterial(b.items, s), [b.items, s.productos, s.insumos, s.ventas]); // eslint-disable-line react-hooks/exhaustive-deps
  const colores = useMemo(() => [...new Set(s.insumos.filter((i) => Number(i.stockRestante) > 0).map((i) => i.color).filter(Boolean))], [s.insumos]);
  const unidades = b.items.reduce((a, it) => a + it.cantidad, 0);

  const setItem = (key, c) => setBorrador((x) => ({ ...x, items: x.items.map((it) => (it.key === key ? { ...it, ...c } : it)) }));
  function agregar(p) {
    const ya = b.items.find((it) => it.productoId === p.id && !it.color);
    if (ya) return setItem(ya.key, { cantidad: ya.cantidad + 1 });
    const base = Number(p.precioVenta) || 0;
    set({ items: [...b.items, { key: uid(), productoId: p.id, nombre: nombreProducto(p), cantidad: 1, base, precioUnitario: precioCanal(base, multDe(canal)), costo: Number(p.costoFinal) || null, color: "", detalle: p.detalle || "" }] });
  }
  function cambiarCanal(c) {
    set({ canal: c, items: b.items.map((it) => (it.manual ? it : { ...it, precioUnitario: precioCanal(it.base ?? it.precioUnitario, multDe(c)) })) });
  }

  function guardar() {
    const items = b.items.map((it) => ({ ...it, canal, sena: Number(b.sena) || 0, descuento: Number(b.descuento) || 0 }));
    const p = {
      cliente: b.cliente.trim(), telefono: b.telefono, items: JSON.stringify(items), total,
      fecha: isoDate(), validoHasta: addDays(isoDate(), Number(b.dias) || 7), estado: "Enviado",
    };
    if (b.id) s.patch("presupuestos", b.id, p);
    else {
      const id = uid();
      s.add("presupuestos", { id, notas: "", ...p });
      set({ id });
    }
    return { ...p, items };
  }
  const falta = !b.items.length ? "Agregá al menos un producto." : !b.cliente.trim() ? "Poné el nombre del cliente para guardar o enviar." : "";

  return (
    <div className="page">
      <Head title={b.id ? "Editar presupuesto" : "Cotizar"} sub="Tocá los productos, revisá el total y mandalo por WhatsApp.">
        {(b.items.length > 0 || b.id) && <Btn size="sm" onClick={() => setBorrador(borradorNuevo())}>Empezar de cero</Btn>}
      </Head>

      <div className="quote">
        <section className="stack" aria-label="Productos">
          <Filtros q={q} onQ={setQ} placeholder="Buscar producto" grupos={[{ label: "Categoría", options: categorias, value: cats, onChange: setCats }]} />
          <div className="picker">
            <button type="button" className="pick" onClick={() => setAMedida(true)}>
              <span className="thumb"><Calculator size={26} strokeWidth={1.5} /></span>
              <span className="info"><b>A medida</b><small>Calculá costo y precio</small></span>
            </button>
            {visibles.map((p) => {
              const n = b.items.filter((it) => it.productoId === p.id).reduce((a, it) => a + it.cantidad, 0);
              return (
                <button type="button" key={p.id} className={`pick ${n ? "on" : ""}`} onClick={() => agregar(p)}>
                  <Foto p={p} />
                  {n > 0 && <i className="badge">{n}</i>}
                  <span className="info">
                    <b>{p.nombre}</b><small>{p.detalle || [p.categoria, p.variante].filter(Boolean).join(" · ")}</small>
                    <em>{money(precioCanal(p.precioVenta, multDe(canal)))}</em>
                  </span>
                </button>
              );
            })}
          </div>
          {visibles.length === 0 && <p className="muted small">Ningún producto coincide con la búsqueda.</p>}
        </section>

        <section className="card quote-cart stack" ref={resumen} aria-label="Resumen">
          <h2>Resumen</h2>
          {b.items.length === 0 ? <Empty>Todavía no agregaste productos.</Empty> : (
            <div>
              {b.items.map((it) => (
                <div key={it.key || it.nombre} className="line-item">
                  <div className="line-head">
                    <b>{it.nombre}</b>
                    <button type="button" className="icon" aria-label={`Quitar ${it.nombre}`} onClick={() => set({ items: b.items.filter((x) => x !== it) })}><X size={17} /></button>
                  </div>
                  {it.detalle && <small className="muted">{it.detalle}</small>}
                  <div className="line-controls">
                    <Stepper value={it.cantidad} onChange={(v) => setItem(it.key, { cantidad: v })} />
                    <Num aria-label="Precio por unidad" value={it.precioUnitario} onChange={(v) => setItem(it.key, { precioUnitario: v === "" ? "" : Number(v), manual: true })} />
                    <strong>{money(it.cantidad * it.precioUnitario)}</strong>
                  </div>
                  <input aria-label="Color" list="lista-colores" autoComplete="off" placeholder="Color (opcional)" value={it.color || ""} onChange={(e) => setItem(it.key, { color: e.target.value })} />
                </div>
              ))}
              <datalist id="lista-colores">{colores.map((c) => <option key={c} value={c} />)}</datalist>
            </div>
          )}
          <Material m={material} />
          <div className="form">
            <CamposCliente s={s} value={b} onChange={set} />
            <Field label="Canal de venta" wide hint={multDe(canal) !== 1 ? `Los precios incluyen el recargo x${multDe(canal)} de este canal.` : ""}>
              <Select value={canal} options={s.canales.map((c) => c.canal)} onChange={cambiarCanal} />
            </Field>
          </div>
          <details>
            <summary>Descuento, seña y validez</summary>
            <div className="form">
              <Field label="Descuento (%)"><Num value={b.descuento} max="100" onChange={(v) => set({ descuento: Math.min(100, Number(v)) })} /></Field>
              <Field label="Seña (%)"><Num value={b.sena} max="100" onChange={(v) => set({ sena: Math.min(100, Number(v)) })} /></Field>
              <Field label="Válido por (días)"><Num value={b.dias} onChange={(v) => set({ dias: v })} /></Field>
            </div>
          </details>
          <div>
            {ahorro > 0 && <div className="total small muted"><span>Subtotal {money(subtotal)}</span><span>Descuento −{money(ahorro)}</span></div>}
            <div className="total"><span>Total</span><strong>{money(total)}</strong></div>
            {b.items.length > 0 && costo > 0 && (
              <p className={`small ${total - costo >= 0 ? "ok" : "bad"}`}>
                Ganancia estimada: {money(total - costo)}{sinCosto ? " (hay ítems sin costo cargado)" : ""} <span className="muted">· solo lo ves vos</span>
              </p>
            )}
          </div>
          {falta && <p className="small muted">{falta}</p>}
          <Btn kind="wa" disabled={!!falta} onClick={() => { abrirWhatsapp(b.telefono, textoPresupuesto(guardar())); s.avisar("Presupuesto guardado"); }}><MessageCircle size={17} /> Guardar y enviar por WhatsApp</Btn>
          <div className="order-actions">
            <Btn disabled={!!falta} onClick={async () => s.avisar((await copiar(textoPresupuesto(guardar()))) ? "Guardado y copiado" : "Guardado. No se pudo copiar el texto")}><Copy size={15} /> Copiar</Btn>
            <Btn disabled={!!falta} onClick={() => setImagen(guardar())}><Imagen size={15} /> Imagen</Btn>
            <Btn disabled={!b.items.length} onClick={() => setConfirmar(true)}><ShoppingBag size={15} /> Ya es venta</Btn>
          </div>
        </section>
      </div>

      {b.items.length > 0 && !enResumen && (
        <Btn kind="primary" className="floating" onClick={() => resumen.current.scrollIntoView({ behavior: "smooth" })}>
          <span>{unidades} {unidades === 1 ? "producto" : "productos"} · {money(total)}</span><span>Ver resumen <ChevronRight size={16} style={{ verticalAlign: "middle" }} /></span>
        </Btn>
      )}

      {aMedida && (
        <AMedida s={s} onClose={() => setAMedida(false)} onAdd={(m) => {
          set({ items: [...b.items, { key: uid(), productoId: "", nombre: m.nombre, cantidad: m.cantidad, base: m.precio, precioUnitario: precioCanal(m.precio, multDe(canal)), costo: m.costo, color: "", gramos: m.gramos, horas: m.horas, material: m.material }] });
          setAMedida(false);
        }} />
      )}
      {imagen && <ImagenPresupuesto s={s} p={imagen} onClose={() => setImagen(null)} />}
      {confirmar && (
        <ConfirmarPedido
          s={s} datos={{ ...b, canal, total }} onClose={() => setConfirmar(false)}
          onListo={() => {
            if (b.id) s.patch("presupuestos", b.id, { estado: "Aceptado" });
            setBorrador(borradorNuevo());
            nav.verPedidos("activos");
          }}
        />
      )}
    </div>
  );
}
