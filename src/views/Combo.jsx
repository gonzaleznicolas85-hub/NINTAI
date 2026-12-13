import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Btn, BtnBorrar, Field, Foto, Num, Sheet, Stepper, Subir } from "../ui.jsx";
import { incluye, money, nombreProducto, partesDe, redondear, uid } from "../lib.js";

export const Publico = ({ f, set }) => (
  <label className="check">
    <input type="checkbox" checked={!f.oculto} onChange={(e) => set({ oculto: e.target.checked ? "" : "si" })} /> Mostrar en el catálogo para clientes
  </label>
);

export default function EditorCombo({ p, s, nuevo, onClose }) {
  const [f, setF] = useState(p ? { ...p } : { ...nuevo, categoria: "Combo", packaging: 1203 });
  const [partes, setPartes] = useState(() => new Map(p ? partesDe(p).map((x) => [x.id, Number(x.cantidad) || 1]) : []));
  const [q, setQ] = useState("");
  const set = (c) => setF((x) => ({ ...x, ...c }));
  const poner = (id, n) => setPartes((m) => {
    const x = new Map(m);
    if (n > 0) x.set(id, n); else x.delete(id);
    return x;
  });
  const simples = s.productos.filter((x) => !partesDe(x).length);
  const elegidos = simples.filter((x) => partes.has(x.id));
  const suma = (k) => elegidos.reduce((a, x) => a + (Number(x[k]) || 0) * partes.get(x.id), 0);
  const unidades = elegidos.reduce((a, x) => a + partes.get(x.id), 0);
  const lista = suma("precioVenta");
  const costo = suma("costoFinal") - suma("packaging") + (Number(f.packaging) || 0);
  const sugerido = redondear(lista * 0.9);
  const precio = f.precioVenta !== "" ? Number(f.precioVenta) : sugerido;

  function guardar() {
    const { detalle, ...resto } = f; // el detalle se arma solo con las partes
    const datos = {
      ...resto, nombre: f.nombre.trim(), categoria: f.categoria || "Combo", precioVenta: precio, packaging: Number(f.packaging) || 0,
      partes: JSON.stringify(elegidos.map((x) => ({ id: x.id, cantidad: partes.get(x.id) }))),
      pesoGramos: suma("pesoGramos"), horasImpresion: suma("horasImpresion"), costoFilamento: suma("costoFilamento"),
      costoLuz: suma("costoLuz"), manoObra: suma("manoObra"), insumos: suma("insumos"), costoFinal: costo, ganancia: precio - costo,
      margen: costo ? Math.round((precio / costo - 1) * 100) / 100 : 0,
    };
    if (p) s.patch("productos", p.id, datos);
    else s.add("productos", { id: uid(), activo: true, ...datos });
    s.avisar("Combo guardado");
    onClose();
  }

  return (
    <Sheet
      title={p ? p.nombre : "Nuevo combo"} onClose={onClose}
      footer={<Btn kind="accent" disabled={!f.nombre.trim() || unidades < 2 || !precio} onClick={guardar}>Guardar combo{unidades >= 2 ? ` a ${money(precio)}` : ""}</Btn>}
    >
      <Field label="Nombre"><input value={f.nombre} onChange={(e) => set({ nombre: e.target.value })} placeholder="Ej: Living cálido" /></Field>
      <div className="stack">
        <h3>¿Qué incluye?</h3>
        <input type="search" aria-label="Buscar producto" placeholder="Buscar producto" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="card list combo-lista">
          {[...elegidos, ...simples.filter((x) => !partes.has(x.id) && incluye(q, nombreProducto(x)))].map((x) => (
            <div className="row" key={x.id}>
              <span className="row-main"><b>{nombreProducto(x)}</b><small>{money(x.precioVenta)}</small></span>
              {partes.has(x.id)
                ? <Stepper min={0} value={partes.get(x.id)} onChange={(n) => poner(x.id, n)} />
                : <Btn size="sm" aria-label={`Sumar ${nombreProducto(x)}`} onClick={() => poner(x.id, 1)}><Plus size={14} /> Sumar</Btn>}
            </div>
          ))}
        </div>
      </div>
      <div className="form">
        <Field label="Precio del combo" hint={lista ? `Por separado: ${money(lista)}` : ""}><Num value={f.precioVenta} placeholder={String(sugerido)} onChange={(v) => set({ precioVenta: v })} /></Field>
        <Field label="Packaging"><Num value={f.packaging} onChange={(v) => set({ packaging: v })} /></Field>
        {lista > 0 && (
          <div className="chips wide">
            {[5, 10, 15, 20].map((d) => <button type="button" className="chip" key={d} onClick={() => set({ precioVenta: redondear(lista * (1 - d / 100)) })}>−{d}%</button>)}
          </div>
        )}
      </div>
      {unidades > 0 && (
        <div className="result">
          <span>Te cuesta<b>{money(costo)}</b></span>
          <span>Ganás<b className={precio >= costo ? "ok" : "bad"}>{money(precio - costo)}</b></span>
          <span>El cliente ahorra<b>{money(Math.max(0, lista - precio))}</b></span>
        </div>
      )}
      <details>
        <summary>Foto y descripción</summary>
        <div className="stack">
          {f.imagenUrl && <div className="card" style={{ padding: 0, overflow: "hidden", maxWidth: 220 }}><Foto p={f} /></div>}
          <div><Subir accept="image/*" onFile={async (file) => {
            try { const url = await s.subirArchivo(file); set({ imagenUrl: url, imagenNombre: file.name }); } catch { s.avisar("No se pudo subir la foto.", "error"); }
          }}>{f.imagenUrl ? "Cambiar foto" : "Subir foto"}</Subir></div>
          <Field label="Descripción"><textarea value={f.descripcion || ""} onChange={(e) => set({ descripcion: e.target.value })} /></Field>
          <Publico f={f} set={set} />
        </div>
      </details>
      {p && <div><BtnBorrar onConfirm={() => { s.del("productos", p.id); s.avisar("Combo eliminado"); onClose(); }}><Trash2 size={15} /> Eliminar combo</BtnBorrar></div>}
    </Sheet>
  );
}
