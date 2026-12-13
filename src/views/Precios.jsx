import React, { useState } from "react";
import { Btn, Chips, Field, Num, Seg, Sheet } from "../ui.jsx";
import { gramosDe, MATERIALES, money, nombreProducto, precioKilo, recalcularPrecios } from "../lib.js";

const AYUDA = {
  margen: "Cada producto sigue dejando el mismo porcentaje de ganancia que hoy.",
  costo: "Sube o baja solo lo que cambió el filamento. Ganás los mismos pesos por unidad.",
  no: "Se actualizan los costos, para que veas cuánto ganás ahora.",
};

// Actualiza costos y precios cuando cambia el valor del kilo de PLA o PETG.
export default function Precios({ s, categorias, onClose }) {
  const [kilo, setKilo] = useState(() => Object.fromEntries(MATERIALES.map((m) => [m, precioKilo(s.costos, m) || ""])));
  const [modo, setModo] = useState("margen");
  const [cats, setCats] = useState([]);
  const valores = Object.fromEntries(MATERIALES.map((m) => [m, Number(kilo[m]) || 0]));
  const filas = recalcularPrecios(s.productos, valores, modo, cats);
  const faltan = filas.filter((x) => x.falta);
  const cambian = filas.filter((x) => !x.falta && x.cambia);
  const suben = cambian.filter((x) => x.precio !== x.actual).length;
  const usan = (m) => s.productos.filter((p) => gramosDe(p, s.productos)[m]).length;
  const otroValor = MATERIALES.filter((m) => valores[m] !== precioKilo(s.costos, m));

  function aplicar() {
    otroValor.forEach((m) => s.setCosto(m.toLowerCase(), valores[m]));
    if (cambian.length) {
      s.patchVarios("productos", cambian.map(({ p, costo, costoFilamento, precio }) => ({
        id: p.id, costoFilamento, costoFinal: costo, precioVenta: precio, ganancia: precio - costo,
      })));
    }
    s.avisar(suben ? `${suben} ${suben === 1 ? "precio actualizado" : "precios actualizados"}` : "Valor del filamento guardado");
    onClose();
  }
  const accion = suben ? `Cambiar ${suben} ${suben === 1 ? "precio" : "precios"}` : cambian.length ? "Guardar costos" : otroValor.length ? "Guardar valor" : "Sin cambios";

  return (
    <Sheet title="Precios según el filamento" onClose={onClose} footer={<Btn kind="accent" disabled={!cambian.length && !otroValor.length} onClick={aplicar}>{accion}</Btn>}>
      <div className="form">
        {MATERIALES.map((m) => (
          <Field key={m} label={`Kilo de ${m} ($)`} hint={`${usan(m)} ${usan(m) === 1 ? "producto lo usa" : "productos lo usan"}`}>
            <Num value={kilo[m]} placeholder="Sin cargar" onChange={(v) => setKilo({ ...kilo, [m]: v })} />
          </Field>
        ))}
      </div>
      <div className="stack">
        <h3>¿Qué hago con los precios?</h3>
        <Seg value={modo} onChange={setModo} options={[["margen", "Mantener mi %"], ["costo", "Sumar diferencia"], ["no", "No tocarlos"]]} />
        <p className="small muted">{AYUDA[modo]}</p>
        {modo !== "no" && categorias.length > 1 && (
          <details>
            <summary>Cambiar precios solo en algunas categorías{cats.length ? ` (${cats.length})` : ""}</summary>
            <Chips options={categorias} value={cats} onChange={setCats} />
          </details>
        )}
      </div>
      {faltan.length > 0 && <p className="bad small">Falta el precio del kilo para: {faltan.map((x) => nombreProducto(x.p)).join(", ")}.</p>}
      {cambian.length === 0 ? <p className="muted">Con estos valores no cambia ningún producto. Escribí el precio nuevo del kilo para ver cómo quedan.</p> : (
        <div className="card list">
          {cambian.map(({ p, precio, actual, costo }) => (
            <div className="row" key={p.id}>
              <span className="row-main">
                <b>{nombreProducto(p)}</b>
                <small>Costo {money(p.costoFinal)} → {money(costo)}{Number(p.costoFilamento) ? "" : " · no tenía filamento cargado, se corrige el costo"}</small>
              </span>
              <span style={{ textAlign: "right" }}>{precio !== actual && <><small className="muted"><s>{money(actual)}</s></small><br /></>}<b>{money(precio)}</b></span>
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
}
