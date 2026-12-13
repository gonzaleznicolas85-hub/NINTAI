import React, { useEffect, useState } from "react";
import { Download, Share2 } from "lucide-react";
import { Btn, Sheet } from "../ui.jsx";
import { fmtDate, money, redondear, subtotalItem, totales, urlImagen } from "../lib.js";

const W = 1080, M = 72;
const INK = "#1f2420", SOFT = "#5d6459", LINEA = "#ddd7c5", HANKO = "#a8461f";

const cargar = (src) => new Promise((ok) => {
  if (!src) return ok(null);
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.referrerPolicy = "no-referrer";
  img.onload = () => ok(img);
  img.onerror = () => ok(null); // sin foto, la tarjeta se arma igual
  setTimeout(() => ok(null), 6000);
  img.src = src;
});

function renglones(c, texto, ancho) {
  const out = [];
  let linea = "";
  String(texto).split(/\s+/).forEach((p) => {
    const t = linea ? `${linea} ${p}` : p;
    if (linea && c.measureText(t).width > ancho) { out.push(linea); linea = p; } else linea = t;
  });
  return linea ? [...out, linea] : out;
}

async function dibujar(p, productos) {
  const serif = (px) => `700 ${px}px Fraunces, Georgia, serif`;
  const sans = (px, peso = 400) => `${peso} ${px}px Inter, system-ui, sans-serif`;
  const [logo, fotos] = await Promise.all([
    cargar("/icono.png"),
    Promise.all(p.items.map((it) => cargar(urlImagen(productos.find((x) => x.id === it.productoId)?.imagenUrl)))),
    ...[serif(40), sans(30), sans(30, 600)].map((f) => document.fonts.load(f).catch(() => {})),
  ]);
  const cv = document.createElement("canvas");
  let c = cv.getContext("2d");
  const conFotos = fotos.some(Boolean);
  const x0 = conFotos ? M + 164 : M;
  const anchoTexto = W - M - 230 - x0;
  const filas = p.items.map((it, i) => {
    c.font = sans(33, 600);
    const nombre = renglones(c, `${it.cantidad > 1 ? `${it.cantidad} × ` : ""}${it.nombre}`, anchoTexto);
    c.font = sans(27);
    const extra = [it.color && `Color: ${it.color}`, it.detalle && `Incluye: ${it.detalle}`].filter(Boolean).flatMap((t) => renglones(c, t, anchoTexto));
    return { it, foto: fotos[i], nombre, extra, alto: Math.max(conFotos ? 176 : 92, nombre.length * 42 + extra.length * 36 + 44) };
  });
  const { subtotal } = totales(p.items);
  const sena = Number(p.items[0]?.sena) || 0;
  const desc = subtotal - p.total;
  const pie = [
    sena ? `Seña para empezar (${sena}%): ${money(redondear((p.total * sena) / 100))}` : "",
    p.validoHasta ? `Válido hasta el ${fmtDate(p.validoHasta)}` : "",
  ].filter(Boolean);
  const H = 300 + filas.reduce((a, f) => a + f.alto, 0) + (desc > 0 ? 100 : 0) + 130 + pie.length * 42 + 130;

  cv.width = W;
  cv.height = H;
  c = cv.getContext("2d");
  const texto = (t, x, y, font, color = INK, align = "left") => { c.font = font; c.fillStyle = color; c.textAlign = align; c.fillText(t, x, y); };
  const raya = (y) => { c.fillStyle = LINEA; c.fillRect(M, y, W - 2 * M, 2); };
  c.fillStyle = "#f4f1e8";
  c.fillRect(0, 0, W, H);
  if (logo) c.drawImage(logo, M, 64, 96, 96);
  texto("Nintai", M + 120, 112, serif(50));
  texto("Design House", M + 122, 150, sans(25), SOFT);
  texto(fmtDate(p.fecha), W - M, 112, sans(27), SOFT, "right");
  c.font = serif(44);
  let titulo = `Presupuesto para ${p.cliente}`;
  if (c.measureText(titulo).width > W - 2 * M) {
    while (c.measureText(`${titulo}…`).width > W - 2 * M) titulo = titulo.slice(0, -1);
    titulo += "…";
  }
  texto(titulo, M, 262, serif(44));
  let y = 300;
  raya(y);
  filas.forEach(({ it, foto, nombre, extra, alto }) => {
    if (conFotos) {
      c.save();
      c.beginPath();
      if (c.roundRect) c.roundRect(M, y + 20, 136, 136, 18); else c.rect(M, y + 20, 136, 136);
      c.fillStyle = "#e9e4d5";
      c.fill();
      if (foto) {
        c.clip();
        const lado = Math.min(foto.width, foto.height);
        c.drawImage(foto, (foto.width - lado) / 2, (foto.height - lado) / 2, lado, lado, M, y + 20, 136, 136);
      }
      c.restore();
    }
    let ty = y + 58;
    nombre.forEach((l) => { texto(l, x0, ty, sans(33, 600)); ty += 42; });
    extra.forEach((l) => { texto(l, x0, ty, sans(27), SOFT); ty += 36; });
    texto(money(subtotalItem(it)), W - M, y + 58, sans(33, 600), INK, "right");
    y += alto;
    raya(y);
  });
  if (desc > 0) {
    texto("Subtotal", M, y + 46, sans(28), SOFT);
    texto(money(subtotal), W - M, y + 46, sans(28), SOFT, "right");
    texto("Descuento", M, y + 88, sans(28), SOFT);
    texto(`−${money(desc)}`, W - M, y + 88, sans(28), SOFT, "right");
    y += 100;
  }
  texto("Total", M, y + 88, serif(46));
  texto(money(p.total), W - M, y + 90, serif(66), HANKO, "right");
  y += 130;
  pie.forEach((l) => { texto(l, M, y + 34, sans(28), SOFT); y += 42; });
  texto("¡Gracias por elegirnos!  ·  @design.nintai", W / 2, H - 50, sans(27, 600), SOFT, "center");
  return new Promise((ok, mal) => cv.toBlob((x) => (x ? ok(x) : mal(new Error("sin imagen"))), "image/png"));
}

export default function ImagenPresupuesto({ s, p, onClose }) {
  const [img, setImg] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let url;
    let vivo = true;
    dibujar(p, s.productos).then((blob) => {
      if (!vivo) return;
      url = URL.createObjectURL(blob);
      const nombre = `Presupuesto Nintai - ${p.cliente.replace(/[^\p{L}\p{N} ]/gu, "")}.png`;
      setImg({ url, nombre, file: new File([blob], nombre, { type: "image/png" }) });
    }).catch((e) => { console.error(e); if (vivo) setError(true); });
    return () => { vivo = false; if (url) URL.revokeObjectURL(url); };
  }, [p]); // eslint-disable-line react-hooks/exhaustive-deps
  const puede = img && navigator.canShare?.({ files: [img.file] });
  const compartir = () => navigator.share({ files: [img.file] }).catch((e) => {
    if (e.name !== "AbortError") s.avisar("No se pudo compartir. Probá descargarla.", "error");
  });
  return (
    <Sheet title="Presupuesto en imagen" onClose={onClose} footer={img && <>
      {puede && <Btn kind="wa" onClick={compartir}><Share2 size={16} /> Compartir</Btn>}
      <a className={`btn ${puede ? "btn-ghost" : "btn-primary"}`} href={img.url} download={img.nombre}><Download size={16} /> Descargar</a>
    </>}>
      {img ? <img src={img.url} alt={`Presupuesto para ${p.cliente} por ${money(p.total)}`} style={{ width: "100%", borderRadius: 12, border: "1px solid var(--line)" }} />
        : error ? <p className="bad">No se pudo armar la imagen. Usá el texto por WhatsApp.</p>
        : <div className="loading" style={{ minHeight: 240 }}><div className="spinner" /><p>Armando la imagen…</p></div>}
      {img && <p className="small muted">{puede ? "Tocá Compartir y elegí WhatsApp." : "Descargala y adjuntala en el chat."}</p>}
    </Sheet>
  );
}
