import { API_URL } from "../../src/config.js";
import { prepararProductos } from "../../src/lib.js";

// Intermediario del catálogo público: lee la planilla y entrega SOLO estos campos.
// Nunca devolver costos, ventas ni la dirección del script.
const PUBLICOS = [
  "id", "categoria", "nombre", "variante", "precioVenta", "tagline", "descripcion", "medidas", "luz", "alimentacion",
  "coloresDisponibles", "imagenUrl", "detalle",
];

// "deco" y "Deco " son la misma categoría; un producto llamado "-" se muestra con el nombre de su categoría.
function presentar(p) {
  const c = String(p.categoria || "Otros").trim();
  const categoria = c[0].toUpperCase() + c.slice(1);
  const nombre = String(p.nombre || "").replace(/^[\s-]+$/, "").trim() || categoria;
  return { ...p, categoria, nombre, variante: String(p.variante || "").trim() };
}

async function leer(hoja) {
  const filas = await (await fetch(`${API_URL}?sheet=${hoja}`)).json();
  if (!Array.isArray(filas)) throw new Error("Respuesta inesperada de la planilla");
  return filas;
}

export default async () => {
  try {
    const [filas, costos] = await Promise.all([leer("Productos"), leer("CostosFijos")]);
    const productos = prepararProductos(filas, {})
      .filter((p) => !p.oculto && Number(p.precioVenta) > 0)
      .map(presentar)
      .map((p) => Object.fromEntries(PUBLICOS.map((k) => [k, p[k] ?? ""])));
    const whatsapp = String(costos.find((c) => /whatsapp/i.test(c.concepto))?.valor || "");
    return Response.json({ productos, whatsapp }, {
      headers: {
        "Cache-Control": "public, max-age=60",
        "Netlify-CDN-Cache-Control": "public, durable, s-maxage=300, stale-while-revalidate=604800",
      },
    });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "No disponible" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
};

export const config = { path: "/api/catalogo" };
