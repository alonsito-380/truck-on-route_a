// Builds the app's brand images from the Truck On Route mark (same drawing as the panel's
// admin-web/src/assets/logo-mark.svg). Run from mobile/: node scripts/build-brand-images.js
// Uses sharp from backend/node_modules (no extra dependency for the app).
const path = require('node:path');
const sharp = require(path.resolve(__dirname, '../../backend/node_modules/sharp'));

const GLYPH = `
  <path d="M14 78c14-4 18-14 34-14s22-8 30-18" fill="none" stroke="#C8F0D5" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 9"/>
  <g fill="#FFFFFF">
    <path d="M70 14c-7.2 0-13 5.6-13 12.6C57 36 70 48 70 48s13-12 13-21.4C83 19.6 77.2 14 70 14zm0 17.4a4.8 4.8 0 1 1 0-9.6 4.8 4.8 0 0 1 0 9.6z"/>
    <rect x="13" y="36" width="30" height="22" rx="3"/>
    <path d="M45 42h9.5l7.5 8.4V58H45z"/>
    <circle cx="24" cy="61" r="6"/>
    <circle cx="52" cy="61" r="6"/>
  </g>
  <g fill="#0B6E35">
    <circle cx="24" cy="61" r="2.5"/>
    <circle cx="52" cy="61" r="2.5"/>
    <path d="M48 45h5.4l4.6 5.2H48z"/>
  </g>`;
const GRADIENT = `<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#0BA84A"/><stop offset="1" stop-color="#0B5E2E"/></linearGradient></defs>`;

const svg = (body) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${GRADIENT}${body}</svg>`);

// Square icon (iOS and Android mask it); rounded mark for screens; glyph only for adaptive icons.
const square = svg(`<rect width="96" height="96" fill="url(#bg)"/>${GLYPH}`);
const rounded = svg(`<rect width="96" height="96" rx="24" fill="url(#bg)"/>${GLYPH}`);
// Android keeps the central 66 % of the adaptive foreground visible.
const adaptive = svg(`<g transform="translate(19.2 19.2) scale(0.6)">${GLYPH}</g>`);

const out = (name) => path.join(__dirname, '..', 'assets', 'images', name);

(async () => {
  await sharp(square, { density: 1200 }).resize(1024, 1024).png().toFile(out('icon.png'));
  await sharp(adaptive, { density: 1200 }).resize(1024, 1024).png().toFile(out('adaptive-icon.png'));
  await sharp(rounded, { density: 1200 }).resize(1024, 1024).png().toFile(out('splash-icon.png'));
  await sharp(rounded, { density: 600 }).resize(512, 512).png().toFile(out('logo-mark.png'));
  console.log('Imágenes de marca generadas en assets/images');
})();
