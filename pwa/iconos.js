// pwa/iconos.js — Iconos de la app instalable (CONTEXTO.md, sección 20), sin dependencias.
// Desde el 4-dic-2026 los iconos son archivos ya hechos en pwa/iconos/ (tablilla azul con hoja, cruz roja y tick verde,
// estilo MaterialOS, de la skill «iconos-app»): icono.svg, icono-192.png e icono-512.png con fondo transparente, e
// icono-maskable-512.png y apple-touch-icon.png con fondo liso a sangre para Android y Apple, del color BARRA (5-dic-2026,
// regenerados con «iconos_fabio.py <salida> fisioterapia #f8f9fa» de la skill), para que la pantalla de carga no muestre
// ningún cuadrado. Para cambiar el icono basta con sustituir esos cinco archivos; si cambia BARRA, hay que regenerar esos
// dos PNG. Antes se dibujaba aquí por código (cruz con latido sobre gris, 9-nov-2026).
// BARRA es el fondo de la app (--md-bg claro) y el de la barra de la ventana; pwa/manifest.json lo repite en theme_color
// y background_color, y pwa/build.js lo pone de fondo en el <html> de index.html: si cambia uno, cambia el resto.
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
