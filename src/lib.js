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

/* ---- productos: combos, material y arreglos ---- */
export const MATERIALES = ["PLA", "PETG"];
export const materialDe = (x) => (/petg/i.test(x?.material || "") ? "PETG" : "PLA");
export const precioKilo = (cf, material) => Number(cf[material.toLowerCase()]) || 0;
export const partesDe = (p) => parseJSON(p.partes);

// La planilla convirtió algunos números en fechas ("2.6" quedó como 2 de junio): acá se recuperan.
const esFecha = (x) => typeof x === "string" && /^\d{4}-\d\d-\d\dT/.test(x);
function reparar(p, cf) {
  const x = { ...p, pesoGramos: Number(p.pesoGramos) || 0 };
  if (esFecha(p.horasImpresion)) {
    const [, m, d] = p.horasImpresion.slice(0, 10).split("-").map(Number);
    const segunLuz = (Number(p.costoLuz) || 0) / (costoHora(cf) || 1);
    x.horasImpresion = [Number(`${d}.${m}`), Number(`${d}.0${m}`)].sort((a, b) => Math.abs(a - segunLuz) - Math.abs(b - segunLuz))[0];
  }
  if (esFecha(p.margen) || Number(p.margen) > 10) {
    const costo = Number(p.costoFinal) || 0;
    x.margen = costo ? Math.round((Number(p.precioVenta) / costo - 1) * 100) / 100 : 0.5;
  }
  return x;
}

// El costo, el peso y las horas de un combo salen siempre de sus partes.
export function prepararProductos(lista, cf) {
  const base = lista.map((p) => reparar(p, cf));
  const porId = new Map(base.map((p) => [p.id, p]));
  return base.map((p) => {
    const partes = partesDe(p).map((x) => ({ p: porId.get(x.id), n: Number(x.cantidad) || 1 })).filter((x) => x.p);
    if (!partes.length) return p;
    const suma = (k) => partes.reduce((a, x) => a + (Number(x.p[k]) || 0) * x.n, 0);
    const packaging = Number(p.packaging) || 0;
    const costoFinal = suma("costoFinal") - suma("packaging") + packaging;
    return {
      ...p, packaging, costoFinal, ganancia: (Number(p.precioVenta) || 0) - costoFinal,
      pesoGramos: suma("pesoGramos"), horasImpresion: suma("horasImpresion"), costoFilamento: suma("costoFilamento"),
      costoLuz: suma("costoLuz"), manoObra: suma("manoObra"), insumos: suma("insumos"),
      detalle: partes.map((x) => `${x.n > 1 ? `${x.n}× ` : ""}${[x.p.nombre, x.p.variante !== "Única" && x.p.variante].filter(Boolean).join(" ")}`).join(" + "),
    };
  });
}

// Gramos que lleva una unidad, por material: { PLA: 120 }
export function gramosDe(p, productos) {
  const g = {};
  const sumar = (x, n) => { if (Number(x.pesoGramos) > 0) g[materialDe(x)] = (g[materialDe(x)] || 0) + x.pesoGramos * n; };
  const partes = partesDe(p);
  if (!partes.length) sumar(p, 1);
  partes.forEach((x) => { const q = productos.find((y) => y.id === x.id); if (q) sumar(q, Number(x.cantidad) || 1); });
  return g;
}

/* ---- filamento y tiempos. Sirven para un pedido o para un ítem de cotización ---- */
export function gramosPedido(v, productos) {
  const p = v.productoId && productos.find((x) => x.id === v.productoId);
  const unidad = p ? gramosDe(p, productos) : Number(v.gramos) > 0 ? { [materialDe(v)]: Number(v.gramos) } : {};
  return Object.entries(unidad).map(([material, g]) => ({ material, gramos: Math.round(g * (Number(v.cantidad) || 1) * 10) / 10 }));
}
export function horasPedido(v, productos) {
  const p = v.productoId && productos.find((x) => x.id === v.productoId);
  return (Number(p ? p.horasImpresion : v.horas) || 0) * (Number(v.cantidad) || 1);
}

// "Tulipa blanca" encuentra el filamento "Blanco": ignora acentos, mayúsculas y género.
const raiz = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[oa]s?(?=\s|,|$)/g, "").trim();
export const filamentosPara = (texto, material, insumos) => {
  const t = raiz(texto);
  return insumos.filter((i) => materialDe(i) === material && raiz(i.color) && t.includes(raiz(i.color)));
};

// ¿Alcanza el filamento para esta cotización? Descuenta lo que ya piden los pedidos sin empezar.
export function revisarMaterial(items, s) {
  const grupos = new Map();
  let sinColor = 0;
  items.forEach((it) => gramosPedido(it, s.productos).forEach(({ material, gramos }) => {
    if (!raiz(it.color)) { sinColor += gramos; return; }
    const k = material + raiz(it.color);
    const g = grupos.get(k) || { material, color: it.color.trim(), gramos: 0 };
    g.gramos += gramos;
    grupos.set(k, g);
  }));
  const reservado = (color, material) => s.ventas
    .filter((v) => v.estado === "Ingresado" && !v.filamento && raiz(coloresDe(v)).includes(raiz(color)))
    .reduce((a, v) => a + (gramosPedido(v, s.productos).find((x) => x.material === material)?.gramos || 0), 0);
  const lista = [...grupos.values()].map((g) => {
    const rollos = filamentosPara(g.color, g.material, s.insumos);
    const stock = new Map();
    rollos.forEach((i) => stock.set(i.color, (stock.get(i.color) || 0) + Math.max(0, Number(i.stockRestante) || 0)));
    const colores = [...stock].map(([color, n]) => ({ color, libre: Math.max(0, Math.round(n - reservado(color, g.material))) }));
    const libre = colores.reduce((a, c) => a + c.libre, 0);
    const repartido = colores.length === 1 && !rollos.some((i) => Number(i.stockRestante) >= g.gramos); // alcanza, pero sumando rollos
    return { ...g, gramos: Math.round(g.gramos), colores, repartido, alcanza: colores.length > 0 && colores.every((c) => c.libre > 0) && libre >= g.gramos };
  });
  return { lista, sinColor: Math.round(sinColor) };
}

// Fecha realista: horas en cola + las de este pedido, a las horas por día que imprimís, más un día de terminación.
export function sugerirEntrega(items, s) {
  const cola = s.ventas.filter((v) => v.estado === "Ingresado" || v.estado === "En preparación");
  const sumar = (l) => l.reduce((a, x) => a + horasPedido(x, s.productos), 0);
  const enCola = sumar(cola), propias = sumar(items);
  const dias = Math.ceil((enCola + propias) / (Number(s.costos.horasDia) || 12)) + 1;
  return { fecha: addDays(isoDate(), dias), enCola, propias, sinHoras: cola.filter((v) => !horasPedido(v, s.productos)).length };
}

/* ---- precios según el valor del filamento ----
   modo: "margen" mantiene tu % de ganancia, "costo" suma solo lo que cambió el costo, "no" deja los precios. */
export function recalcularPrecios(productos, kilo, modo, categorias) {
  return productos.map((p) => {
    const gramos = Object.entries(gramosDe(p, productos));
    if (!gramos.length) return null;
    if (gramos.some(([m]) => !kilo[m])) return { p, falta: true };
    const filamento = gramos.reduce((a, [m, g]) => a + (g * kilo[m]) / 1000, 0);
    const antes = Number(p.costoFilamento) || 0;
    const costo = (Number(p.costoFinal) || 0) + filamento - antes;
    const actual = Number(p.precioVenta) || 0;
    // Si el filamento figuraba en $0 era un dato sin cargar: se corrige el costo, pero el precio no se toca.
    const partes = partesDe(p).map((x) => ({ q: productos.find((y) => y.id === x.id), n: Number(x.cantidad) || 1 })).filter((x) => x.q);
    const sinCargar = (q, n) => (Number(q.costoFilamento) ? 0 : ((q.pesoGramos || 0) * kilo[materialDe(q)] * n) / 1000);
    const corregido = partes.length ? partes.reduce((a, x) => a + sinCargar(x.q, x.n), 0) : sinCargar(p, 1);
    const cambio = filamento - antes - corregido;
    let precio = actual;
    if (modo !== "no" && Math.abs(cambio) >= 1 && (!categorias.length || categorias.includes(p.categoria)))
      precio = redondear(modo === "margen" ? (actual * costo) / (costo - cambio) : actual + cambio);
    return { p, costo, costoFilamento: filamento, precio, actual, cambia: Math.abs(filamento - antes) >= 1 || precio !== actual };
  }).filter(Boolean);
}

/* ---- presupuestos ---- */
export const itemsDe = (p) => parseJSON(p.items);
export const subtotalItem = (it) => (Number(it.cantidad) || 0) * (Number(it.precioUnitario) || 0);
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
    ...items.map((it) => `• ${it.cantidad}x ${it.nombre}${it.color ? ` (${it.color})` : ""} — ${money(subtotalItem(it))}${it.detalle ? `\n   Incluye: ${it.detalle}` : ""}`),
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
// lh3 permite además usar la foto dentro de la imagen del presupuesto.
export const urlImagen = (u) => {
  const id = /drive\.google\.com/.test(u || "") && (u.match(/\/d\/([\w-]+)/) || u.match(/[?&]id=([\w-]+)/));
  return id ? `https://lh3.googleusercontent.com/d/${id[1]}=w1000` : u;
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
