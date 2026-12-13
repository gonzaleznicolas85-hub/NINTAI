import React, { useEffect, useRef, useState } from "react";
import { X, Search, Minus, Plus, SlidersHorizontal, Upload, Lamp, Sprout, Box } from "lucide-react";
import { money, urlImagen } from "./lib.js";

export function Head({ title, sub, children }) {
  return (
    <header className="head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="head-actions no-print">{children}</div>}
    </header>
  );
}

export function Foto({ p }) {
  const [falla, setFalla] = useState(false);
  const Icono = /l[aá]mpara/i.test(p.categoria) ? Lamp : /maceta/i.test(p.categoria) ? Sprout : Box;
  return (
    <span className="thumb">
      {p.imagenUrl && !falla
        ? <img src={urlImagen(p.imagenUrl)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFalla(true)} />
        : <Icono size={26} strokeWidth={1.5} aria-hidden />}
    </span>
  );
}

export function Btn({ kind = "ghost", size, className = "", ...props }) {
  return <button type="button" className={`btn btn-${kind} ${size ? "btn-" + size : ""} ${className}`} {...props} />;
}

export function Field({ label, hint, wide, children }) {
  return (
    <label className={`field ${wide ? "wide" : ""}`}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

// Campo numérico que abre el teclado de números en el celular.
export function Num({ value, onChange, ...props }) {
  return <input type="number" inputMode="decimal" min="0" step="any" value={value} onChange={(e) => onChange(e.target.value)} onFocus={(e) => e.target.select()} {...props} />;
}

export function Select({ value, onChange, options, ...props }) {
  const lista = value && !options.includes(value) ? [value, ...options] : options;
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} {...props}>
      {lista.map((o) => <option key={o}>{o}</option>)}
    </select>
  );
}

export function Seg({ options, value, onChange }) {
  return (
    <div className="seg no-print">
      {options.map(([id, label]) => (
        <button type="button" aria-pressed={value === id} key={id} className={value === id ? "on" : ""} onClick={() => onChange(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function Chips({ options, value, onChange, label }) {
  const toggle = (o) => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o]);
  return (
    <div className="chips">
      {label && <span className="chips-label">{label}</span>}
      {options.map((o) => (
        <button type="button" key={o} aria-pressed={value.includes(o)} className={`chip ${value.includes(o) ? "on" : ""}`} onClick={() => toggle(o)}>
          {o}
        </button>
      ))}
    </div>
  );
}

// Buscador + filtros apilables plegables. grupos: [{ label, options, value, onChange }]
export function Filtros({ q, onQ, placeholder, grupos = [] }) {
  const [abierto, setAbierto] = useState(false);
  const activos = grupos.reduce((a, g) => a + g.value.length, 0);
  return (
    <div className="filtros">
      <div className="filtros-bar">
        {onQ && (
          <div className="search">
            <Search size={16} aria-hidden />
            <input type="search" aria-label={placeholder} placeholder={placeholder} value={q} onChange={(e) => onQ(e.target.value)} />
          </div>
        )}
        {grupos.length > 0 && (
          <Btn onClick={() => setAbierto(!abierto)} aria-expanded={abierto}>
            <SlidersHorizontal size={15} /> Filtros{activos ? ` (${activos})` : ""}
          </Btn>
        )}
      </div>
      {abierto && (
        <div className="filtros-panel">
          {grupos.map((g) => <Chips key={g.label} {...g} />)}
          {activos > 0 && (
            <Btn size="sm" onClick={() => grupos.forEach((g) => g.onChange([]))}>
              <X size={13} /> Limpiar filtros
            </Btn>
          )}
        </div>
      )}
    </div>
  );
}

// Panel que sube desde abajo en el celular y se centra en escritorio.
export function Sheet({ title, onClose, children, footer }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <div className="sheet-back" onClick={onClose} />
      <div className="sheet-box">
        <div className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="icon" onClick={onClose} aria-label="Cerrar"><X size={20} /></button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </dialog>
  );
}

// Borrar pide un segundo toque, para evitar accidentes en el celular.
export function BtnBorrar({ onConfirm, children = "Eliminar", ...props }) {
  const [seguro, setSeguro] = useState(false);
  useEffect(() => {
    if (!seguro) return;
    const t = setTimeout(() => setSeguro(false), 3500);
    return () => clearTimeout(t);
  }, [seguro]);
  return (
    <Btn kind={seguro ? "accent" : "danger"} onClick={() => (seguro ? onConfirm() : setSeguro(true))} {...props}>
      {seguro ? "Tocá de nuevo para borrar" : children}
    </Btn>
  );
}

export function Subir({ onFile, accept, children }) {
  const [subiendo, setSubiendo] = useState(false);
  return (
    <label className="btn btn-ghost" aria-disabled={subiendo}>
      <Upload size={15} /> {subiendo ? "Subiendo…" : children}
      <input
        type="file" accept={accept} hidden disabled={subiendo}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setSubiendo(true);
          try { await onFile(f); } finally { setSubiendo(false); }
        }}
      />
    </label>
  );
}

export function Stepper({ value, onChange, min = 1 }) {
  return (
    <div className="stepper">
      <button type="button" aria-label="Restar" onClick={() => onChange(Math.max(min, value - 1))}><Minus size={15} /></button>
      <b>{value}</b>
      <button type="button" aria-label="Sumar" onClick={() => onChange(value + 1)}><Plus size={15} /></button>
    </div>
  );
}

export function Kpi({ label, value, sub, tone = "", onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag className="card kpi" onClick={onClick} type={onClick ? "button" : undefined}>
      <span>{label}</span>
      <strong className={tone}>{value}</strong>
      {sub && <small>{sub}</small>}
    </Tag>
  );
}

export function Empty({ children, action }) {
  return <div className="empty"><p>{children}</p>{action}</div>;
}

export function Pago({ total, pagado }) {
  const pct = total > 0 ? Math.min(100, (pagado / total) * 100) : 100;
  return (
    <div className="pago">
      <div className="bar"><i style={{ width: `${pct}%` }} /></div>
      <small className={pct >= 100 ? "ok" : ""}>{pct >= 100 ? "Cobrado" : pagado > 0 ? `Falta ${money(total - pagado)}` : "Sin cobrar"}</small>
    </div>
  );
}
