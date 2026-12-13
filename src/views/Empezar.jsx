import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Btn, Field, Num, Sheet } from "../ui.jsx";
import { coloresDe, filamentosPara, gramosPedido, materialDe, parseJSON, uid } from "../lib.js";

const dec = (n) => Math.round(n * 100) / 100;
const stockDe = (i) => Number(i.stockRestante) || 0;
const nombreRollo = (i) => [i.color, i.acabado, i.marca].filter(Boolean).join(" ");

// Devuelve al stock lo que se había descontado para este pedido.
export function devolverFilamento(s, v, cambios = {}) {
  parseJSON(v.filamento).forEach((u) => {
    const i = s.insumos.find((x) => x.id === u.id);
    if (i) s.patch("insumos", i.id, { stockRestante: dec(stockDe(i) + Number(u.gramos)) });
  });
  return s.patch("ventas", v.id, { ...cambios, filamento: "" });
}

// Al empezar un pedido se elige el rollo y se descuentan los gramos.
export default function Empezar({ v, estado, s, onClose }) {
  const [filas, setFilas] = useState(() => {
    const uso = gramosPedido(v, s.productos);
    return (uso.length ? uso : [{ material: materialDe(v), gramos: "" }]).map(({ material, gramos }) => {
      const opciones = filamentosPara(coloresDe(v), material, s.insumos).sort((a, b) => stockDe(b) - stockDe(a));
      return { key: uid(), material, gramos, id: opciones[0]?.id || "" };
    });
  });
  const set = (key, c) => setFilas((l) => l.map((f) => (f.key === key ? { ...f, ...c } : f)));
  const usos = new Map(); // dos filas con el mismo rollo se suman
  filas.forEach((f) => { if (f.id && Number(f.gramos) > 0) usos.set(f.id, (usos.get(f.id) || 0) + Number(f.gramos)); });
  const completo = filas.every((f) => f.id && Number(f.gramos) > 0);
  const cambiaEstado = estado !== v.estado;

  function guardar(descontar) {
    const usado = [];
    if (descontar) {
      usos.forEach((g, id) => {
        const i = s.insumos.find((x) => x.id === id);
        usado.push({ id, nombre: nombreRollo(i), gramos: dec(g) });
        s.patch("insumos", id, { stockRestante: dec(stockDe(i) - g) });
      });
    }
    s.patch("ventas", v.id, { ...(cambiaEstado ? { estado } : {}), ...(usado.length ? { filamento: JSON.stringify(usado) } : {}) });
    s.avisar(usado.length ? `Descontado: ${usado.map((u) => `${u.gramos} g de ${u.nombre}`).join(", ")}` : `${v.cliente}: ${estado}`);
    onClose();
  }

  return (
    <Sheet title="¿Con qué filamento?" onClose={onClose} footer={<>
      <Btn kind="accent" disabled={!completo} onClick={() => guardar(true)}>{cambiaEstado ? "Empezar y descontar" : "Descontar del stock"}</Btn>
      {cambiaEstado && <Btn onClick={() => guardar(false)}>Sin descontar</Btn>}
    </>}>
      <p><b>{v.cliente}</b> · {Number(v.cantidad) > 1 ? `${v.cantidad}× ` : ""}{v.productoNombre}{coloresDe(v) ? ` · ${coloresDe(v)}` : ""}</p>
      {filas.map((f) => {
        const i = s.insumos.find((x) => x.id === f.id);
        const queda = i ? Math.round(stockDe(i) - (usos.get(f.id) || 0)) : null;
        const opciones = [...s.insumos].sort((a, b) =>
          (materialDe(b) === f.material) - (materialDe(a) === f.material) || String(a.color).localeCompare(String(b.color)));
        return (
          <div className="card stack" key={f.key}>
            <div className="form">
              <Field label={`Filamento ${f.material}`} wide>
                <select value={f.id} onChange={(e) => set(f.key, { id: e.target.value })}>
                  <option value="">Elegí un rollo</option>
                  {opciones.map((x) => <option key={x.id} value={x.id}>{nombreRollo(x)}{materialDe(x) !== f.material ? ` (${materialDe(x)})` : ""}, quedan {Math.round(stockDe(x))} g</option>)}
                </select>
              </Field>
              <Field label="Gramos"><Num value={f.gramos} onChange={(x) => set(f.key, { gramos: x })} /></Field>
              {filas.length > 1 && <Field label="Este color"><Btn onClick={() => setFilas(filas.filter((x) => x !== f))}><Trash2 size={15} /> Quitar</Btn></Field>}
            </div>
            {queda !== null && <p className={`small ${queda < 0 ? "bad" : "muted"}`}>{queda < 0 ? `No alcanza: te faltan ${-queda} g.` : `Van a quedar ${queda} g.`}</p>}
          </div>
        );
      })}
      <div><Btn size="sm" onClick={() => setFilas([...filas, { key: uid(), material: filas[0].material, gramos: "", id: "" }])}><Plus size={14} /> Otro color</Btn></div>
    </Sheet>
  );
}
