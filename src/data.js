import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { API_URL } from "./config.js";
import * as S from "./seeds.js";
import { isoDate, normFecha, prepararProductos, uid } from "./lib.js";

// ?demo en la URL: datos de ejemplo, sin leer ni escribir tu planilla.
export const DEMO = new URLSearchParams(window.location.search).has("demo") || !API_URL;

const HOJAS = {
  ventas: "Ventas", productos: "Productos", insumos: "Insumos", gastos: "Gastos",
  recurrentes: "GastosRecurrentes", presupuestos: "Presupuestos", facturas: "Facturas",
  canales: "CanalesPrecios", costos: "CostosFijos",
};
const FECHAS = {
  ventas: ["fecha", "fechaEntrega"], gastos: ["fecha"], recurrentes: ["proximoPago"],
  presupuestos: ["fecha", "validoHasta"], facturas: ["fecha"],
};
// El script de Google solo guarda un campo si su nombre existe en la fila 1 de la hoja.
const COLUMNAS_NUEVAS = ["pagos", "fechaEntrega", "telefono"];
// Las filas de CostosFijos se reconocen por el concepto: su id lo genera la planilla.
const COSTOS = [
  ["consumoW", /consumo/i], ["precioKwh", /kwh/i], ["vidaUtilHs", /vida/i], ["costoEquipo", /equipo/i],
  ["pla", /filamento pla/i, "Filamento PLA ($ por kg)"], ["petg", /filamento petg/i, "Filamento PETG ($ por kg)"],
  ["horasDia", /horas.*por d[ií]a/i, "Horas de impresión por día"], ["whatsapp", /whatsapp/i, "WhatsApp del catálogo"],
];
const CACHE = "nintai-cache-v2";
const COPIA = "nintai-copia";

const vacio = {
  ventas: [], productos: [], insumos: [], gastos: [], recurrentes: [], presupuestos: [],
  facturas: [], canales: [], costos: S.SEED_COSTOS_FIJOS, costosIds: {}, faltan: [],
};
const demo = { ...vacio, ventas: S.SEED_VENTAS, productos: S.SEED_PRODUCTOS, insumos: S.SEED_INSUMOS, canales: S.SEED_CANALES };

function leerCache() {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE) || "null");
    return { ...vacio, ...c, costos: { ...vacio.costos, ...c?.costos } };
  } catch { return vacio; }
}

async function pedir(url, opts) {
  const res = await fetch(url, opts);
  const json = await res.json();
  if (json && json.error) throw new Error(json.error);
  return json;
}
const post = (body) =>
  pedir(API_URL, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(body) });

async function leerTodo() {
  const claves = Object.keys(HOJAS);
  const listas = await Promise.all(claves.map((k) => pedir(`${API_URL}?sheet=${HOJAS[k]}`)));
  const data = { ...vacio };
  claves.forEach((k, i) => {
    const filas = Array.isArray(listas[i]) ? listas[i] : [];
    if (k === "costos") {
      data.costos = { ...S.SEED_COSTOS_FIJOS };
      data.costosIds = {};
      filas.forEach((r) => {
        const campo = COSTOS.find(([, re]) => re.test(r.concepto))?.[0];
        if (campo && r.valor !== "") { data.costos[campo] = Number(r.valor); data.costosIds[campo] = r.id; }
      });
      return;
    }
    if (k === "ventas" && filas.length) data.faltan = COLUMNAS_NUEVAS.filter((c) => !(c in filas[0]));
    data[k] = filas.map((fila) => {
      const x = { ...fila };
      (FECHAS[k] || []).forEach((f) => { if (f in x) x[f] = normFecha(x[f]); });
      return x;
    });
  });
  return data;
}

export function useStore(avisar) {
  const [data, setData] = useState(() => (DEMO ? demo : leerCache()));
  const [cargando, setCargando] = useState(() => !DEMO && !localStorage.getItem(CACHE));
  const [actualizando, setActualizando] = useState(false);
  const [errorCarga, setErrorCarga] = useState(false);
  const [pendientes, setPendientes] = useState(0);
  const cola = useRef(Promise.resolve()); // escrituras de a una para no pisarse en la planilla
  const version = useRef(0);
  const leyendo = useRef(false);

  const recargar = useCallback(async () => {
    if (DEMO || leyendo.current) return;
    leyendo.current = true;
    setActualizando(true);
    setErrorCarga(false);
    try {
      let nuevo, v;
      do {
        await cola.current;
        v = version.current;
        nuevo = await leerTodo();
      } while (v !== version.current); // hubo cambios mientras leía: vuelve a leer
      setData(nuevo);
    } catch (e) {
      console.error(e);
      setErrorCarga(true);
    } finally {
      leyendo.current = false;
      setActualizando(false);
      setCargando(false);
    }
  }, []);

  useEffect(() => { recargar(); }, [recargar]);

  // Copia de seguridad: se consulta una vez por día y el script copia solo si pasó una semana.
  const [copia, setCopia] = useState(() => { try { return JSON.parse(localStorage.getItem(COPIA)); } catch { return null; } });
  const hacerCopia = useCallback(async (forzar) => {
    const c = { ...(await post({ action: "backup", forzar })), revisado: isoDate() };
    localStorage.setItem(COPIA, JSON.stringify(c));
    setCopia(c);
  }, []);
  useEffect(() => {
    if (DEMO || cargando || copia?.revisado === isoDate()) return;
    const t = setTimeout(() => hacerCopia(false).catch(console.error), 4000);
    return () => clearTimeout(t);
  }, [cargando, copia, hacerCopia]);

  // Copia local para que la próxima apertura sea instantánea.
  useEffect(() => {
    if (DEMO || cargando || !data.productos.length) return;
    try { localStorage.setItem(CACHE, JSON.stringify(data)); } catch { /* sin espacio: se sigue sin copia */ }
  }, [data, cargando]);

  useEffect(() => {
    if (!pendientes) return;
    const frenar = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", frenar);
    return () => window.removeEventListener("beforeunload", frenar);
  }, [pendientes]);

  const enviar = useCallback((body) => {
    if (DEMO) return Promise.resolve();
    version.current += 1;
    setPendientes((n) => n + 1);
    const tarea = cola.current
      .then(() => post(body))
      .catch((e) => {
        console.error(e);
        avisar("Un cambio no se guardó en Google Sheets. Revisá la conexión y tocá Actualizar.", "error");
      })
      .finally(() => setPendientes((n) => n - 1));
    cola.current = tarea;
    return tarea;
  }, [avisar]);

  const add = useCallback((k, obj) => {
    setData((d) => ({ ...d, [k]: [obj, ...d[k]] }));
    return enviar({ sheet: HOJAS[k], action: "create", data: obj });
  }, [enviar]);

  const patch = useCallback((k, id, cambios) => {
    setData((d) => ({ ...d, [k]: d[k].map((x) => (x.id === id ? { ...x, ...cambios } : x)) }));
    return enviar({ sheet: HOJAS[k], action: "update", id, data: cambios });
  }, [enviar]);

  // lista = [{ id, ...cambios }]
  const patchVarios = useCallback((k, lista) => {
    const m = new Map(lista.map((x) => [x.id, x]));
    setData((d) => ({ ...d, [k]: d[k].map((x) => (m.has(x.id) ? { ...x, ...m.get(x.id) } : x)) }));
    return enviar({ sheet: HOJAS[k], action: "bulk_update", data: lista });
  }, [enviar]);

  const del = useCallback((k, id) => {
    setData((d) => ({ ...d, [k]: d[k].filter((x) => x.id !== id) }));
    return enviar({ sheet: HOJAS[k], action: "delete", id });
  }, [enviar]);

  const setCosto = useCallback((campo, valor) => {
    const actual = data.costosIds[campo];
    const id = actual || uid();
    setData((d) => ({ ...d, costos: { ...d.costos, [campo]: valor }, costosIds: { ...d.costosIds, [campo]: id } }));
    if (actual) return enviar({ sheet: "CostosFijos", action: "update", id, data: { valor } });
    return enviar({ sheet: "CostosFijos", action: "create", data: { id, concepto: COSTOS.find(([c]) => c === campo)[2], valor } });
  }, [enviar, data.costosIds]);

  const subirArchivo = useCallback(async (file) => {
    const dataUrl = await new Promise((ok, mal) => {
      const r = new FileReader();
      r.onload = () => ok(r.result);
      r.onerror = mal;
      r.readAsDataURL(file);
    });
    if (DEMO) return dataUrl;
    return (await post({ action: "upload_file", filename: file.name, dataUrl })).url || "";
  }, []);

  const productos = useMemo(() => prepararProductos(data.productos, data.costos), [data.productos, data.costos]);

  return { ...data, productos, copia, hacerCopia, patchVarios, cargando, actualizando, errorCarga, pendientes, recargar, add, patch, del, setCosto, subirArchivo, avisar };
}
