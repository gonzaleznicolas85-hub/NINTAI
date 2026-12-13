/**
 * NINTAI · Backend en Google Apps Script
 * -----------------------------------------------------------------------
 * Convierte una Google Sheet en un mini-backend REST para la app web.
 *
 * INSTALACIÓN
 * 1. Andá a https://sheets.google.com y creá una planilla nueva (o usá una existente).
 * 2. Extensiones > Apps Script.
 * 3. Borrá el contenido de Código.gs y pegá TODO este archivo.
 * 4. Ejecutá una vez la función `setup` (menú Ejecutar > setup). Te va a pedir
 *    permisos: aceptalos (ahora incluye acceso a Drive, para guardar comprobantes).
 *    Esto crea todas las hojas con sus encabezados.
 * 5. Implementar > Nueva implementación > tipo "Aplicación web".
 *      - Ejecutar como: Yo
 *      - Quién tiene acceso: Cualquier usuario
 * 6. Copiá la URL que te da ("Web app URL") y pegala en el código del frontend
 *    (constante API_URL en src/config.js).
 *
 * PARA ACTUALIZARLO
 *   Desde la carpeta backend-google-sheets del repo, con clasp: ver README.
 *   Para guardar un campo nuevo alcanza con sumarlo a SHEETS: la columna se crea
 *   sola al final de la hoja, sin tocar los datos que ya están.
 *
 * ENDPOINTS
 *   GET  ?sheet=Ventas                          -> lista todas las filas como JSON
 *   GET  ?sheet=Ventas&id=123                   -> una fila puntual
 *   POST { sheet, action:"create", data }       -> agrega una fila, devuelve la fila con id
 *   POST { sheet, action:"update", id, data }   -> actualiza una fila por id
 *   POST { sheet, action:"delete", id }         -> borra una fila por id
 *   POST { sheet, action:"bulk_create", data }  -> agrega varias filas de una vez
 *   POST { action:"upload_file", filename, dataUrl } -> sube un comprobante a Drive
 *                                                        y devuelve { url }
 *
 * Todas las hojas usan una columna "id" autogenerada (timestamp + random).
 */

const SHEETS = {
  Productos: ['id','categoria','nombre','variante','tamaño','pesoGramos','horasImpresion','costoFilamento','costoLuz','manoObra','insumos','packaging','costoFinal','margen','precioVenta','ganancia','activo','tagline','descripcion','medidas','luz','alimentacion','coloresDisponibles','imagenNombre','imagenUrl','material','partes','oculto'],
  Insumos: ['id','tipo','material','color','acabado','marca','pesoRollo','costoRollo','costoPorGramo','stockRestante'],
  Ventas: ['id','fecha','cliente','productoId','productoNombre','descripcionMedida','color','colorTulipa','colorBase','cantidad','precioUnitario','total','canal','metodoPago','estado','notas','comprobanteNombre','comprobanteUrl','pagos','fechaEntrega','telefono','filamento','gramos','horas','material'],
  Gastos: ['id','fecha','categoria','descripcion','monto','tipo','comprobante'],
  GastosRecurrentes: ['id','concepto','monto','frecuencia','proximoPago','activo','categoria'],
  Presupuestos: ['id','fecha','cliente','telefono','contacto','items','total','validoHasta','estado','notas'],
  Facturas: ['id','fecha','cliente','cuit','tipo','ventaId','items','subtotal','impuestos','total','estado'],
  Clientes: ['id','nombre','contacto','canalPreferido','notas'],
  CanalesPrecios: ['id','canal','comisionPct','impuestosPct','multiplicador'],
  CostosFijos: ['id','concepto','valor'],
};

// Crea las hojas y columnas que falten. Se puede ejecutar las veces que haga falta:
// nunca borra ni pisa datos.
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEETS).forEach(name => {
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    headers_(sh);
    sh.setFrozenRows(1);
  });
  // Elimina la hoja por defecto "Hoja1" si quedó vacía
  const def = ss.getSheetByName('Hoja 1') || ss.getSheetByName('Sheet1');
  if (def && def.getLastRow() === 0) ss.deleteSheet(def);

  // Valores iniciales, solo si la hoja está vacía
  if (sheet_('CanalesPrecios').getLastRow() < 2) setRows_('CanalesPrecios', [
    { canal: 'Instagram (Efectivo)', comisionPct: 0, impuestosPct: 0, multiplicador: 1 },
    { canal: 'Mercado Libre (Clásica)', comisionPct: 15, impuestosPct: 10, multiplicador: 1.33 },
    { canal: 'Tiendanube', comisionPct: 2, impuestosPct: 0, multiplicador: 1.02 },
  ]);
  if (sheet_('CostosFijos').getLastRow() < 2) setRows_('CostosFijos', [
    { concepto: 'Consumo Promedio (W)', valor: 160 },
    { concepto: 'Precio kWh (Factura)', valor: 203.5 },
    { concepto: 'Vida Útil Impresora (hs)', valor: 4000 },
    { concepto: 'Costo Equipo ($)', valor: 1300000 },
  ]);
  return 'Setup OK: ' + Object.keys(SHEETS).join(', ');
}

function setRows_(sheetName, rows) {
  rows.forEach(r => createRow_(sheetName, r));
}

function doGet(e) {
  try {
    const sheet = e.parameter.sheet;
    if (!sheet) return json_({ error: 'Falta parámetro sheet' });
    if (e.parameter.id) {
      const row = getRow_(sheet, e.parameter.id);
      return json_(row || { error: 'No encontrado' });
    }
    return json_(getAllRows_(sheet));
  } catch (err) {
    return json_({ error: err.message });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const { sheet, action, data, id } = body;
    if (!action) return json_({ error: 'Falta action' });

    if (action === 'upload_file') return json_(uploadFile_(body.filename, body.dataUrl));

    if (action === 'backup') return json_(copiaSeguridad_(body.forzar));

    if (!sheet) return json_({ error: 'Falta sheet' });
    if (action === 'create') return json_(createRow_(sheet, data));
    if (action === 'update') return json_(updateRow_(sheet, id, data));
    if (action === 'delete') return json_({ deleted: deleteRow_(sheet, id) });
    if (action === 'bulk_update') return json_(data.map(d => updateRow_(sheet, d.id, d)));
    if (action === 'bulk_create') return json_(data.map(d => createRow_(sheet, d)));

    return json_({ error: 'Action desconocida: ' + action });
  } catch (err) {
    return json_({ error: err.message });
  }
}

// ---------- comprobantes (Google Drive) ----------

function uploadFile_(filename, dataUrl) {
  const match = String(dataUrl).match(/^data:(.+);base64,(.*)$/);
  if (!match) throw new Error('Archivo inválido');
  const mimeType = match[1];
  const bytes = Utilities.base64Decode(match[2]);
  const blob = Utilities.newBlob(bytes, mimeType, filename || 'comprobante');
  const folder = getOrCreateFolder_('Nintai - Comprobantes');
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { url: file.getUrl(), id: file.getId(), name: filename };
}

function getOrCreateFolder_(name) {
  const folders = DriveApp.getFoldersByName(name);
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder(name);
}

// ---------- copia de seguridad ----------

// La app la pide al abrirse. Copia la planilla si la última copia tiene 7 días o más
// y conserva las 8 más nuevas (las anteriores van a la papelera de Drive).
function copiaSeguridad_(forzar) {
  const PREFIJO = 'Copia Nintai ';
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const carpeta = getOrCreateFolder_('Nintai - Copias de seguridad');
    const copias = [];
    const it = carpeta.getFiles();
    while (it.hasNext()) {
      const f = it.next();
      if (f.getName().indexOf(PREFIJO) === 0) copias.push(f);
    }
    copias.sort((a, b) => b.getDateCreated() - a.getDateCreated());
    const dias = copias.length ? (Date.now() - copias[0].getDateCreated().getTime()) / 86400000 : Infinity;
    if (forzar || dias >= 7) {
      const fecha = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH.mm');
      const id = SpreadsheetApp.getActiveSpreadsheet().getId();
      copias.unshift(DriveApp.getFileById(id).makeCopy(PREFIJO + fecha, carpeta));
      copias.slice(8).forEach(f => f.setTrashed(true));
    }
    return { fecha: copias[0].getDateCreated().toISOString(), carpeta: carpeta.getUrl() };
  } finally {
    lock.releaseLock();
  }
}

// ---------- helpers de lectura/escritura ----------

function sheet_(name) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh) throw new Error('Hoja no encontrada: ' + name);
  return sh;
}

// Devuelve los encabezados y, si a la hoja le falta alguna columna de SHEETS, la agrega al final.
function headers_(sh) {
  const faltan = actuales => (SHEETS[sh.getName()] || []).filter(c => actuales.indexOf(c) === -1);
  let actuales = leerEncabezados_(sh);
  if (!faltan(actuales).length) return actuales;

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    actuales = leerEncabezados_(sh); // otra ejecución pudo haberlas agregado recién
    const nuevas = faltan(actuales);
    if (nuevas.length) {
      const total = actuales.length + nuevas.length;
      if (sh.getMaxColumns() < total) sh.insertColumnsAfter(sh.getMaxColumns(), total - sh.getMaxColumns());
      sh.getRange(1, actuales.length + 1, 1, nuevas.length).setValues([nuevas]);
      SpreadsheetApp.flush();
    }
    return actuales.concat(nuevas);
  } finally {
    lock.releaseLock();
  }
}

function leerEncabezados_(sh) {
  const n = sh.getLastColumn();
  return n ? sh.getRange(1, 1, 1, n).getValues()[0] : [];
}

function getAllRows_(name) {
  const sh = sheet_(name);
  const headers = headers_(sh);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const values = sh.getRange(2, 1, last - 1, headers.length).getValues();
  return values.map(row => rowToObj_(headers, row)).filter(o => o.id !== '' && o.id !== undefined);
}

function getRow_(name, id) {
  return getAllRows_(name).find(r => String(r.id) === String(id));
}

function createRow_(name, data) {
  const sh = sheet_(name);
  const headers = headers_(sh);
  const id = data.id || (Date.now() + '-' + Math.floor(Math.random() * 1000));
  const obj = Object.assign({}, data, { id });
  const row = headers.map(h => obj[h] !== undefined ? obj[h] : '');
  sh.appendRow(row);
  return obj;
}

function updateRow_(name, id, data) {
  const sh = sheet_(name);
  const headers = headers_(sh);
  const last = sh.getLastRow();
  const ids = sh.getRange(2, headers.indexOf('id') + 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) {
      const rowIndex = i + 2;
      const current = rowToObj_(headers, sh.getRange(rowIndex, 1, 1, headers.length).getValues()[0]);
      const merged = Object.assign({}, current, data, { id });
      const row = headers.map(h => merged[h] !== undefined ? merged[h] : '');
      sh.getRange(rowIndex, 1, 1, headers.length).setValues([row]);
      return merged;
    }
  }
  throw new Error('id no encontrado: ' + id);
}

function deleteRow_(name, id) {
  const sh = sheet_(name);
  const headers = headers_(sh);
  const last = sh.getLastRow();
  const ids = sh.getRange(2, headers.indexOf('id') + 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) {
      sh.deleteRow(i + 2);
      return true;
    }
  }
  return false;
}

function rowToObj_(headers, row) {
  const obj = {};
  headers.forEach((h, i) => obj[h] = row[i]);
  return obj;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}