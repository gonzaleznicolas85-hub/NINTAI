import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { MessageCircle } from "lucide-react";
import { Foto } from "./ui.jsx";
import { abrirWhatsapp, money, nombreProducto } from "./lib.js";
import "./index.css";

// Página pública. No importar config.js ni data.js acá: expondrían la dirección de la planilla.
const INSTAGRAM = "https://instagram.com/design.nintai";
const titulo = (p) => nombreProducto(p.nombre === p.categoria ? { ...p, categoria: "" } : p);

function Producto({ p, onConsultar }) {
  const ficha = [["Medidas", p.medidas], ["Luz", p.luz], ["Alimentación", p.alimentacion], ["Color", p.coloresDisponibles]].filter(([, v]) => v);
  return (
    <article className="cat-card">
      {p.imagenUrl && <Foto p={p} />}
      <div className="body">
        <div>
          <h3>{p.nombre}</h3>
          {p.variante && p.variante !== "Única" && <span className="suave">{p.variante}</span>}
          {p.tagline && <p className="gold">{p.tagline}</p>}
        </div>
        {p.detalle && <p>Incluye: {p.detalle}</p>}
        {p.descripcion && <p>{p.descripcion}</p>}
        <dl>{ficha.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <div className="cat-pie">
          <strong className="gold">{money(p.precioVenta)}</strong>
          <button type="button" className="btn btn-wa" onClick={() => onConsultar(p)} aria-label={`Consultar por ${titulo(p)}`}><MessageCircle size={16} /> Consultar</button>
        </div>
      </div>
    </article>
  );
}

function Catalogo() {
  const [d, setD] = useState(null);
  const [error, setError] = useState(false);
  const [cat, setCat] = useState("");
  const cargar = () => {
    setError(false);
    fetch("/api/catalogo").then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then(setD).catch(() => setError(true));
  };
  useEffect(cargar, []);

  const consultar = (p) => {
    const texto = p ? `¡Hola Nintai! Me interesa ${titulo(p)} (${money(p.precioVenta)}). ¿Está disponible?` : "¡Hola Nintai! Quería hacer una consulta.";
    if (d?.whatsapp) abrirWhatsapp(d.whatsapp, texto);
    else window.open(INSTAGRAM, "_blank", "noopener");
  };
  const productos = d?.productos || [];
  const categorias = [...new Set(productos.map((p) => p.categoria))];
  return (
    <main className="main">
      <div className="page">
        <header className="cat-hero">
          <img className="seal" src="/icono.png" alt="" />
          <h1>NINTAI</h1>
          <p className="gold">Design House</p>
          <p className="small">Luz cálida, formas serenas. Impreso en 3D, hecho a pedido.</p>
        </header>
        {error && <div className="empty"><p>No pudimos cargar el catálogo.</p><button type="button" className="btn btn-primary" onClick={cargar}>Reintentar</button></div>}
        {!error && !d && <div className="loading"><div className="spinner" /><p>Cargando productos…</p></div>}
        {categorias.length > 1 && (
          <div className="chips" role="group" aria-label="Categorías">
            {["", ...categorias].map((c) => (
              <button type="button" key={c} aria-pressed={cat === c} className={`chip ${cat === c ? "on" : ""}`} onClick={() => setCat(c)}>{c || "Todo"}</button>
            ))}
          </div>
        )}
        {categorias.filter((c) => !cat || c === cat).map((c) => (
          <section key={c} className="stack">
            <h2>{c}</h2>
            <div className="cards">{productos.filter((p) => p.categoria === c).map((p) => <Producto key={p.id} p={p} onConsultar={consultar} />)}</div>
          </section>
        ))}
        {d && !productos.length && <p className="empty">Estamos preparando el catálogo.</p>}
        <footer className="empty small">
          <p>¿Buscás algo a medida?</p>
          <button type="button" className="btn btn-ghost" onClick={() => consultar()}>Escribinos</button>
          <a href={INSTAGRAM} target="_blank" rel="noreferrer">@design.nintai</a>
        </footer>
      </div>
    </main>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<Catalogo />);
