import React, { useState } from "react";
import { Copy, MessageCircle, Plus, RefreshCw } from "lucide-react";
import { Btn, Empty, Head, Kpi, Sheet, Filtros } from "../ui.jsx";
import {
  abrirWhatsapp, addPeriodo, clientesDe, copiar, diasHasta, ESTADOS_COMPLETOS, fmtDate, fmtDia, incluye, isoDate,
  itemsDe, money, saldoDe, textoPresupuesto, uid, UMBRAL_STOCK_BAJO,
} from "../lib.js";
import { EntregaTag, mensajeVenta } from "./Pedidos.jsx";
import { borradorDe, borradorNuevo } from "./Cotizar.jsx";

function AvisoColumnas({ s }) {
  if (!s.faltan.length) return null;
  return (
    <div className="notice" role="status">
      <b>A tu planilla le faltan columnas</b>
      <span>
        En la hoja <b>Ventas</b>, al final de la fila 1, agregá: <b>{s.faltan.join(", ")}</b>. Hasta entonces
        {s.faltan.includes("pagos") ? " los pagos parciales," : ""} la fecha de entrega y el teléfono de cada pedido no quedan guardados.
      </span>
      <div className="head-actions">
        <Btn size="sm" kind="primary" onClick={async () => s.avisar((await copiar(s.faltan.join("\t"))) ? "Copiado. Pegalo en la primera celda vacía de la fila 1" : "No se pudo copiar, escribilas a mano")}><Copy size={14} /> Copiar columnas</Btn>
        <Btn size="sm" onClick={s.recargar}><RefreshCw size={14} /> Ya las agregué</Btn>
      </div>
    </div>
  );
}

function Bloque({ titulo, accion, onAccion, children }) {
  return (
    <section className="card">
      <div className="section-title"><h2>{titulo}</h2>{accion && <Btn size="sm" onClick={onAccion}>{accion}</Btn>}</div>
      <div className="list">{children}</div>
    </section>
  );
}

export function pagarRecurrente(s, r) {
  s.add("gastos", { id: uid(), fecha: isoDate(), categoria: "Otro", descripcion: r.concepto, monto: Number(r.monto) || 0, tipo: "Fijo" });
  s.patch("recurrentes", r.id, { proximoPago: addPeriodo(r.proximoPago || isoDate(), r.frecuencia) });
  s.avisar(`${r.concepto}: pago anotado en gastos`);
}

export default function Inicio({ s, nav }) {
  const mes = isoDate().slice(0, 7);
  const delMes = s.ventas.filter((v) => String(v.fecha).startsWith(mes));
  const entregas = s.ventas.filter((v) => !ESTADOS_COMPLETOS.includes(v.estado))
    .sort((a, b) => String(a.fechaEntrega || "9").localeCompare(String(b.fechaEntrega || "9")));
  const cobros = s.ventas.filter((v) => saldoDe(v) > 0).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
  const abiertos = s.presupuestos.filter((p) => p.estado === "Enviado").sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
  const stock = s.insumos.filter((i) => Number(i.stockRestante) < UMBRAL_STOCK_BAJO);
  const pagos = s.recurrentes.filter((r) => r.proximoPago && diasHasta(r.proximoPago) <= 7);
  const total = (l, f) => l.reduce((a, x) => a + f(x), 0);
  const fecha = new Date().toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="page">
      <Head title="Hoy en el taller" sub={fecha[0].toUpperCase() + fecha.slice(1)}>
        <Btn kind="accent" onClick={() => nav.cotizar()}><Plus size={16} /> Cotizar</Btn>
      </Head>
      <AvisoColumnas s={s} />
      <div className="kpis">
        <Kpi label="Te deben" value={money(total(cobros, saldoDe))} sub={`${cobros.length} ${cobros.length === 1 ? "pedido" : "pedidos"}`} tone={cobros.length ? "bad" : ""} onClick={() => nav.verPedidos("cobrar")} />
        <Kpi label="Para entregar" value={entregas.length} sub={entregas.length === 1 ? "pedido en curso" : "pedidos en curso"} onClick={() => nav.verPedidos("activos")} />
        <Kpi label="Presupuestos abiertos" value={abiertos.length} sub={money(total(abiertos, (p) => Number(p.total) || 0))} onClick={() => nav.verPedidos("presupuestos")} />
        <Kpi label="Vendido este mes" value={money(total(delMes, (v) => Number(v.total) || 0))} sub={`${delMes.length} ${delMes.length === 1 ? "venta" : "ventas"}`} onClick={() => nav.ir("reportes")} />
      </div>
      <div className="two">
        <Bloque titulo="Entregas" accion="Ver pedidos" onAccion={() => nav.verPedidos("activos")}>
          {entregas.length === 0 && <Empty>No hay pedidos en curso.</Empty>}
          {entregas.slice(0, 6).map((v) => (
            <div className="row" key={v.id}>
              <button type="button" className="row-main" onClick={() => nav.verVenta(v.id)}><b>{v.cliente}</b><small>{v.productoNombre}</small></button>
              <span className="row-end">{v.fechaEntrega ? <EntregaTag v={v} /> : <span className="tag">{v.estado}</span>}</span>
            </div>
          ))}
        </Bloque>
        <Bloque titulo="Cobros pendientes" accion="Ver todos" onAccion={() => nav.verPedidos("cobrar")}>
          {cobros.length === 0 && <Empty>No te deben nada.</Empty>}
          {cobros.slice(0, 6).map((v) => (
            <div className="row" key={v.id}>
              <button type="button" className="row-main" onClick={() => nav.verVenta(v.id)}><b>{v.cliente}</b><small>{v.productoNombre} · {fmtDate(v.fecha)}</small></button>
              <span className="row-end"><b className="bad">{money(saldoDe(v))}</b>
                <button type="button" className="icon" aria-label={`Escribir a ${v.cliente}`} onClick={() => abrirWhatsapp(v.telefono, mensajeVenta(v))}><MessageCircle size={18} /></button>
              </span>
            </div>
          ))}
        </Bloque>
        {abiertos.length > 0 && (
          <Bloque titulo="Presupuestos para seguir" accion="Ver todos" onAccion={() => nav.verPedidos("presupuestos")}>
            {abiertos.slice(0, 6).map((p) => (
              <div className="row" key={p.id}>
                <button type="button" className="row-main" onClick={() => nav.cotizar(borradorDe(p))}><b>{p.cliente}</b><small>{money(p.total)} · enviado {fmtDia(p.fecha)}</small></button>
                <Btn size="sm" onClick={() => abrirWhatsapp(p.telefono, `¡Hola ${p.cliente}! ¿Pudiste ver el presupuesto que te pasé por ${money(p.total)}? Cualquier duda o cambio me decís 忍`)}><MessageCircle size={15} /> Seguir</Btn>
              </div>
            ))}
          </Bloque>
        )}
        {pagos.length > 0 && (
          <Bloque titulo="Pagos que vencen" accion="Finanzas" onAccion={() => nav.ir("finanzas")}>
            {pagos.map((r) => (
              <div className="row" key={r.id}>
                <span className="row-main"><b>{r.concepto}</b><small>{money(r.monto)} · vence {fmtDia(r.proximoPago)}</small></span>
                <Btn size="sm" onClick={() => pagarRecurrente(s, r)}>Pagado</Btn>
              </div>
            ))}
          </Bloque>
        )}
        {stock.length > 0 && (
          <Bloque titulo="Filamento por terminarse" accion="Ver stock" onAccion={() => nav.ir("stock")}>
            {stock.map((i) => (
              <div className="row" key={i.id}><span className="row-main"><b>{i.color} {i.acabado}</b><small>{i.marca}</small></span><b className="bad">{Math.round(Number(i.stockRestante))} g</b></div>
            ))}
          </Bloque>
        )}
      </div>
    </div>
  );
}

export function Clientes({ s, nav }) {
  const [q, setQ] = useState("");
  const [id, setId] = useState(null);
  const todos = clientesDe(s.ventas, s.presupuestos);
  const lista = todos.filter((c) => incluye(q, c.nombre, c.telefono));
  const c = todos.find((x) => x.id === id);
  return (
    <div className="page">
      <Head title="Clientes" sub={`${todos.length} en total. Se arma solo con tus ventas y presupuestos.`} />
      <Filtros q={q} onQ={setQ} placeholder="Buscar por nombre o teléfono" />
      {lista.length === 0 ? <Empty>{q ? "Ningún cliente coincide." : "Todavía no hay clientes."}</Empty> : (
        <div className="card list">
          {lista.map((x) => (
            <div className="row" key={x.id}>
              <button type="button" className="row-main" onClick={() => setId(x.id)}>
                <b>{x.nombre}</b>
                <small>{x.ventas.length} {x.ventas.length === 1 ? "compra" : "compras"} · {money(x.total)} · última {fmtDate(x.ultima)}</small>
                {x.saldo > 0 && <small className="bad">Debe {money(x.saldo)}</small>}
              </button>
              <Btn size="sm" aria-label={`Cotizar a ${x.nombre}`} onClick={() => nav.cotizar(borradorNuevo({ cliente: x.nombre, telefono: x.telefono }))}>Cotizar</Btn>
            </div>
          ))}
        </div>
      )}
      {c && (
        <Sheet title={c.nombre} onClose={() => setId(null)} footer={<>
          <Btn kind="wa" disabled={!c.telefono} onClick={() => abrirWhatsapp(c.telefono, `¡Hola ${c.nombre}!`)}><MessageCircle size={16} /> {c.telefono ? "Escribirle" : "Sin teléfono"}</Btn>
          <Btn kind="accent" onClick={() => nav.cotizar(borradorNuevo({ cliente: c.nombre, telefono: c.telefono }))}><Plus size={16} /> Cotizar</Btn>
        </>}>
          <div className="kpis three">
            <Kpi label="Compró" value={money(c.total)} /><Kpi label="Debe" value={money(c.saldo)} tone={c.saldo ? "bad" : "ok"} />
          </div>
          <div><h3>Pedidos</h3>
            <div className="list">
              {c.ventas.length === 0 && <p className="small muted">Sin pedidos todavía.</p>}
              {c.ventas.map((v) => (
                <div className="row" key={v.id}>
                  <button type="button" className="row-main" onClick={() => { setId(null); nav.verVenta(v.id); }}><b>{v.productoNombre}</b><small>{fmtDate(v.fecha)} · {v.estado}</small></button><b>{money(v.total)}</b>
                </div>
              ))}
            </div>
          </div>
          {c.presupuestos.length > 0 && (
            <div><h3>Presupuestos</h3>
              <div className="list">{c.presupuestos.map((p) => (
                <div className="row" key={p.id}>
                  <span className="row-main"><b>{itemsDe(p).map((i) => i.nombre).join(", ")}</b><small>{fmtDate(p.fecha)} · {p.estado} · {money(p.total)}</small></span>
                  <button type="button" className="icon" aria-label="Reenviar por WhatsApp" onClick={() => abrirWhatsapp(p.telefono, textoPresupuesto({ ...p, items: itemsDe(p) }))}><MessageCircle size={18} /></button>
                </div>
              ))}</div>
            </div>
          )}
        </Sheet>
      )}
    </div>
  );
}
