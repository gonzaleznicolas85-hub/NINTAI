import React, { useMemo, useState } from "react";
import { Boxes, Copy, Download, ExternalLink, Plus, Share2, Tags, Trash2 } from "lucide-react";
import { Btn, BtnBorrar, Empty, Field, Filtros, Foto, Head, Num, Select, Sheet, Subir } from "../ui.jsx";
import { calcularCosto, copiar, costoHora, incluye, materialDe, MATERIALES, money, nombreProducto, precioKilo, uid } from "../lib.js";
import { CATALOGO_URL } from "../config.js";
import EditorCombo, { Publico } from "./Combo.jsx";
import Precios from "./Precios.jsx";

const NUEVO = {
  categoria: "Lámpara", nombre: "", variante: "", pesoGramos: "", horasImpresion: "", manoObra: 0, insumos: 0,
  packaging: 1203, margen: 0.5, costoFinal: "", precioVenta: "", tagline: "", descripcion: "", medidas: "", luz: "",
  alimentacion: "", coloresDisponibles: "", imagenNombre: "", imagenUrl: "", material: "PLA", oculto: "",
};
const FICHA = [["tagline", "Frase"], ["coloresDisponibles", "Colores"], ["medidas", "Medidas"], ["luz", "Luz"], ["alimentacion", "Alimentación"]];

function Editor({ p, s, categorias, onClose }) {
  const peso = Number(p?.pesoGramos) || 0;
  const [f, setF] = useState(p ? { ...p } : NUEVO);
  const [costoGramo, setCostoGramo] = useState(peso && Number(p.costoFilamento) ? Math.round((p.costoFilamento / peso) * 100) / 100 : precioKilo(s.costos, materialDe(p)) / 1000);
  const set = (c) => setF((x) => ({ ...x, ...c }));
  const calc = calcularCosto({ ...f, gramos: f.pesoGramos, horas: f.horasImpresion, costoGramo }, s.costos);
  // En un producto nuevo, lo que no escribas a mano sale del cálculo.
  const costo = f.costoFinal !== "" ? Number(f.costoFinal) : calc.costoFinal;
  const precio = f.precioVenta !== "" ? Number(f.precioVenta) : calc.precio;

  function guardar() {
    const n = (x) => Number(x) || 0;
    const datos = {
      ...f, nombre: f.nombre.trim(), categoria: f.categoria.trim(), pesoGramos: n(f.pesoGramos), horasImpresion: n(f.horasImpresion),
      manoObra: n(f.manoObra), insumos: n(f.insumos), packaging: n(f.packaging), margen: n(f.margen),
      costoFilamento: calc.costoFilamento, costoLuz: calc.costoLuz, costoFinal: costo, precioVenta: precio, ganancia: precio - costo,
    };
    if (p) s.patch("productos", p.id, datos);
    else s.add("productos", { ...datos, id: uid(), activo: true });
    s.avisar("Producto guardado");
    onClose();
  }
  const txt = (k) => ({ value: f[k] ?? "", onChange: (e) => set({ [k]: e.target.value }) });
  const num = (k) => ({ value: f[k] ?? "", onChange: (v) => set({ [k]: v }) });

  return (
    <Sheet title={p ? p.nombre : "Nuevo producto"} onClose={onClose} footer={<Btn kind="accent" disabled={!f.nombre.trim() || !precio} onClick={guardar}>Guardar producto</Btn>}>
      <div className="form">
        <Field label="Nombre"><input {...txt("nombre")} placeholder="Ej: Hikari" /></Field>
        <Field label="Variante"><input {...txt("variante")} placeholder="Ej: Grande" /></Field>
        <Field label="Categoría" wide><input list="lista-categorias" {...txt("categoria")} /><datalist id="lista-categorias">{categorias.map((c) => <option key={c} value={c} />)}</datalist></Field>
      </div>
      <div className="form">
        <Field label="Costo"><Num {...num("costoFinal")} placeholder={String(Math.round(calc.costoFinal))} /></Field>
        <Field label="Precio de venta"><Num {...num("precioVenta")} placeholder={String(calc.precio)} /></Field>
      </div>
      <div className="result">
        <span>Ganás por unidad<b className={precio >= costo ? "ok" : "bad"}>{money(precio - costo)}</b></span>
        <span>Sobre el costo<b>{costo ? Math.round(((precio - costo) / costo) * 100) : 0}%</b></span>
      </div>
      <details open={!p}>
        <summary>Calcular costo y precio</summary>
        <div className="stack">
          <div className="form">
            <Field label="Peso (g)"><Num {...num("pesoGramos")} /></Field>
            <Field label="Filamento"><Select value={materialDe(f)} options={MATERIALES} onChange={(m) => { set({ material: m }); setCostoGramo(precioKilo(s.costos, m) / 1000); }} /></Field>
            <Field label="Costo por gramo" hint={costoGramo ? "" : `Cargá el kilo de ${materialDe(f)} en Precios`}><Num value={costoGramo} onChange={setCostoGramo} /></Field>
            <Field label="Horas de impresión"><Num {...num("horasImpresion")} /></Field>
            <Field label="Mano de obra"><Num {...num("manoObra")} /></Field>
            <Field label="Insumos"><Num {...num("insumos")} /></Field>
            <Field label="Packaging"><Num {...num("packaging")} /></Field>
            <Field label="Ganancia sobre el costo (%)" wide hint={`La hora de impresión te cuesta ${money(costoHora(s.costos))}`}><Num value={Math.round((Number(f.margen) || 0) * 100)} onChange={(v) => set({ margen: Number(v) / 100 })} /></Field>
          </div>
          <div className="result"><span>Costo calculado<b>{money(calc.costoFinal)}</b></span><span>Precio sugerido<b>{money(calc.precio)}</b></span></div>
          <Btn onClick={() => set({ costoFinal: Math.round(calc.costoFinal), precioVenta: calc.precio })}>Usar estos valores</Btn>
        </div>
      </details>
      <details>
        <summary>Foto y ficha del catálogo</summary>
        <div className="stack">
          {f.imagenUrl && <div className="card" style={{ padding: 0, overflow: "hidden", maxWidth: 220 }}><Foto p={f} /></div>}
          <div><Subir accept="image/*" onFile={async (file) => {
            try { const url = await s.subirArchivo(file); set({ imagenUrl: url, imagenNombre: file.name }); } catch { s.avisar("No se pudo subir la foto.", "error"); }
          }}>{f.imagenUrl ? "Cambiar foto" : "Subir foto"}</Subir></div>
          <Field label="Descripción"><textarea {...txt("descripcion")} /></Field>
          <Publico f={f} set={set} />
          {FICHA.map(([k, l]) => <Field key={k} label={l}><input {...txt(k)} /></Field>)}
        </div>
      </details>
      {p && <div><BtnBorrar onConfirm={() => { s.del("productos", p.id); s.avisar("Producto eliminado"); onClose(); }}><Trash2 size={15} /> Eliminar producto</BtnBorrar></div>}
    </Sheet>
  );
}

export default function Productos({ s }) {
  const [q, setQ] = useState("");
  const [cats, setCats] = useState([]);
  const [edit, setEdit] = useState(null); // producto, "nuevo", "combo", "precios" o null
  const cerrar = () => setEdit(null);
  const esCombo = edit === "combo" || !!edit?.partes;
  const categorias = useMemo(() => [...new Set(s.productos.map((p) => p.categoria).filter(Boolean))], [s.productos]);
  const lista = s.productos.filter((p) => (!cats.length || cats.includes(p.categoria)) && incluye(q, nombreProducto(p)));
  return (
    <div className="page">
      <Head title="Productos" sub="Tocá uno para cambiar precio, costo o ficha.">
        <Btn onClick={() => setEdit("precios")}><Tags size={15} /> Precios</Btn>
        <Btn onClick={() => setEdit("combo")}><Boxes size={15} /> Combo</Btn>
        <Btn kind="accent" onClick={() => setEdit("nuevo")}><Plus size={16} /> Nuevo</Btn>
      </Head>
      <Filtros q={q} onQ={setQ} placeholder="Buscar producto" grupos={[{ label: "Categoría", options: categorias, value: cats, onChange: setCats }]} />
      {lista.length === 0 ? <Empty>Ningún producto para mostrar.</Empty> : (
        <div className="card list">
          {lista.map((p) => {
            const g = (Number(p.precioVenta) || 0) - (Number(p.costoFinal) || 0);
            return (
              <button type="button" className="row" key={p.id} style={{ background: "none", border: 0, borderBottom: "1px solid var(--line)", textAlign: "left" }} onClick={() => setEdit(p)}>
                <Foto p={p} />
                <span className="row-main"><b>{p.nombre}</b><small>{[p.categoria, p.detalle || p.variante].filter(Boolean).join(" · ")}</small></span>
                <span style={{ textAlign: "right" }}><b>{money(p.precioVenta)}</b><br /><small className={g >= 0 ? "ok" : "bad"}>ganás {money(g)}</small></span>
              </button>
            );
          })}
        </div>
      )}
      {edit === "precios" && <Precios s={s} categorias={categorias} onClose={cerrar} />}
      {esCombo && <EditorCombo p={edit === "combo" ? null : edit} nuevo={NUEVO} s={s} onClose={cerrar} />}
      {edit && edit !== "precios" && !esCombo && <Editor p={edit === "nuevo" ? null : edit} s={s} categorias={categorias} onClose={cerrar} />}
    </div>
  );
}

export function Catalogo({ s }) {
  const [cats, setCats] = useState([]);
  const categorias = [...new Set(s.productos.map((p) => p.categoria).filter(Boolean))];
  const visibles = s.productos.filter((p) => !p.oculto);
  const ocultos = s.productos.length - visibles.length;
  const lista = visibles.filter((p) => !cats.length || cats.includes(p.categoria));
  const enlace = CATALOGO_URL || `${window.location.origin}/catalogo`;
  async function compartir() {
    if (navigator.share) { try { await navigator.share({ title: "Catálogo Nintai", url: enlace }); } catch { /* canceló */ } return; }
    s.avisar((await copiar(enlace)) ? "Enlace copiado" : enlace);
  }
  const grupos = categorias.map((c) => [c, lista.filter((p) => p.categoria === c)]).filter(([, l]) => l.length);
  const texto = ["*Catálogo Nintai 忍*", ...grupos.flatMap(([c, l]) => ["", `*${c}*`, ...l.map((p) => `• ${[p.nombre, p.variante !== "Única" && p.variante].filter(Boolean).join(" ")} — ${money(p.precioVenta)}`)])].join("\n");
  return (
    <div className="page">
      <Head title="Catálogo" sub="Se arma solo con tus productos.">
        <Btn kind="accent" onClick={compartir}><Share2 size={15} /> Compartir enlace</Btn>
        <a className="btn btn-ghost" href={enlace} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Ver</a>
        <Btn onClick={async () => s.avisar((await copiar(texto)) ? "Lista de precios copiada" : "No se pudo copiar", "ok")}><Copy size={15} /> Copiar lista</Btn>
        <Btn kind="primary" onClick={() => window.print()}><Download size={15} /> PDF</Btn>
      </Head>
      <p className="small muted no-print">
        Con el enlace tus clientes ven solo fotos, descripciones y precios. Los cambios aparecen en unos minutos.{ocultos > 0 && ` Hay ${ocultos} sin mostrar.`} Para
        sacar un producto, abrilo y destildá «Mostrar en el catálogo» dentro de la ficha.
      </p>
      <div className="no-print"><Filtros grupos={[{ label: "Categoría", options: categorias, value: cats, onChange: setCats }]} /></div>
      <div className="cat-hero"><h2>NINTAI</h2><p className="gold">Design House</p><p className="small" style={{ opacity: 0.7, marginTop: 10 }}>Colección Japandi. Luz cálida, formas serenas.</p></div>
      {grupos.map(([c, l]) => (
        <section key={c} className="stack">
          <h2>{c}</h2>
          <div className="cards">
            {l.map((p) => {
              const ficha = [["Medidas", p.medidas], ["Luz", p.luz], ["Alimentación", p.alimentacion], ["Color", p.coloresDisponibles]].filter(([, v]) => v);
              return (
                <article className="cat-card" key={p.id}>
                  <Foto p={p} />
                  <div className="body">
                    <div><h2>{p.nombre}</h2>{p.variante && p.variante !== "Única" && <span style={{ opacity: 0.7 }}>{p.variante}</span>}{p.tagline && <p className="gold">{p.tagline}</p>}</div>
                    {p.detalle && <p>Incluye: {p.detalle}</p>}
                    {p.descripcion && <p>{p.descripcion}</p>}
                    <dl>{ficha.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}<div><dt>Precio</dt><dd className="gold" style={{ fontSize: 18, fontWeight: 700 }}>{money(p.precioVenta)}</dd></div></dl>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
      <p className="small muted" style={{ textAlign: "center" }}>NINTAI Design House · Pedidos y consultas: @design.nintai</p>
    </div>
  );
}
