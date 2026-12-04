// pwa/iconos.js — Iconos de la app instalable (CONTEXTO.md, sección 20), sin dependencias.
// Desde el 4-dic-2026 los iconos son archivos ya hechos en pwa/iconos/ (tablilla azul con hoja, cruz roja y tick verde,
// estilo MaterialOS, de la skill «iconos-app»): icono.svg, icono-192.png e icono-512.png con fondo transparente, e
// icono-maskable-512.png y apple-touch-icon.png con fondo liso a sangre para Android y Apple. Para cambiar el icono basta
// con sustituir esos cinco archivos. Antes se dibujaba aquí por código (cruz con latido sobre gris, 9-nov-2026).
// BARRA es el color de la barra de la ventana (--md-bg claro); pwa/manifest.json lo repite en theme_color: si cambia uno,
// cambia el otro. Lo usa pwa/build.js.
'use strict';
const fs = require('fs'), p = require('path');

const BARRA = '#f8f9fa';   // barra de la ventana (Windows pone la letra en oscuro)
const ARCHIVOS = ['icono.svg', 'icono-192.png', 'icono-512.png', 'icono-maskable-512.png', 'apple-touch-icon.png'];

/** { 'icono.svg': Buffer, 'icono-192.png': Buffer, … } leídos de pwa/iconos/. */
module.exports = function iconos() {
  const salida = {};
  ARCHIVOS.forEach(function (n) { salida[n] = fs.readFileSync(p.join(__dirname, 'iconos', n)); });
  return salida;
};
module.exports.color = BARRA;
