// comprobar/ejercicios.mjs
// Prueba fuera de Google de historia/Ejercicios_Web.gs y Ejercicios_Biblioteca.gs (CONTEXTO.md, sección 16) a través de
// la puerta real, api(), con hojas imitadas: guardar, corregir, progresar, borrar, deshacer, permisos, límites y
// «Registro». La biblioteca común se prueba con el código real del navegador (historia/Panel_HC). Datos inventados.
// Uso: node comprobar/ejercicios.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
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
    insertRowsAfter(n, cuantas) { this.max += cuantas; }, deleteRow(n) { this.filas.splice(n - 1, 1); }, deleteRows(n, k) { this.filas.splice(n - 1, k); },
    appendRow(f) { this.filas.push(f); },
    getRange(f, c, nf = 1, nc = 1) {
      const h = this;
      if (f + nf - 1 > h.max) throw new Error('Fuera de la hoja');
      const r = {
        getValues: () => Array.from({ length: nf }, (_, i) => Array.from({ length: nc }, (_, j) => (h.filas[f - 1 + i] || [])[c - 1 + j] ?? '')),
        getValue: () => r.getValues()[0][0],
        setNumberFormat(x) { if (x === '@') texto.add(f); return r; }, setFontWeight: () => r,
        setValues(v) { v.forEach((fila, i) => { h.filas[f - 1 + i] = fila.map(x => String(x).length > 50000 ? (() => { throw new Error('Celda demasiado grande'); })() : /^=/.test(x) && !texto.has(f + i) ? '#ERROR!' : x); }); return r; } };
      return r;
    } };
}

const ID = 'ID paciente', ANA = 'aaaaaaaa-1', LUIS = 'bbbbbbbb-2';
const hojas = { 'Base de Datos Maestra': nuevaHoja([['Nombre', ID], ['Ana Prueba', ANA], ['Luis Prueba', LUIS]]), Registro: nuevaHoja([[]], 999) };
const ss = { getSheetByName: n => hojas[n] || null, insertSheet: n => (hojas[n] = nuevaHoja([])), getNumSheets: () => 2, getSpreadsheetTimeZone: () => 'Europe/Madrid' };
let reloj = 0, ocupado = false, bloqueos = 0, sesion = { usuario: 'prueba', rol: 'usuario', rolAnotar: 'usuario' };
const ctx = vm.createContext({ console, Logger: { log() {} },
  Utilities: { DigestAlgorithm: {}, Charset: {}, computeDigest: (a, x) => createHash('md5').update(x).digest(), base64Encode: b => b.toString('base64'),
    formatDate: () => '2026-12-25 10:00:' + String(reloj++).padStart(2, '0') },
  SpreadsheetApp: { flush() {} },
  LockService: { getScriptLock: () => ({ tryLock: () => { if (ocupado) return false; bloqueos++; return true; }, releaseLock: () => bloqueos-- }) } });
for (const f of ['core/Config.gs', 'core/Utils.gs', 'acceso/Registro.gs', 'acceso/Api.gs', 'historia/Ejercicios_Web.gs', 'historia/Ejercicios_Biblioteca.gs']) {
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

// ---------- Biblioteca común: el código del navegador contra el servidor ----------
hojas['Hojas de ejercicios'].filas[0][1] = ID;
const HB = 'Biblioteca de ejercicios', panel = readFileSync(path.join(raiz, 'historia/Panel_HC.html'), 'utf8');
const bloque = panel.slice(panel.indexOf('/* biblioteca:inicio'), panel.indexOf('/* biblioteca:fin */'));
/** Un aparato: su copia de dibujos, sus llamadas y, si se pide, un fallo ('antes' = no llega; 'despues' = llega y se pierde la respuesta). */
function aparato() {
  const guardado = {}, a = { llamadas: [], falla: null };
  const c = vm.createContext({ console, Response: class { constructor(t) { this.t = t; } json() { return Promise.resolve(JSON.parse(this.t)); } },
    caches: { open: async () => ({ match: async k => guardado[k], put: async (k, r) => { guardado[k] = r; } }) },
    llamar: async (accion, datos) => {
      const f = accion.startsWith('guardar') ? a.falla : null;
      if (f === 'antes') throw new Error('No hay conexión');
      const r = llamar(accion, ...datos); a.llamadas.push({ accion, datos, r });
      if (f === 'despues') throw new Error('No hay conexión');
      if (!r.ok) throw new Error(r.error);
      return r.datos;
    } });
  c.window = c;
  a.recargar = () => { vm.runInContext(bloque, c); a.b = c.BibliotecaEjercicios; };
  a.recargar();
  a.envios = () => a.llamadas.filter(x => x.accion.startsWith('guardar'));
  a.guardar = async (datos, dibujos = {}) => { const n = a.envios().length; try { await a.b.guardar(copia({ datos, dibujos })); } catch (e) { return e.message; } return a.envios().slice(n).flatMap(x => x.datos[0]).map(x => (x.d === null ? '-' : '+') + x.t + ' ' + x.k).sort().join(', '); };
  a.cargar = async () => copia(await a.b.cargar());
  return a;
}
const copia = x => JSON.parse(JSON.stringify(x));
const img = (x, n = 40) => 'data:image/webp;base64,' + x.repeat(n);
const ej = (id, n) => ({ id, n, s: 2, r: 8, g: 0, l: '', nota: '', z: 'Cuello', p: 'Sentado', t: '', m: [], o: [], v: 1, f: '' });
const D0 = { propios: { p1: ej('p1', 'Uno'), p2: ej('p2', '=Dos') }, retirados: ['es6'], plantillas: [{ nombre: "'Nueva'", veces: '1', dias: 'x', hoja: [{ id: 'p1' }] }, { nombre: '=Vieja', veces: '2', dias: 'x', hoja: [{ id: 'p2' }] }],
  sinSerie: ['Lumbar'], favs: ['cu1', 'p1'], mias: { '+Goma': ['p1', 'cu1'] }, consejos: "'Despacio'" };
const filas = () => hojas[HB].filas.length - 1;
const A = aparato(), B = aparato();
ok((await A.cargar()).datos === null && !hojas[HB], 'Biblioteca vacía: datos null y no se crea nada al leer');
const grande = img('A', 299900);
await A.guardar(D0, { p1: img('a'), es6: '', ca1: grande });
const total = filas();
let v = await B.cargar();
ok(JSON.stringify(v.datos) === JSON.stringify(D0), 'Otro aparato recibe la biblioteca igual, con el orden de las plantillas', v.datos);
ok(v.dibujos.p1 === img('a') && v.dibujos.es6 === '' && v.dibujos.ca1 === grande, 'También los dibujos: uno quitado y uno de 299.900 letras');
ok(registro()[4] === HB && registro()[5].includes('ejercicio p1') && !registro()[5].includes('base64') && !registro()[5].includes('Uno'), '«Registro» dice qué se guarda, sin el contenido');
ok(await A.guardar(D0, { p1: img('a') }) === '', 'Guardar lo mismo no envía nada');
const revuelto = copia(D0); revuelto.propios.p1 = Object.fromEntries(Object.entries({ ...D0.propios.p1, extra: '' }).reverse()); revuelto.mias['+Goma'].reverse();
ok(await A.guardar(revuelto) === '', 'Los campos en otro orden o vacíos no cuentan como cambio');
const iguales = llamar('guardarBibliotecaEjerciciosWeb', [{ t: 'favorito', k: 'cu1', d: '1' }, { t: 'favorito', k: 'no-esta', d: null }]);
ok(iguales.ok && filas() === total && iguales.datos.detalle === 'sin cambios', 'Repetir un envío en el servidor no da error ni duplica');
await B.cargar(); B.llamadas.length = 0;
await B.cargar();
ok(Object.keys(B.llamadas[0].r.datos.dibujos).length === 0, 'Los dibujos que el aparato ya tiene no se vuelven a bajar');
B.recargar(); B.llamadas.length = 0; v = await B.cargar();
ok(Object.keys(B.llamadas[0].r.datos.dibujos).length === 0 && v.dibujos.ca1 === grande, 'Tampoco tras cerrar y abrir la app');

const a1 = copia(D0), b1 = copia(D0);
a1.propios.p1.n = 'Uno de A'; b1.propios.p2.n = 'Dos de B'; b1.favs.push('ho1'); a1.favs = ['cu1'];
ok(await A.guardar(a1) === '+ejercicio p1, -favorito p1', 'Se envía solo lo que cambia');
await B.guardar(b1);
v = (await aparato().cargar()).datos;
ok(v.propios.p1.n === 'Uno de A' && v.propios.p2.n === 'Dos de B' && v.favs.join() === 'cu1,ho1', 'Dos personas a la vez no se pisan', v);

await A.cargar(); const antes = (await A.cargar()).datos, con = copia(antes); con.propios.p9 = ej('p9', 'Nueve');
A.falla = 'despues';
ok(/conexión/.test(await A.guardar(con, { p9: img('9') })), 'Si falla la conexión, el generador recibe el error');
A.falla = null; const fin = filas();
ok(await A.guardar(con, { p9: img('9') }) === '+dibujo p9, +ejercicio p9' && filas() === fin, 'Reintentar tras un envío que sí llegó repite lo mismo sin duplicar');
const sin = copia(antes); A.falla = 'despues'; const otro = copia(con); otro.propios.p10 = ej('p10', 'Diez');
await A.guardar(otro, { p10: img('8') }); A.falla = null;
await A.guardar(sin, { p10: null, p9: null });
v = await aparato().cargar();
ok(!v.datos.propios.p10 && !v.datos.propios.p9 && !('p10' in v.dibujos) && !('p9' in v.dibujos), 'Deshacer tras un envío dudoso lo quita de verdad');
const t = A.guardar(con), u = A.guardar(sin); await t; await u;
ok(!(await aparato().cargar()).datos.propios.p9, 'Dos envíos seguidos llegan en orden');

const muchos = copia(sin), dib = {};
for (let i = 0; i < 400; i++) muchos.propios['m' + i] = ej('m' + i, 'M' + i);
for (let i = 0; i < 40; i++) dib['m' + i] = img(String(i % 10), 200000);
A.llamadas.length = 0; await A.guardar(muchos, dib);
ok(A.envios().length > 3 && A.envios().every(x => x.datos[0].length <= 200 && JSON.stringify(x.datos).length < 3e6), 'Una biblioteca grande va en varios envíos (' + A.envios().length + ')');
const C = aparato(); v = await C.cargar();
ok(Object.keys(v.datos.propios).length === 402 && Object.keys(v.dibujos).length === 43 && v.dibujos.m39 === dib.m39 && C.llamadas.length > 1, 'Y otro aparato la baja entera, en ' + C.llamadas.length + ' veces');
await C.guardar(D0);
v = await aparato().cargar();
ok(JSON.stringify(Object.keys(v.datos.propios).sort()) === '["p1","p2"]' && v.datos.favs.slice().sort().join() === 'cu1,p1' && v.dibujos.m39 === dib.m39, '«Recuperar copia» con muchos elementos menos deja justo esos');
const malosB = { 'tipo desconocido': { t: 'otro', k: 'x', d: '1' }, 'tipo heredado': { t: 'constructor', k: 'x', d: '1' }, 'ID raro': { t: 'ejercicio', k: 'a b', d: '{}' }, 'nombre de 101': { t: 'plantilla', k: 'x'.repeat(101), d: '{}' },
  'dibujo que no es imagen': { t: 'dibujo', k: 'x', d: 'data:text/html;base64,AAAA' }, 'dibujo demasiado grande': { t: 'dibujo', k: 'x', d: img('A', 300000) }, 'datos que no se entienden': { t: 'ejercicio', k: 'x', d: '{' } };
const nB = filas();
for (const [n, c] of Object.entries(malosB)) ok(!llamar('guardarBibliotecaEjerciciosWeb', [{ t: 'favorito', k: 'z', d: '1' }, c]).ok && filas() === nB, 'Rechaza el envío entero: ' + n);
const rara = copia(D0); rara.propios.__proto__x = ej('__proto__x', 'Raro');
await C.cargar(); await C.guardar(rara);
hojas[HB].filas[1][4] = 'tocado a mano'; hojas[HB].filas[2][1] = 'tocado';
ok((await aparato().cargar()).datos !== null, 'Filas estropeadas a mano no impiden abrir la biblioteca');
sesion = null;
ok(['obtener', 'guardar'].every(a => llamar(a + 'BibliotecaEjerciciosWeb', []).codigo === 'SESION'), 'Sin entrar en la app no se lee ni se cambia la biblioteca');
ok(bloqueos === 0, 'No queda ningún bloqueo puesto al terminar');

console.log(fallos ? '\nFallan ' + fallos + ' de ' + pruebas + '.' : '\nTodo en orden: ' + pruebas + ' pruebas.');
process.exit(fallos ? 1 : 0);
