# Nintai — Sistema de gestión

App web para el taller de decoración impresa en 3D **Nintai**: facturación,
ventas, productos, ingresos y gastos, gastos recurrentes, reportes y
presupuestos. Backend en Google Sheets (opcional; funciona en modo demo sin él).

## Probar en tu computadora

```bash
npm install
npm run dev
```

Abrí la URL que te muestra la terminal (por defecto `http://localhost:5173`).

## Publicar gratis (elegí uno)

### Opción A — Vercel
1. Subí esta carpeta a un repositorio de GitHub (o usá `vercel` CLI directo desde acá).
2. Entrá a [vercel.com](https://vercel.com) → **Add New Project** → importá el repo.
3. Vercel detecta Vite automáticamente (Build Command: `npm run build`, Output: `dist`). Deploy.
4. Te da una URL tipo `nintai.vercel.app`.

CLI directa, sin GitHub:
```bash
npm install -g vercel
vercel --prod
```

### Opción B — Netlify
1. Subí la carpeta a GitHub, o arrastrá la carpeta `dist` (después de correr `npm run build`)
   directamente a [app.netlify.com/drop](https://app.netlify.com/drop).
2. Si conectás el repo: Build command `npm run build`, Publish directory `dist`.

## Conectar el backend real (Google Sheets)

1. Adentro de la carpeta `backend-google-sheets/` está `Código.js`.
2. Creá una Google Sheet nueva → Extensiones → Apps Script → pegá todo `Código.js`.
3. Ejecutá la función `setup` una vez (crea todas las hojas y encabezados).
4. Implementar → Nueva implementación → Aplicación web → Ejecutar como "Yo",
   acceso "Cualquier usuario". Copiá la URL `/exec`.
5. Pegá esa URL en `src/config.js`.

Desde ese momento cada venta, gasto, producto o presupuesto que cargues en la
web se guarda en tu planilla de Google Sheets.

## Estructura del proyecto

```
src/
  NintaiApp.jsx     ← navegación y estructura general
  config.js         ← URL del Apps Script (tu Google Sheet)
  data.js           ← lectura y escritura en la planilla, copia local
  lib.js            ← cálculos, fechas, textos de WhatsApp
  ui.jsx            ← botones, ventanas, filtros y demás piezas comunes
  index.css         ← estilos
  views/            ← una pantalla (o grupo) por archivo
  seeds.js          ← datos de ejemplo del modo demo
```

Para probar sin tocar la planilla, agregá `?demo` a la URL.

## Actualizar el Apps Script

El código vive en `backend-google-sheets/` y se publica con [clasp](https://github.com/google/clasp).
Se usa la cuenta dueña de la planilla: si publica otra, la web deja de tener acceso a los datos.

```bash
npm install -g @google/clasp
clasp --user nintai login                # una sola vez, con la cuenta dueña
cd backend-google-sheets
clasp --user nintai push
clasp --user nintai update-deployment <ID que figura en src/config.js>
```

Actualizar esa misma implementación mantiene la dirección. Para volver atrás, sumale `-V 4` (o la versión que quieras).

Para guardar un campo nuevo, agregalo a `SHEETS` en `Código.js`: la columna se crea sola
al final de la hoja.

## Datos precargados

`src/seeds.js` trae datos de ejemplo que solo se ven en el modo demo.
