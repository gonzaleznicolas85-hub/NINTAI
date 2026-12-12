export const ESTADOS_VENTA = ["Ingresado", "En preparación", "Completado", "Entregado", "Finalizado"];
export const ESTADOS_COMPLETOS = ["Entregado", "Finalizado"];
export const METODOS_PAGO = ["Transferencia", "Efectivo", "Mercado Pago"];
export const CATEGORIAS_GASTO = ["Insumos", "Filamento", "Herramientas", "Envíos", "Marketing", "Otro"];
export const TIPOS_GASTO = ["Variable", "Fijo"];
export const UMBRAL_STOCK_BAJO = 100; // gramos

export const money = (n) =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(Number(n) || 0);

// Las fechas se manejan como texto YYYY-MM-DD en hora local (new Date("YYYY-MM-DD") corre un día).
export const isoDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const normFecha = (s) => (typeof s === "string" && s.length > 10 ? s.slice(0, 10) : s || "");
const parseDate = (s) => {
  const [y, m, d] = String(s || "").slice(0, 10).split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
};
export const addDays = (s, n) => {
  const d = parseDate(s) || new Date();
  d.setDate(d.getDate() + n);
  return isoDate(d);
};
export const addPeriodo = (s, frecuencia) => {
  if (frecuencia === "Semanal") return addDays(s, 7);
  const d = parseDate(s) || new Date();
  const dia = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + (frecuencia === "Anual" ? 12 : 1));
  const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(dia, ultimo)); // 31/01 + 1 mes = 28/02
  return isoDate(d);
};
export const diasHasta = (s) => {
  const d = parseDate(s);
  return d ? Math.round((d - parseDate(isoDate())) / 86400000) : null;
};
export const fmtDate = (s) => {
  const d = parseDate(s);
  return d ? d.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "2-digit" }) : s || "—";
};
export const fmtDia = (s) => {
  const n = diasHasta(s);
  if (n === null) return "";
  if (n === 0) return "hoy";
  if (n === 1) return "mañana";
  if (n === -1) return "ayer";
  return n > 0 ? `en ${n} días` : `hace ${-n} días`;
};

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const porFechaDesc = (a, b) => String(b.fecha || "").localeCompare(String(a.fecha || ""));
export const parseJSON = (s) => {
  try { return s ? JSON.parse(s) : []; } catch { return []; }
};
export const incluye = (q, ...campos) => campos.join(" ").toLowerCase().includes(q.trim().toLowerCase());

/* ---- ventas ---- */
export const sumPagos = (v) => parseJSON(v.pagos).reduce((a, p) => a + Number(p.monto || 0), 0);
// Una venta Finalizada se considera cobrada en su totalidad.
export const pagadoDe = (v) => (v.estado === "Finalizado" ? Number(v.total) || 0 : sumPagos(v));
export const saldoDe = (v) => Math.max((Number(v.total) || 0) - pagadoDe(v), 0);
export const siguienteEstado = (e) => ESTADOS_VENTA[ESTADOS_VENTA.indexOf(e) + 1] || null;
export const coloresDe = (v) =>
  v.colorTulipa || v.colorBase
    ? [v.colorTulipa && `Tulipa ${v.colorTulipa}`, v.colorBase && `Base ${v.colorBase}`].filter(Boolean).join(" · ")
    : v.color || "";

/* ---- precios ---- */
export const nombreProducto = (p) => [p.categoria, p.nombre, p.variante].filter(Boolean).join(" ");
export const redondear = (n) => Math.round((Number(n) || 0) / 100) * 100;
export const precioCanal = (base, mult) => {
  const m = Number(mult) || 1;
  return m === 1 ? Number(base) || 0 : redondear((Number(base) || 0) * m);
};
export const costoHora = (cf) =>
  (Number(cf.costoEquipo) || 0) / (Number(cf.vidaUtilHs) || 1) +
  ((Number(cf.consumoW) || 0) / 1000) * (Number(cf.precioKwh) || 0);
export function calcularCosto({ gramos, costoGramo, horas, manoObra, insumos, packaging, margen }, cf) {
  const costoFilamento = (Number(gramos) || 0) * (Number(costoGramo) || 0);
  const costoLuz = (Number(horas) || 0) * costoHora(cf);
  const costoFinal = costoFilamento + costoLuz + (Number(manoObra) || 0) + (Number(insumos) || 0) + (Number(packaging) || 0);
  const precio = redondear(costoFinal * (1 + (Number(margen) || 0)));
  return { costoFilamento, costoLuz, costoFinal, precio, ganancia: precio - costoFinal };
}

/* ---- presupuestos ---- */
export const itemsDe = (p) => parseJSON(p.items);
const subtotalItem = (it) => (Number(it.cantidad) || 0) * (Number(it.precioUnitario) || 0);
export function totales(items, descuento = 0) {
  const subtotal = items.reduce((a, it) => a + subtotalItem(it), 0);
  const total = Math.round(subtotal * (1 - (Number(descuento) || 0) / 100));
  return { subtotal, total, ahorro: subtotal - total };
}
// Reparte el descuento entre los ítems; el último absorbe el redondeo para que la suma dé exacta.
export function repartirTotal(items, total) {
  const bruto = items.reduce((a, it) => a + subtotalItem(it), 0);
  let resto = total;
  return items.map((it, i) => {
    const t = i === items.length - 1 ? resto : Math.round(bruto ? (subtotalItem(it) * total) / bruto : 0);
    resto -= t;
    return t;
  });
}

export function textoPresupuesto({ cliente, items, total, validoHasta }) {
  const { subtotal } = totales(items);
  const sena = Number(items[0]?.sena) || 0;
  return [
    `¡Hola${cliente ? " " + cliente : ""}! Te paso el presupuesto de Nintai 忍`,
    "",
    ...items.map((it) => `• ${it.cantidad}x ${it.nombre}${it.color ? ` (${it.color})` : ""} — ${money(subtotalItem(it))}`),
    "",
    subtotal > total ? `Descuento: -${money(subtotal - total)}` : null,
    `*Total: ${money(total)}*`,
    sena ? `Seña para empezar (${sena}%): ${money(redondear((total * sena) / 100))}` : null,
    validoHasta ? `Válido hasta el ${fmtDate(validoHasta)}.` : null,
    "",
    "¡Gracias por elegirnos!",
  ].filter((l) => l !== null).join("\n");
}

/* ---- WhatsApp y portapapeles ---- */
export function abrirWhatsapp(telefono, texto) {
  let n = String(telefono || "").replace(/\D/g, "").replace(/^0/, "");
  if (n.length === 10) n = "549" + n; // celular argentino sin código de país
  const t = encodeURIComponent(texto);
  window.open(n ? `https://wa.me/${n}?text=${t}` : `https://api.whatsapp.com/send?text=${t}`, "_blank", "noopener");
}
export async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); return true; } catch { return false; }
}

// Los links de Drive abren un visor, no la imagen: se pasan a su versión miniatura para poder mostrarla.
export const urlImagen = (u) => {
  const id = /drive\.google\.com/.test(u || "") && (u.match(/\/d\/([\w-]+)/) || u.match(/[?&]id=([\w-]+)/));
  return id ? `https://drive.google.com/thumbnail?id=${id[1]}&sz=w1000` : u;
};

/* ---- clientes: se arman solos a partir de ventas y presupuestos ---- */
export function clientesDe(ventas, presupuestos) {
  const mapa = new Map();
  const get = (nombre) => {
    const k = String(nombre || "").trim().toLowerCase();
    if (!k) return null;
    if (!mapa.has(k)) mapa.set(k, { id: k, nombre: String(nombre).trim(), telefono: "", ventas: [], presupuestos: [], total: 0, saldo: 0, ultima: "" });
    return mapa.get(k);
  };
  [...ventas].sort(porFechaDesc).forEach((v) => {
    const c = get(v.cliente);
    if (!c) return;
    c.ventas.push(v);
    c.total += Number(v.total) || 0;
    c.saldo += saldoDe(v);
    c.telefono ||= String(v.telefono || "");
    c.ultima ||= v.fecha;
  });
  [...presupuestos].sort(porFechaDesc).forEach((p) => {
    const c = get(p.cliente);
    if (!c) return;
    c.presupuestos.push(p);
    c.telefono ||= String(p.telefono || "");
    if (String(p.fecha) > String(c.ultima)) c.ultima = p.fecha;
  });
  return [...mapa.values()].sort((a, b) => String(b.ultima).localeCompare(String(a.ultima)));
}
