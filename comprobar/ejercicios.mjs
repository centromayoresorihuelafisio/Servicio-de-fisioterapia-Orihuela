// comprobar/ejercicios.mjs
// Prueba fuera de Google de historia/Ejercicios_Web.gs (CONTEXTO.md, sección 16) a través de la puerta real, api(), con
// hojas imitadas: guardar, corregir, progresar, borrar, deshacer, permisos, límites y «Registro». Datos inventados.
// Uso: node comprobar/ejercicios.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fallos = 0, pruebas = 0;
function ok(cond, texto, extra) {
  pruebas++;
  if (cond) console.log('  [OK] ' + texto);
  else { fallos++; console.log('  [FALLA] ' + texto + (extra === undefined ? '' : '\n         ' + JSON.stringify(extra))); }
}

/** Hoja imitada. Como Sheets: fuera del formato '@', un texto que empieza por = se convierte en fórmula. */
function nuevaHoja(filas, maxFilas = 5) {
  const texto = new Set();
  return { filas, max: maxFilas,
    getLastRow() { return this.filas.length; }, getLastColumn() { return this.filas[0].length; }, getMaxRows() { return this.max; }, setFrozenRows() {},
    insertRowsAfter(n, cuantas) { this.max += cuantas; }, deleteRow(n) { this.filas.splice(n - 1, 1); },
    appendRow(f) { this.filas.push(f); },
    getRange(f, c, nf = 1, nc = 1) {
      const h = this;
      if (f + nf - 1 > h.max) throw new Error('Fuera de la hoja');
      const r = {
        getValues: () => Array.from({ length: nf }, (_, i) => Array.from({ length: nc }, (_, j) => (h.filas[f - 1 + i] || [])[c - 1 + j] ?? '')),
        getValue: () => r.getValues()[0][0],
        setNumberFormat(x) { if (x === '@') texto.add(f); return r; }, setFontWeight: () => r,
        setValues(v) { v.forEach((fila, i) => { h.filas[f - 1 + i] = fila.map(x => /^=/.test(x) && !texto.has(f + i) ? '#ERROR!' : x); }); return r; } };
      return r;
    } };
}

const ID = 'ID paciente', ANA = 'aaaaaaaa-1', LUIS = 'bbbbbbbb-2';
const hojas = { 'Base de Datos Maestra': nuevaHoja([['Nombre', ID], ['Ana Prueba', ANA], ['Luis Prueba', LUIS]]), Registro: nuevaHoja([[]], 999) };
const ss = { getSheetByName: n => hojas[n] || null, insertSheet: n => (hojas[n] = nuevaHoja([])), getNumSheets: () => 2, getSpreadsheetTimeZone: () => 'Europe/Madrid' };
let reloj = 0, ocupado = false, bloqueos = 0, sesion = { usuario: 'prueba', rol: 'usuario', rolAnotar: 'usuario' };
const ctx = vm.createContext({ console, Logger: { log() {} },
  Utilities: { formatDate: () => '2026-12-25 10:00:' + String(reloj++).padStart(2, '0') },
  SpreadsheetApp: { flush() {} },
  LockService: { getScriptLock: () => ({ tryLock: () => { if (ocupado) return false; bloqueos++; return true; }, releaseLock: () => bloqueos-- }) } });
for (const f of ['core/Config.gs', 'core/Utils.gs', 'acceso/Registro.gs', 'acceso/Api.gs', 'historia/Ejercicios_Web.gs']) {
  vm.runInContext(readFileSync(path.join(raiz, f), 'utf8'), ctx, { filename: f });
}
// La lista de acciones nombra funciones de toda la app: las que no se cargan aquí se sustituyen por una vacía.
const api = readFileSync(path.join(raiz, 'acceso/Api.gs'), 'utf8');
for (const [, n] of api.matchAll(/fn: (\w+)/g)) if (vm.runInContext('typeof ' + n, ctx) === 'undefined') ctx[n] = () => null;
Object.assign(ctx, { getSS_: () => ss, sesionPrueba: () => sesion });
vm.runInContext(`var sesionEnCurso_ = null; var ACCESO_ROLES_ = { usuario: 1, administrador: 2 }; var APP_CERRADA_MSG_ = '';
  accesoInterruptores_ = () => ({}); apiResolverSesion_ = () => sesionPrueba(); sesionRenovar_ = () => {};`, ctx);

const llamar = (accion, ...datos) => JSON.parse(JSON.stringify(ctx.api('t', accion, JSON.parse(JSON.stringify(datos)))));
const lista = id => llamar('obtenerEjerciciosWeb', id).datos.hojas;
const registro = () => hojas.Registro.filas.at(-1);
const hoja = (id, mas = {}) => ({ id, anterior: '', titulo: 'Título inventado', motivo: '=SUMA(1;1)', resumen: 'Puente: 2 series\nGato: 1 serie',
  hoja: { v: 1, dias: 'Todos los días', otro: { campo: 'que el servidor no conoce' }, items: [{ id: 'es6', n: 'Puente', s: 2 }] }, ...mas });
const H1 = 'hoja-0001', H2 = 'hoja-0002';

ok(lista(ANA).length === 0 && !hojas['Hojas de ejercicios'], 'Sin hojas: lista vacía y no se crea nada al leer');
const r1 = llamar('guardarEjerciciosWeb', ANA, hoja(H1));
ok(r1.datos?.success, 'Guarda la primera y crea la hoja de cálculo', r1);
let l = lista(ANA);
ok(l.length === 1 && l[0].motivo === '=SUMA(1;1)', 'Un texto que empieza por = se queda como texto', l);
ok(JSON.stringify(l[0].hoja) === JSON.stringify(hoja(H1).hoja), 'Los datos del generador vuelven tal cual');
ok(registro()[4] === ANA && registro()[5] === 'nueva: ' + H1, '«Registro» anota solo identificadores al guardar', registro());
const fecha1 = l[0].fecha;
llamar('guardarEjerciciosWeb', ANA, hoja(H1, { titulo: 'Corregida' }));
l = lista(ANA);
ok(l.length === 1 && l[0].titulo === 'Corregida' && l[0].fecha === fecha1, 'La misma hoja corregida se sustituye y conserva la fecha', l);
llamar('guardarEjerciciosWeb', ANA, hoja(H2, { anterior: H1 }));
l = lista(ANA);
ok(l.map(x => x.id).join() === [H2, H1].join() && l[0].anterior === H1 && l[1].titulo === 'Corregida', 'Progresar crea otra, la más reciente va primero y la antigua no cambia');
ok(lista(LUIS).length === 0, 'Otro usuario no ve esas hojas');
ok(!llamar('guardarEjerciciosWeb', LUIS, hoja(H1)).ok && lista(ANA)[1].titulo === 'Corregida', 'No se puede pisar la hoja de otro usuario');
ok(llamar('eliminarEjerciciosWeb', LUIS, H1).datos.success === false && lista(ANA).length === 2, 'No se puede borrar la hoja de otro usuario');
const borrada = llamar('eliminarEjerciciosWeb', ANA, H1).datos;
ok(borrada.success && lista(ANA).length === 1 && JSON.parse(registro()[5]).resumen === hoja(H1).resumen, 'Borrar quita la hoja y deja la copia entera en «Registro»');
ok(llamar('restaurarEjerciciosWeb', ANA, borrada.copia).ok && llamar('restaurarEjerciciosWeb', ANA, borrada.copia).ok, 'Deshacer dos veces no da error');
l = lista(ANA);
ok(l.length === 2 && l[1].id === H1 && l[1].fecha === fecha1 && l[1].titulo === 'Corregida', 'Deshacer la devuelve una sola vez, con su fecha y en su sitio', l);
const malas = { 'usuario que no existe': ['no-existe', hoja('hoja-0003')], 'sin ejercicios': [ANA, hoja('hoja-0003', { hoja: { items: [] } })], 'ID raro': [ANA, hoja('=1+1 xxxx')],
  'motivo de 301': [ANA, hoja('hoja-0003', { motivo: 'x'.repeat(301) })], 'datos enormes': [ANA, hoja('hoja-0003', { hoja: { items: [{ n: 'x'.repeat(30000) }] } })], 'nada': [ANA, null] };
for (const [n, a] of Object.entries(malas)) ok(!llamar('guardarEjerciciosWeb', ...a).ok && lista(ANA).length === 2, 'Rechaza: ' + n);
for (let i = 10; i < 20; i++) llamar('guardarEjerciciosWeb', LUIS, hoja('hoja-00' + i));
ok(lista(LUIS).length === 10, 'Añade filas cuando la hoja de cálculo se llena');
const enorme = hoja('hoja-0099', { titulo: 'x'.repeat(200), motivo: 'x'.repeat(300), resumen: 'á\n'.repeat(3999), hoja: { items: [{ n: '"'.repeat(12000) }] } });
ok(llamar('guardarEjerciciosWeb', LUIS, enorme).ok, 'Guarda una hoja en el límite de tamaño');
llamar('eliminarEjerciciosWeb', LUIS, 'hoja-0099');
let entera = true; try { JSON.parse(registro()[5]); } catch (e) { entera = false; }
ok(entera, 'La copia de una hoja en el límite cabe entera en «Registro»');
hojas['Hojas de ejercicios'].filas[1][6] = 'tocado a mano';
ok(lista(ANA).length === 2 && lista(ANA).some(x => x.hoja === null), 'Una fila estropeada a mano no impide ver las demás');
ocupado = true;
ok(!llamar('guardarEjerciciosWeb', ANA, hoja('hoja-0004')).ok, 'Con la hoja de cálculo ocupada avisa y no guarda'); ocupado = false;
ok(bloqueos === 0, 'No queda ningún bloqueo puesto');
sesion = null;
ok(['obtener', 'guardar', 'eliminar', 'restaurar'].every(a => llamar(a + 'EjerciciosWeb', ANA, H1).codigo === 'SESION'), 'Sin entrar en la app no se puede hacer nada');
sesion = { usuario: 'prueba', rol: 'usuario', rolAnotar: 'usuario' };
hojas['Hojas de ejercicios'].filas[0][1] = 'Otra';
ok(/columnas esperadas/.test(llamar('obtenerEjerciciosWeb', ANA).error), 'Si alguien mueve las columnas, avisa en vez de guardar mal');

console.log(fallos ? '\nFallan ' + fallos + ' de ' + pruebas + '.' : '\nTodo en orden: ' + pruebas + ' pruebas.');
process.exit(fallos ? 1 : 0);
