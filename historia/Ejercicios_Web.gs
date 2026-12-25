/**
 * Ejercicios en casa: hojas de ejercicios de cada usuario (CONTEXTO.md, sección 16).
 *
 * Se guardan en la hoja "Hojas de ejercicios" (SHEETS.EJERCICIOS), una fila por hoja, todo como texto. Se crea sola la
 * primera vez que se guarda una. El usuario se localiza siempre por ID paciente, el de la ficha abierta.
 * "Datos" es lo que da el generador (pwa/generador-ejercicios.html) para volver a abrir la hoja: se devuelve tal cual.
 */

const EJERCICIOS_ = {
  CABECERAS: ['ID hoja', 'ID paciente', 'Fecha', 'Título', 'Motivo', 'Resumen', 'Datos', 'ID anterior'],
  MAX: { titulo: 200, motivo: 300, resumen: 8000, datos: 25000, ejercicios: 60 }   // la copia de una borrada debe caber en una celda de "Registro"
};

/** La hoja, o null si aún no existe y no se pide crearla. */
function ejerciciosHoja_(crear) {
  const ss = getSS_(), n = EJERCICIOS_.CABECERAS.length;
  let hoja = ss.getSheetByName(SHEETS.EJERCICIOS);
  if (!hoja && crear) {
    hoja = ss.insertSheet(SHEETS.EJERCICIOS, ss.getNumSheets());
    hoja.getRange(1, 1, 1, n).setValues([EJERCICIOS_.CABECERAS]).setFontWeight('bold');
    hoja.setFrozenRows(1);
  }
  if (hoja && hoja.getRange(1, 1, 1, n).getValues()[0].map(String).join('|') !== EJERCICIOS_.CABECERAS.join('|')) {
    throw new Error('La hoja "' + SHEETS.EJERCICIOS + '" no tiene las columnas esperadas: ' + EJERCICIOS_.CABECERAS.join(', ') + '.');
  }
  return hoja;
}

/** [ID hoja, ID paciente] de todas las filas; la posición i es la fila i + 2. */
function ejerciciosIds_(hoja) {
  const ult = hoja ? hoja.getLastRow() : 0;
  return ult < 2 ? [] : hoja.getRange(2, 1, ult - 1, 2).getValues().map(r => r.map(v => String(v).trim()));
}

function ejerciciosDeFila_(r) {
  let datos = null;
  try { datos = JSON.parse(r[6]); } catch (e) { /* fila tocada a mano: se ve en la lista, pero no se puede volver a abrir */ }
  return { id: String(r[0]), fecha: String(r[2]), titulo: String(r[3]), motivo: String(r[4]), resumen: String(r[5]),
    hoja: datos && Array.isArray(datos.items) ? datos : null, anterior: String(r[7]) };
}

/** Comprueba lo que llega del navegador y lo deja en el orden de las columnas. Lanza un error si algo no vale. */
function ejerciciosFila_(idPaciente, x, fecha) {
  const M = EJERCICIOS_.MAX, valido = /^[\w-]{8,64}$/;
  if (!x || typeof x !== 'object' || !valido.test(String(x.id || ''))) throw new Error('La hoja no es válida.');
  const anterior = String(x.anterior || '');
  if (anterior && !valido.test(anterior)) throw new Error('La hoja no es válida.');
  const texto = (v, max, nombre) => {
    const s = String(v === null || v === undefined ? '' : v).trim();
    if (s.length > max) throw new Error(nombre + ' es demasiado largo (máximo ' + max + ' caracteres).');
    return s;
  };
  const items = x.hoja && x.hoja.items;
  if (!Array.isArray(items) || !items.length) throw new Error('La hoja no tiene ejercicios.');
  if (items.length > M.ejercicios) throw new Error('La hoja tiene demasiados ejercicios (máximo ' + M.ejercicios + ').');
  const datos = JSON.stringify(x.hoja);
  if (datos.length > M.datos) throw new Error('La hoja es demasiado grande para guardarla.');
  return [String(x.id), idPaciente, fecha, texto(x.titulo, M.titulo, 'El título'), texto(x.motivo, M.motivo, 'El motivo'),
    texto(x.resumen, M.resumen, 'El resumen'), datos, anterior];
}

/** ID paciente comprobado en Usuarios. */
function ejerciciosPaciente_(idPaciente) {
  const id = String(idPaciente || '').trim(), maestra = getSS_().getSheetByName(SHEETS.MAESTRA);
  if (!id || !maestra || !filaMaestraPorId_(maestra, id)) throw new Error('No se encontró al usuario en Usuarios.');
  return id;
}

/** Escribe la fila como texto (que Sheets no convierta "=..." en fórmula) y comprueba que se lee igual. fila 0 = al final. */
function ejerciciosEscribir_(hoja, fila, valores) {
  if (!fila) {
    fila = hoja.getLastRow() + 1;
    if (fila > hoja.getMaxRows()) hoja.insertRowsAfter(hoja.getMaxRows(), 50);
  }
  const rango = hoja.getRange(fila, 1, 1, valores.length);
  rango.setNumberFormat('@').setValues([valores]);
  SpreadsheetApp.flush();
  if (String(rango.getValues()[0][6]) !== valores[6]) throw new Error('La hoja de cálculo no guardó los datos tal cual. Vuelve a intentarlo.');
}

/** Hojas de un usuario, de la más reciente a la más antigua. */
function obtenerEjerciciosWeb_(idPaciente) {
  const id = String(idPaciente || '').trim();
  if (!id) throw new Error('Falta el ID del usuario.');
  const hoja = ejerciciosHoja_(false), hojas = [];
  ejerciciosIds_(hoja).forEach((r, i) => {
    if (r[1] === id) hojas.push(ejerciciosDeFila_(hoja.getRange(i + 2, 1, 1, EJERCICIOS_.CABECERAS.length).getValues()[0]));
  });
  hojas.sort((a, b) => a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0);
  return { success: true, hojas: hojas };
}

/** Guarda una hoja. Con el mismo ID es la misma hoja corregida: se sustituye y conserva su fecha. */
function guardarEjerciciosWeb_(idPaciente, x) {
  return conBloqueoScript_(() => {
    const id = ejerciciosPaciente_(idPaciente), hoja = ejerciciosHoja_(true);
    const ahora = Utilities.formatDate(new Date(), getSS_().getSpreadsheetTimeZone(), 'yyyy-MM-dd HH:mm:ss');
    const valores = ejerciciosFila_(id, x, ahora);
    const ids = ejerciciosIds_(hoja), i = ids.findIndex(r => r[0] === valores[0]);
    if (i !== -1) {
      if (ids[i][1] !== id) throw new Error('Esa hoja es de otro usuario.');
      valores[2] = String(hoja.getRange(i + 2, 3).getValue());
    }
    ejerciciosEscribir_(hoja, i === -1 ? 0 : i + 2, valores);
    return { success: true, id: valores[0], corregida: i !== -1 };
  });
}

/** Borra una hoja y devuelve su copia, que se anota en "Registro" (acceso/Api.gs). */
function eliminarEjerciciosWeb_(idPaciente, idHoja) {
  return conBloqueoScript_(() => {
    const id = String(idPaciente || '').trim(), hoja = ejerciciosHoja_(false);
    const i = ejerciciosIds_(hoja).findIndex(r => r[0] === String(idHoja || '') && r[1] === id);
    if (!id || i === -1) return { success: false, message: 'Esa hoja ya no está.' };
    const copia = ejerciciosDeFila_(hoja.getRange(i + 2, 1, 1, EJERCICIOS_.CABECERAS.length).getValues()[0]);
    hoja.deleteRow(i + 2);
    return { success: true, copia: copia };
  });
}

/** «Deshacer» de un borrado: vuelve a escribir la hoja con su fecha. Si ya está, no la duplica. */
function restaurarEjerciciosWeb_(idPaciente, copia) {
  return conBloqueoScript_(() => {
    const id = ejerciciosPaciente_(idPaciente), hoja = ejerciciosHoja_(true);
    const fecha = String(copia && copia.fecha || '');
    if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(fecha)) throw new Error('La fecha guardada no es válida.');
    const valores = ejerciciosFila_(id, copia, fecha);
    if (!ejerciciosIds_(hoja).some(r => r[0] === valores[0])) ejerciciosEscribir_(hoja, 0, valores);
    return { success: true };
  });
}
