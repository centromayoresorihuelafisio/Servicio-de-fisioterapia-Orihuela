/**
 * Biblioteca común del generador de ejercicios (CONTEXTO.md, sección 16): ejercicios propios, dibujos, plantillas,
 * etiquetas, favoritos… de los dos roles. No lleva nombres ni datos de usuarios.
 *
 * Hoja "Biblioteca de ejercicios" (SHEETS.BIBLIOTECA), una fila por elemento. Se crea sola la primera vez que se guarda.
 * Un dibujo no cabe en una celda (50.000 caracteres): los datos van partidos en varias columnas. Cada trozo empieza por
 * ":" y la clave va entre comillas para que Sheets no toque un texto que empiece por = + o '.
 * El navegador (BibliotecaEjercicios, historia/Panel_HC) manda solo lo que cambia: así dos personas no se pisan.
 */

const BIBLIOTECA_ = {
  TROZO: 45000, TROZOS: 7,          // 7 × 45.000 = 315.000: cabe el dibujo más grande
  MAX_ELEMENTO: 300000,
  MAX_CAMBIOS: 200,                 // por llamada
  MAX_RESPUESTA: 6000000,           // caracteres de dibujos por respuesta; el resto se pide en otra
  // Qué clave admite cada tipo: 'id' (letras, números, - y _), 'nombre' (hasta 100) o '' (elemento único)
  TIPOS: { ejercicio: 'id', dibujo: 'id', retirado: 'id', favorito: 'id', plantilla: 'nombre', etiqueta: 'nombre', serie: 'nombre', consejos: '' }
};
const BIBLIOTECA_CABECERAS_ = ['Tipo', 'Clave', 'Huella', 'Cambiado', 'Datos 1', 'Datos 2', 'Datos 3', 'Datos 4', 'Datos 5', 'Datos 6', 'Datos 7'];
const BIBLIOTECA_FIJAS_ = 4;        // columnas antes de "Datos 1"

/** La hoja, o null si aún no existe y no se pide crearla. */
function bibliotecaHoja_(crear) {
  const ss = getSS_(), n = BIBLIOTECA_CABECERAS_.length;
  let hoja = ss.getSheetByName(SHEETS.BIBLIOTECA);
  if (!hoja && crear) {
    hoja = ss.insertSheet(SHEETS.BIBLIOTECA, ss.getNumSheets());
    hoja.getRange(1, 1, 1, n).setValues([BIBLIOTECA_CABECERAS_]).setFontWeight('bold');
    hoja.setFrozenRows(1);
  }
  if (hoja && hoja.getRange(1, 1, 1, n).getValues()[0].map(String).join('|') !== BIBLIOTECA_CABECERAS_.join('|')) {
    throw new Error('La hoja "' + SHEETS.BIBLIOTECA + '" no tiene las columnas esperadas.');
  }
  return hoja;
}

/** Lo que hay, sin los datos: [{ tipo, clave, huella, fila }]. Una fila tocada a mano que no se entienda se salta. */
function bibliotecaIndice_(hoja) {
  const ult = hoja ? hoja.getLastRow() : 0, indice = [];
  if (ult < 2) return indice;
  hoja.getRange(2, 1, ult - 1, 3).getValues().forEach((r, i) => {
    try { indice.push({ tipo: String(r[0]), clave: String(JSON.parse(r[1])), huella: String(r[2]), fila: i + 2 }); } catch (e) { /* se salta */ }
  });
  return indice;
}

/** Agrupa números de fila ordenados en tramos seguidos [{ desde, cuantas }], para ir a la hoja las menos veces posibles. */
function bibliotecaTramos_(filas) {
  const tramos = [];
  filas.forEach(f => {
    const u = tramos[tramos.length - 1];
    if (u && f === u.desde + u.cuantas) u.cuantas++; else tramos.push({ desde: f, cuantas: 1 });
  });
  return tramos;
}

/** Datos de esas filas (en orden creciente), ya unidos. */
function bibliotecaDatos_(hoja, filas) {
  const datos = [];
  bibliotecaTramos_(filas).forEach(t => {
    hoja.getRange(t.desde, BIBLIOTECA_FIJAS_ + 1, t.cuantas, BIBLIOTECA_.TROZOS).getValues()
      .forEach(r => datos.push(r.map(x => String(x).slice(1)).join('')));
  });
  return datos;
}

function bibliotecaHuella_(texto) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, texto, Utilities.Charset.UTF_8));
}

/** Comprueba un cambio { t: tipo, k: clave, d: datos en texto, o null para quitarlo }. Lanza un error si algo no vale. */
function bibliotecaValidar_(c) {
  const tipos = BIBLIOTECA_.TIPOS;
  if (!c || !Object.prototype.hasOwnProperty.call(tipos, c.t) || typeof c.k !== 'string') throw new Error('El cambio de la biblioteca no es válido.');
  const regla = tipos[c.t];
  if (regla === 'id' ? !/^[\w-]{1,64}$/.test(c.k) : regla === '' ? c.k !== '' : !c.k.trim()) throw new Error('El cambio de la biblioteca no es válido.');
  if (c.k.length > 100) throw new Error('El nombre «' + c.k.slice(0, 30) + '…» es demasiado largo (máximo 100 caracteres).');
  if (c.d === null) return;
  if (typeof c.d !== 'string') throw new Error('El cambio de la biblioteca no es válido.');
  if (c.d.length > BIBLIOTECA_.MAX_ELEMENTO) throw new Error(c.t === 'dibujo' ? 'Un dibujo es demasiado grande. Prueba con otro más pequeño.' : 'Un elemento de la biblioteca es demasiado grande.');
  if (c.t === 'dibujo') {
    if (c.d !== '' && !/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(c.d)) throw new Error('Un dibujo no es una imagen válida.');
  } else {
    try { JSON.parse(c.d); } catch (e) { throw new Error('El cambio de la biblioteca no es válido.'); }
  }
}

/**
 * La biblioteca entera. `conocidas` = { id de dibujo: huella } de los dibujos que el aparato ya tiene: esos no se mandan.
 * Si no caben todos los que faltan, `faltan` es true y se piden en otra llamada.
 */
function obtenerBibliotecaEjerciciosWeb_(conocidas) {
  const hoja = bibliotecaHoja_(false), indice = bibliotecaIndice_(hoja), tiene = conocidas && typeof conocidas === 'object' ? conocidas : {};
  const otros = indice.filter(x => x.tipo !== 'dibujo'), dibujos = indice.filter(x => x.tipo === 'dibujo');
  const datos = bibliotecaDatos_(hoja, otros.map(x => x.fila));
  const r = { success: true, elementos: otros.map((x, i) => [x.tipo, x.clave, datos[i]]), huellas: {}, dibujos: {}, faltan: false };
  dibujos.forEach(x => { r.huellas[x.clave] = x.huella; });
  const pedir = dibujos.filter(x => tiene[x.clave] !== x.huella);
  let total = 0;
  for (let i = 0; i < pedir.length; i += 20) {
    if (total > BIBLIOTECA_.MAX_RESPUESTA) { r.faltan = true; break; }
    const tanda = pedir.slice(i, i + 20);
    bibliotecaDatos_(hoja, tanda.map(x => x.fila)).forEach((d, j) => { r.dibujos[tanda[j].clave] = d; total += d.length; });
  }
  return r;
}

/**
 * Aplica unos cambios. Repetir los mismos no da error ni duplica: lo que ya está igual no se toca y quitar lo que no
 * está no hace nada. Devuelve las huellas de los dibujos guardados y el resumen para "Registro" (qué, sin contenido).
 */
function guardarBibliotecaEjerciciosWeb_(cambios) {
  if (!Array.isArray(cambios) || cambios.length > BIBLIOTECA_.MAX_CAMBIOS) throw new Error('El cambio de la biblioteca no es válido.');
  cambios.forEach(bibliotecaValidar_);
  return conBloqueoScript_(() => {
    const hoja = bibliotecaHoja_(true), n = BIBLIOTECA_CABECERAS_.length, donde = new Map();
    bibliotecaIndice_(hoja).forEach(x => { if (!donde.has(x.tipo + '|' + x.clave)) donde.set(x.tipo + '|' + x.clave, x); });
    const ahora = Utilities.formatDate(new Date(), getSS_().getSpreadsheetTimeZone(), 'yyyy-MM-dd HH:mm:ss');
    const ultimos = new Map(cambios.map(c => [c.t + '|' + c.k, c]));   // si un elemento viene dos veces, vale el último
    const nuevas = [], quitar = [], huellas = {}, puestos = [], quitados = [];
    ultimos.forEach((c, id) => {
      const x = donde.get(id), nombre = c.t + (c.k ? ' ' + c.k : '');
      if (c.d === null) { if (x) { quitar.push(x.fila); quitados.push(nombre); } return; }
      const huella = bibliotecaHuella_(c.d);
      if (c.t === 'dibujo') huellas[c.k] = huella;
      if (x && x.huella === huella) return;
      const fila = [c.t, JSON.stringify(c.k), huella, ahora];
      for (let i = 0; i < BIBLIOTECA_.TROZOS; i++) {
        const trozo = c.d.slice(i * BIBLIOTECA_.TROZO, (i + 1) * BIBLIOTECA_.TROZO);
        fila.push(trozo || i === 0 ? ':' + trozo : '');
      }
      if (x) hoja.getRange(x.fila, 1, 1, n).setNumberFormat('@').setValues([fila]); else nuevas.push(fila);
      puestos.push(nombre);
    });
    if (nuevas.length) {
      const desde = hoja.getLastRow() + 1, falta = desde + nuevas.length - 1 - hoja.getMaxRows();
      if (falta > 0) hoja.insertRowsAfter(hoja.getMaxRows(), falta + 50);
      hoja.getRange(desde, 1, nuevas.length, n).setNumberFormat('@').setValues(nuevas);
    }
    // De abajo arriba, para que los números de las filas de más arriba sigan valiendo
    bibliotecaTramos_(quitar.sort((a, b) => a - b)).reverse().forEach(t => hoja.deleteRows(t.desde, t.cuantas));
    const detalle = [puestos.length ? 'guardado: ' + puestos.join(', ') : '', quitados.length ? 'quitado: ' + quitados.join(', ') : ''].filter(Boolean).join('; ');
    return { success: true, huellas: huellas, detalle: detalle || 'sin cambios' };
  });
}
