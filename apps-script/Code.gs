/**
 * RSVP · Boda Brayan & Jashay
 * Google Apps Script que verifica a cada invitado por su número de celular,
 * le entrega su invitación personalizada y guarda su confirmación.
 *
 * Los datos de los invitados (nombres, cupos y teléfonos) viven SOLO en esta
 * hoja de cálculo (pestaña "Invitados"); la página pública nunca los contiene.
 *
 * Pasos (resumen; ver README.md):
 *   1. Abre tu Google Sheet → Extensiones → Apps Script.
 *   2. Pega este archivo completo en Code.gs y guarda.
 *   3. Ejecuta una vez la función `configurar` (crea las pestañas y pide permisos).
 *   4. Importa privado/invitados-hoja.csv en la pestaña "Invitados" y completa los teléfonos.
 *   5. Implementar → Nueva implementación → Aplicación web
 *        Ejecutar como: Yo   ·   Quién tiene acceso: Cualquier usuario
 *   6. Copia la URL que termina en /exec y pégala en index.html → CONFIG.appsScriptUrl
 */

// Hoja de cálculo de la boda (el ID está en su URL: /spreadsheets/d/<ID>/edit)
const ID_HOJA = '1a9U0Ts_jHPHnvotJQj2R4TMQZr5gtLDIkJJ1HQfmpCo';

const HOJA_RESPUESTAS = 'Respuestas';
const HOJA_INVITADOS = 'Invitados';
const HOJA_RESUMEN = 'Resumen';
// Se aceptan respuestas hasta el final del 29 de diciembre de 2026 (hora de Colombia).
const CIERRE_RSVP = new Date('2026-12-30T00:00:00-05:00');
const MAX_CUPOS = 20;
// Protección contra quien intente adivinar números: máximo de intentos fallidos
// (en total) cada 10 minutos. Si se supera, la verificación se pausa unos minutos.
const MAX_FALLOS = 40;

// Columnas de la pestaña Invitados
const COL_INV = { nombre: 0, cupos: 1, lado: 2, telefonos: 3, trato: 4 };
const ENCABEZADOS_INVITADOS = ['Invitación', 'Cupos', 'Lado', 'Teléfonos', 'Trato (opcional)'];
// Columna que se llena sola en la pestaña Invitados cuando alguien responde
const COL_CONFIRMACION = 'Confirmación';

const ENCABEZADOS = [
  'Fecha', 'Invitación', 'Respuesta', 'Asistentes', 'Cupos',
  'Quiénes asisten', 'Quiénes no asisten', 'Mensaje para los novios', 'Teléfono usado', 'Clave'
];

/** Comprobación rápida: abre la URL /exec en el navegador. */
function doGet() {
  return json_({ ok: true, mensaje: 'RSVP Brayan & Jashay activo' });
}

function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.accion === 'verificar') return json_(verificar_(d));
    if (d.accion === 'confirmar') return json_(confirmar_(d));
    return json_({ ok: false, error: 'accion' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

/** Busca la invitación del celular y la devuelve junto con su respuesta anterior (si existe). */
function verificar_(d) {
  const cache = CacheService.getScriptCache();
  const fallos = Number(cache.get('fallos') || 0);
  if (fallos >= MAX_FALLOS) return { ok: false, error: 'espera' };

  const inv = buscarPorTelefono_(d.tel);
  if (!inv) {
    cache.put('fallos', String(fallos + 1), 600);
    Utilities.sleep(800); // frena los intentos automáticos
    return { ok: false, error: 'no-encontrado' };
  }
  return {
    ok: true,
    invitacion: { nombre: inv.nombre, cupos: inv.cupos, personas: inv.personas, trato: inv.trato },
    respuesta: respuestaAnterior_(inv.nombre)
  };
}

/** Guarda (o actualiza) la confirmación de la invitación del celular verificado. */
function confirmar_(d) {
  if (new Date() >= CIERRE_RSVP) return { ok: false, error: 'cerrado' };

  const inv = buscarPorTelefono_(d.tel);
  if (!inv) return { ok: false, error: 'no-encontrado' };

  // Solo se aceptan nombres que pertenecen a esta invitación
  const pedidos = Array.isArray(d.asistentes) ? d.asistentes.map(String) : [];
  const asistentes = inv.personas.filter(function (p) { return pedidos.indexOf(p) !== -1; });
  const ausentes = inv.personas.filter(function (p) { return asistentes.indexOf(p) === -1; });
  const total = asistentes.length;
  const respuesta = total === 0 ? 'No asiste' : (ausentes.length === 0 ? 'Sí, todos' : 'Parcial');

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const hoja = hoja_(HOJA_RESPUESTAS);
    asegurarEncabezados_(hoja);
    const clave = normalizar_(inv.nombre);
    const fila = [
      new Date(),
      inv.nombre,
      respuesta,
      total,
      inv.cupos,
      asistentes.join(', '),
      ausentes.join(', '),
      texto_(d.mensaje, 500),
      "'" + soloDigitos_(d.tel),
      clave
    ];
    const existente = buscarFila_(hoja, clave);
    if (existente) hoja.getRange(existente, 1, 1, fila.length).setValues([fila]);
    else hoja.appendRow(fila);
    // Si esto fallara, la respuesta ya quedó guardada en Respuestas
    try { marcarEnInvitados_(inv.nombre, textoConfirmacion_(respuesta, total, inv.cupos)); } catch (err) { console.warn(err); }
  } finally {
    lock.releaseLock();
  }
  return { ok: true };
}

/* ---------------- columna "Confirmación" en Invitados ---------------- */

/** "✅ Asistirá", "🟡 Asistirá parcialmente (1 de 2)", "❌ No asistirá" */
function textoConfirmacion_(respuesta, total, cupos) {
  if (respuesta === 'No asiste') return '❌ No asistirá';
  if (respuesta === 'Parcial') return '🟡 Asistirá parcialmente (' + total + ' de ' + cupos + ')';
  return cupos > 1 ? '✅ Asistirá (' + total + ' de ' + cupos + ')' : '✅ Asistirá';
}

/** Número de la columna "Confirmación" en Invitados; si no existe, la crea a la derecha de los datos. */
function columnaConfirmacion_(hoja) {
  const ancho = Math.max(hoja.getLastColumn(), ENCABEZADOS_INVITADOS.length);
  const encabezados = hoja.getRange(1, 1, 1, ancho).getValues()[0];
  for (let k = 0; k < encabezados.length; k++) {
    if (normalizar_(encabezados[k]) === normalizar_(COL_CONFIRMACION)) return k + 1;
  }
  // Primera columna libre después de las de la lista (normalmente la F)
  let col = ENCABEZADOS_INVITADOS.length + 1;
  while (col <= ancho && String(encabezados[col - 1] || '').trim() !== '') col++;
  hoja.getRange(1, col).setValue(COL_CONFIRMACION).setFontWeight('bold');
  hoja.setColumnWidth(col, 260);
  return col;
}

function filaInvitacion_(hoja, nombre) {
  if (hoja.getLastRow() < 2) return 0;
  const nombres = hoja.getRange(2, 1, hoja.getLastRow() - 1, 1).getValues();
  const clave = normalizar_(nombre);
  for (let i = 0; i < nombres.length; i++) {
    if (normalizar_(nombres[i][0]) === clave) return i + 2;
  }
  return 0;
}

function marcarEnInvitados_(nombre, texto) {
  const hoja = libro_().getSheetByName(HOJA_INVITADOS);
  if (!hoja) return;
  const fila = filaInvitacion_(hoja, nombre);
  if (fila) hoja.getRange(fila, columnaConfirmacion_(hoja)).setValue(texto);
}

/**
 * Llena la columna "Confirmación" de toda la lista con lo que ya hay en Respuestas
 * (y "⏳ Pendiente" para quienes aún no responden). Ejecútala una vez tras actualizar el script.
 */
function sincronizarConfirmaciones() {
  const inv = libro_().getSheetByName(HOJA_INVITADOS);
  if (!inv || inv.getLastRow() < 2) return;
  const col = columnaConfirmacion_(inv);
  const resp = libro_().getSheetByName(HOJA_RESPUESTAS);
  const porClave = {};
  if (resp && resp.getLastRow() > 1) {
    resp.getRange(2, 1, resp.getLastRow() - 1, ENCABEZADOS.length).getValues().forEach(function (v) {
      porClave[v[9] || normalizar_(v[1])] = textoConfirmacion_(String(v[2]), Number(v[3]) || 0, Number(v[4]) || 1);
    });
  }
  const filas = inv.getRange(2, 1, inv.getLastRow() - 1, 1).getValues();
  const valores = filas.map(function (f) {
    const nombre = String(f[0] || '').trim();
    if (!nombre || /^total\b/i.test(nombre)) return [''];
    return [porClave[normalizar_(nombre)] || '⏳ Pendiente'];
  });
  inv.getRange(2, col, valores.length, 1).setValues(valores);
}

/**
 * Ejecútala UNA vez desde el editor (botón ▶ Ejecutar).
 * Crea las pestañas Respuestas, Invitados y Resumen con su formato.
 */
function configurar() {
  const r = hoja_(HOJA_RESPUESTAS);
  asegurarEncabezados_(r);
  r.setColumnWidths(1, ENCABEZADOS.length, 130);
  r.setColumnWidth(2, 280);
  r.setColumnWidth(6, 280);
  r.setColumnWidth(7, 220);
  r.setColumnWidth(8, 320);
  r.getRange('A:A').setNumberFormat('dd/mm/yyyy hh:mm');
  r.hideColumns(10); // columna "Clave" (uso interno)

  // Si la pestaña Invitados ya tiene datos, no se toca (se respeta su formato y su fila de total).
  const inv = hoja_(HOJA_INVITADOS);
  if (inv.getLastRow() === 0) {
    inv.appendRow(ENCABEZADOS_INVITADOS);
    inv.getRange(1, 1, 1, ENCABEZADOS_INVITADOS.length).setFontWeight('bold').setBackground('#EFE8D8');
    inv.setFrozenRows(1);
    inv.setColumnWidth(1, 300);
    inv.setColumnWidth(4, 260);
    inv.getRange('D:D').setNumberFormat('@'); // teléfonos como texto
    inv.getRange('D1').setNote('Celulares de las personas de esta invitación, separados por coma. Ej.: 3001234567, 3109876543. Otro país: +34 612 34 56 78');
  }

  const res = hoja_(HOJA_RESUMEN);
  res.clear();
  const R = "'" + HOJA_RESPUESTAS + "'!";
  const I = "'" + HOJA_INVITADOS + "'!";
  // Las filas cuyo nombre empieza por "Total" no cuentan como invitación.
  const SIN_TOTAL = I + 'A2:A,"<>",' + I + 'A2:A,"<>total*"';
  const filas = [
    ['Resumen de confirmaciones', ''],
    ['Invitaciones en la lista', '=COUNTIFS(' + SIN_TOTAL + ')'],
    ['Personas invitadas (cupos)', '=SUMIFS(' + I + 'B2:B,' + SIN_TOTAL + ')'],
    ['Invitaciones sin teléfono', '=COUNTIFS(' + SIN_TOTAL + ',' + I + 'D2:D,"")'],
    ['Invitaciones que respondieron', '=COUNTA(' + R + 'B2:B)'],
    ['Invitaciones sin responder', '=SUMPRODUCT((' + I + 'A2:A<>"")*(LEFT(LOWER(' + I + 'A2:A),5)<>"total")*(COUNTIF(' + R + 'B2:B,' + I + 'A2:A)=0))'],
    ['PERSONAS QUE ASISTIRÁN', '=SUM(' + R + 'D2:D)'],
    ['Personas que no asistirán', '=SUM(' + R + 'E2:E)-SUM(' + R + 'D2:D)'],
    ['Invitaciones: vienen todos', '=COUNTIF(' + R + 'C2:C,"Sí, todos")'],
    ['Invitaciones: vienen algunos', '=COUNTIF(' + R + 'C2:C,"Parcial")'],
    ['Invitaciones: no asisten', '=COUNTIF(' + R + 'C2:C,"No asiste")']
  ];
  res.getRange(1, 1, filas.length, 2).setValues(filas);
  res.getRange('A1').setFontWeight('bold').setFontSize(14);
  res.getRange('A2:A' + filas.length).setFontWeight('bold');
  res.getRange('A8:B8').setBackground('#E7EBDD');
  res.setColumnWidth(1, 300);

  sincronizarConfirmaciones();
  libro_().toast('Listo. Importa la lista de invitados, completa los teléfonos y luego implementa el script como Aplicación web.', 'RSVP', 8);
}

/** Úsala desde el editor para probar un número: cambia el valor y pulsa ▶ Ejecutar. */
function probarTelefono() {
  const tel = '3001234567';
  Logger.log(JSON.stringify(verificar_({ tel: tel })));
}

/* ---------------- invitados ---------------- */

function buscarPorTelefono_(tel) {
  const buscado = soloDigitos_(tel);
  if (buscado.length < 7 || buscado.length > 15) return null;
  const hoja = libro_().getSheetByName(HOJA_INVITADOS);
  if (!hoja || hoja.getLastRow() < 2) return null;
  const filas = hoja.getRange(2, 1, hoja.getLastRow() - 1, ENCABEZADOS_INVITADOS.length).getValues();
  for (let i = 0; i < filas.length; i++) {
    const f = filas[i];
    const nombre = String(f[COL_INV.nombre] || '').replace(/\s+/g, ' ').trim();
    if (!nombre || /^total/i.test(nombre)) continue;
    const tels = String(f[COL_INV.telefonos] || '').split(/[,;\/\n]+/).map(soloDigitos_);
    if (tels.some(function (t) { return mismoTelefono_(buscado, t); })) {
      const cupos = entero_(f[COL_INV.cupos], 1, MAX_CUPOS, 1);
      return {
        nombre: nombre,
        cupos: Math.max(cupos, separarNombres_(nombre).length),
        personas: calcularPersonas_(nombre, cupos),
        trato: String(f[COL_INV.trato] || '').trim()
      };
    }
  }
  return null;
}

function respuestaAnterior_(nombreInvitacion) {
  const hoja = libro_().getSheetByName(HOJA_RESPUESTAS);
  if (!hoja) return null;
  const fila = buscarFila_(hoja, normalizar_(nombreInvitacion));
  if (!fila) return null;
  const v = hoja.getRange(fila, 1, 1, ENCABEZADOS.length).getValues()[0];
  const lista = function (s) { return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(String); };
  return { asistentes: lista(v[5]), ausentes: lista(v[6]), total: Number(v[3]) || 0, mensaje: String(v[7] || '') };
}

/** "Jorge Guerra y Jessy Ávila" → ["Jorge Guerra", "Jessy Ávila"] */
function separarNombres_(nombre) {
  return nombre.split(/\s+(?:y|e|&)\s+/i).map(function (x) { return x.trim(); }).filter(String);
}

/** Personas = nombradas + "Acompañante" por cada cupo adicional (igual que en la página). */
function calcularPersonas_(nombre, cupos) {
  const lista = separarNombres_(nombre);
  const extra = Math.max(0, cupos - lista.length);
  for (let k = 1; k <= extra; k++) lista.push(extra > 1 ? 'Acompañante ' + k : 'Acompañante');
  return lista;
}

/* ---------------- utilidades ---------------- */

function libro_() {
  return SpreadsheetApp.openById(ID_HOJA);
}

function hoja_(nombre) {
  const ss = libro_();
  return ss.getSheetByName(nombre) || ss.insertSheet(nombre);
}

function asegurarEncabezados_(hoja) {
  if (hoja.getLastRow() > 0) return;
  hoja.appendRow(ENCABEZADOS);
  hoja.getRange(1, 1, 1, ENCABEZADOS.length).setFontWeight('bold').setBackground('#EFE8D8');
  hoja.setFrozenRows(1);
}

function buscarFila_(hoja, clave) {
  const ultima = hoja.getLastRow();
  if (ultima < 2 || !clave) return 0;
  const col = ENCABEZADOS.indexOf('Clave') + 1;
  const valores = hoja.getRange(2, col, ultima - 1, 1).getValues();
  for (let i = 0; i < valores.length; i++) {
    if (valores[i][0] === clave) return i + 2;
  }
  return 0;
}

/**
 * ¿El número escrito corresponde al de la hoja?
 * Celulares colombianos (10 dígitos): deben coincidir exactos.
 * Números de otro país (por ejemplo +34 612 34 56 78): se aceptan con o sin
 * el indicativo, es decir "34612345678" o "612345678".
 */
function mismoTelefono_(escrito, guardado) {
  if (!escrito || !guardado) return false;
  if (escrito === guardado) return true;
  if (guardado.length === 10) return false;
  const corto = escrito.length < guardado.length ? escrito : guardado;
  const largo = corto === escrito ? guardado : escrito;
  return corto.length >= 7 && largo.length - corto.length <= 3 && largo.slice(-corto.length) === corto;
}

/** Deja solo los dígitos y quita el indicativo 57: "+57 300 123 4567" → "3001234567". */
function soloDigitos_(t) {
  let d = String(t == null ? '' : t).replace(/\D/g, '');
  if (d.length > 10 && d.indexOf('57') === 0) d = d.slice(2);
  return d;
}

/** Minúsculas, sin tildes ni espacios repetidos: "Jorge  Guerra" → "jorge guerra". */
function normalizar_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Texto limpio y protegido contra fórmulas (=, +, -, @). */
function texto_(s, max) {
  let t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max);
  if (/^[=+\-@]/.test(t)) t = "'" + t;
  return t;
}

function entero_(v, min, max, porDefecto) {
  const n = parseInt(v, 10);
  if (!isFinite(n)) return porDefecto;
  return Math.max(min, Math.min(max, n));
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
