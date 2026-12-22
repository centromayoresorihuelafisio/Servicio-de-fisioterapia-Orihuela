// comprobar/sintaxis.mjs - Comprueba que el código está completo y bien escrito, antes de publicarlo.
// Pensado para los cambios pegados a mano desde un chat: archivos cortados, llaves que faltan, nombres repetidos o
// frases como «// ... resto del código igual». Solo lee archivos. Lo ejecuta .github/workflows/pwa.yml.
//
// Uso (desde la raíz del proyecto):
//   node pwa/build.js                 antes: monta las páginas completas en pwa/dist/
//   node comprobar/sintaxis.mjs       termina con error si hay algo que corregir

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FUERA = new Set(['node_modules', '.git', '.github', '.claude', 'comprobar', 'pwa', 'sim']);
const DIST = path.join(RAIZ, 'pwa', 'dist');
const errores = [];

function archivos(dir, fuera) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    if (e.isDirectory()) return fuera.has(e.name) ? [] : archivos(path.join(dir, e.name), fuera);
    return [path.join(dir, e.name)];
  });
}
const corto = f => path.relative(RAIZ, f).split(path.sep).join('/');
const leer = f => fs.readFileSync(f, 'utf8');

function compilar(codigo, nombre, linea = 0) {
  try { new vm.Script(codigo, { filename: nombre, lineOffset: linea }); return true; } catch (e) {
    const n = (String(e.stack).match(/:(\d+)\n/) || [])[1];
    errores.push(`${nombre}${n ? ', línea ' + n : ''}: ${e.message}`);
    return false;
  }
}

const fuentes = archivos(RAIZ, FUERA).filter(f => /\.(gs|html)$/.test(f));

// 1. Servidor: cada .gs por separado y luego todos juntos, porque Apps Script los une en un solo programa.
const gs = fuentes.filter(f => f.endsWith('.gs'));
const bien = gs.map(f => compilar(leer(f), corto(f))).every(Boolean);
if (bien) compilar(gs.map(leer).join('\n;\n'), 'todos los .gs juntos (nombre repetido en dos archivos)');
const donde = {};
gs.forEach(f => (leer(f).match(/^(?:async )?function\s+\w+/gm) || []).forEach(m => {
  const n = m.split(/\s+/).pop();
  (donde[n] = donde[n] || []).push(corto(f));
}));
Object.keys(donde).filter(n => donde[n].length > 1).forEach(n => errores.push(`función «${n}» repetida: ${donde[n].join(' y ')}`));

// 2. Frases de relleno que dejan los chats en lugar del código, y etiquetas sin cerrar (archivo cortado).
const RELLENO = /^\s*(?:\/\/|\/\*|<!--)\s*(?:(?:\.{3}|…)|.*(?:resto del (?:código|archivo)|código existente|sin cambios|rest of the code|existing code)[^.…]*(?:\.{3}|…))/i;
fuentes.forEach(f => {
  const texto = leer(f);
  texto.split('\n').forEach((l, i) => { if (RELLENO.test(l)) errores.push(`${corto(f)}, línea ${i + 1}: falta código («${l.trim().slice(0, 70)}»)`); });
});

// Trozos de programación sin <script> propio (JS_Agenda_*, JS_Usuarios_*…): por separado, para decir en cuál está el fallo.
fuentes.filter(f => /JS_\w+\.html$/.test(f) && !/<script\b/i.test(leer(f)))
  .forEach(f => compilar('(async function () {' + leer(f) + '\n})', corto(f)));

// 3. Pantallas: la programación de cada página ya montada y de cada panel.
if (!fs.existsSync(DIST)) errores.push('falta pwa/dist/: ejecuta antes node pwa/build.js');
else archivos(DIST, new Set()).filter(f => f.endsWith('.html')).forEach(f => {
  const texto = leer(f).replace(/<!--[\s\S]*?-->/g, c => c.replace(/[^\n]/g, ' '));
  const sinScripts = texto.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (todo, attrs, codigo, pos) => {
    if (!/\bsrc=|type="(?!text\/javascript|module)/i.test(attrs)) compilar(codigo, corto(f), texto.slice(0, pos).split('\n').length - 1);
    return '';
  });
  if (/<script\b/i.test(sinScripts)) errores.push(`${corto(f)}: hay un <script> sin cerrar (¿archivo cortado?)`);
  const estilos = sinScripts.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  if (/<style\b/i.test(estilos)) errores.push(`${corto(f)}: hay un <style> sin cerrar (¿archivo cortado?)`);
});

if (errores.length) {
  console.log('Hay que corregir:\n' + errores.map(e => '  [FALLO] ' + e).join('\n'));
  process.exit(1);
}
console.log(`Sintaxis en orden: ${gs.length} archivos del servidor y las pantallas montadas.`);
