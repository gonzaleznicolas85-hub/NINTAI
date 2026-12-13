import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, BarChart3, MoreHorizontal, Home, Layers, Package, Plus, Receipt, Settings, ShoppingBag, Users, Wallet } from "lucide-react";
import { DEMO, useStore } from "./data.js";
import { ESTADOS_COMPLETOS, ESTADOS_VENTA, UMBRAL_STOCK_BAJO } from "./lib.js";
import { Btn, Sheet } from "./ui.jsx";
import Inicio, { Clientes } from "./views/Inicio.jsx";
import Cotizar, { borradorNuevo } from "./views/Cotizar.jsx";
import Pedidos, { DetalleVenta } from "./views/Pedidos.jsx";
import Empezar, { devolverFilamento } from "./views/Empezar.jsx";
import Productos, { Catalogo } from "./views/Productos.jsx";
import Finanzas from "./views/Finanzas.jsx";
import Ajustes, { Facturacion, Stock } from "./views/Ajustes.jsx";

const Reportes = lazy(() => import("./views/Reportes.jsx")); // los gráficos pesan: se bajan solo si entrás

const NAV = [
  ["inicio", "Inicio", Home], ["pedidos", "Pedidos", ShoppingBag], ["clientes", "Clientes", Users],
  ["productos", "Productos", Package], ["catalogo", "Catálogo", BookOpen], ["stock", "Stock", Layers],
  ["finanzas", "Finanzas", Wallet], ["reportes", "Reportes", BarChart3], ["facturacion", "Comprobantes", Receipt],
  ["ajustes", "Ajustes", Settings],
];
const TABS = [...NAV.map(([id]) => id), "cotizar"];
const leerHash = () => {
  const h = window.location.hash.slice(1);
  return TABS.includes(h) ? h : "inicio";
};

function Estado({ s }) {
  const [clase, texto] = DEMO ? ["", "Modo demo"]
    : s.pendientes ? ["busy", "Guardando…"]
    : s.actualizando ? ["busy", "Actualizando…"]
    : s.errorCarga ? ["bad", "Sin conexión. Reintentar"] : ["", "Guardado"];
  return <button type="button" className={`status ${clase}`} title="Actualizar desde Google Sheets" onClick={s.recargar}><i />{texto}</button>;
}

function Toast({ aviso }) {
  const ref = useRef(null);
  // popover lo pone por encima de las ventanas abiertas
  useEffect(() => { ref.current.showPopover?.(); }, []);
  return <div ref={ref} popover="manual" role="status" className={`toast ${aviso.tipo || ""}`}>{aviso.texto}</div>;
}

export default function NintaiApp() {
  const [aviso, setAviso] = useState(null);
  const avisar = useCallback((texto, tipo) => setAviso({ texto, tipo, n: Math.random() }), []);
  const s = useStore(avisar);
  const [tab, setTab] = useState(leerHash);
  const [menu, setMenu] = useState(false);
  const [ventaId, setVentaId] = useState(null);
  const [empezar, setEmpezar] = useState(null); // { id, estado }: pedido al que se le elige el filamento
  const [facturarId, setFacturarId] = useState(null);
  const [vistaPedidos, setVistaPedidos] = useState("activos");
  const [borrador, setBorrador] = useState(borradorNuevo);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), aviso.tipo === "error" ? 7000 : 2600);
    return () => clearTimeout(t);
  }, [aviso]);

  // La pestaña vive en la URL: el botón Atrás del celular vuelve a la pantalla anterior.
  useEffect(() => {
    const f = () => { setTab(leerHash()); setVentaId(null); setEmpezar(null); setMenu(false); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);

  const ir = (id, dato) => {
    if (id === "facturacion") setFacturarId(dato || null);
    setMenu(false);
    window.location.hash = id;
  };
  const nav = {
    ir,
    verVenta: setVentaId,
    descontar: (v) => setEmpezar({ id: v.id, estado: v.estado }),
    cambiarEstado: (v, estado) => {
      const antes = ESTADOS_VENTA.indexOf(v.estado), ahora = ESTADOS_VENTA.indexOf(estado);
      if (antes === ahora) return;
      if (antes < 1 && ahora > 0 && !v.filamento && s.insumos.length) { setEmpezar({ id: v.id, estado }); return; }
      if (ahora === 0 && v.filamento) { devolverFilamento(s, v, { estado }); avisar("El filamento volvió al stock"); return; }
      s.patch("ventas", v.id, { estado });
      avisar(`${v.cliente}: ${estado}`);
    },
    verPedidos: (v) => { setVistaPedidos(v); ir("pedidos"); },
    cotizar: (b) => { if (b) setBorrador(b); ir("cotizar"); },
  };

  const venta = s.ventas.find((v) => v.id === ventaId);
  const aEmpezar = empezar && s.ventas.find((v) => v.id === empezar.id);
  const avisos = {
    pedidos: s.ventas.filter((v) => !ESTADOS_COMPLETOS.includes(v.estado)).length,
    stock: s.insumos.filter((i) => Number(i.stockRestante) < UMBRAL_STOCK_BAJO).length,
  };
  const item = ([id, label, Icon]) => (
    <button type="button" key={id} className={tab === id ? "on" : ""} aria-current={tab === id ? "page" : undefined} onClick={() => ir(id)}>
      <Icon size={19} aria-hidden /> {label}{avisos[id] > 0 && <i className="badge">{avisos[id]}</i>}
    </button>
  );

  return (
    <div className="app">
      <aside className="side">
        <div className="brand"><img className="seal" src="/icono.png" alt="" /><span><b>Nintai</b><small>Design House</small></span></div>
        <Btn kind="accent" onClick={() => nav.cotizar()}><Plus size={17} /> Cotizar</Btn>
        <nav aria-label="Secciones">{NAV.map(item)}</nav>
        <Estado s={s} />
      </aside>

      <main className="main">
        <div className="topline"><span className="mark"><img className="seal" src="/icono.png" alt="" />Nintai</span><Estado s={s} /></div>
        {s.cargando ? (
          <div className="loading"><div className="spinner" /><p>Trayendo tus datos de Google Sheets…</p></div>
        ) : s.errorCarga && !s.productos.length ? (
          <div className="loading"><p>No se pudo leer tu planilla.</p><Btn kind="primary" onClick={s.recargar}>Reintentar</Btn></div>
        ) : (
          <Suspense fallback={<div className="loading"><div className="spinner" /></div>}>
            {tab === "inicio" && <Inicio s={s} nav={nav} />}
            {tab === "cotizar" && <Cotizar s={s} nav={nav} borrador={borrador} setBorrador={setBorrador} />}
            {tab === "pedidos" && <Pedidos s={s} nav={nav} vista={vistaPedidos} setVista={setVistaPedidos} />}
            {tab === "clientes" && <Clientes s={s} nav={nav} />}
            {tab === "productos" && <Productos s={s} />}
            {tab === "catalogo" && <Catalogo s={s} />}
            {tab === "stock" && <Stock s={s} />}
            {tab === "finanzas" && <Finanzas s={s} nav={nav} />}
            {tab === "reportes" && <Reportes s={s} />}
            {tab === "facturacion" && <Facturacion key={facturarId} s={s} ventaInicial={facturarId} />}
            {tab === "ajustes" && <Ajustes s={s} />}
          </Suspense>
        )}
      </main>

      <nav className="tabbar" aria-label="Principal">
        {NAV.slice(0, 2).map(item)}
        <button type="button" className={`fab ${tab === "cotizar" ? "on" : ""}`} onClick={() => nav.cotizar()}><i><Plus size={25} aria-hidden /></i>Cotizar</button>
        {item(NAV[2])}
        <button type="button" className={NAV.slice(3).some(([id]) => id === tab) ? "on" : ""} aria-haspopup="dialog" onClick={() => setMenu(true)}><MoreHorizontal size={19} aria-hidden /> Más</button>
      </nav>

      {menu && (
        <Sheet title="Más" onClose={() => setMenu(false)}>
          <div className="picker">
            {NAV.slice(3).map(([id, label, Icon]) => (
              <button type="button" key={id} className={`pick ${tab === id ? "on" : ""}`} onClick={() => ir(id)}>
                <span className="info"><Icon size={22} aria-hidden /><b style={{ marginTop: 8 }}>{label}</b></span>
                {avisos[id] > 0 && <i className="badge">{avisos[id]}</i>}
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {venta && <DetalleVenta key={venta.id} v={venta} s={s} nav={nav} onClose={() => setVentaId(null)} />}
      {aEmpezar && <Empezar key={aEmpezar.id} v={aEmpezar} estado={empezar.estado} s={s} onClose={() => setEmpezar(null)} />}
      {aviso && <Toast key={aviso.n} aviso={aviso} />}
    </div>
  );
}
