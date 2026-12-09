// Builds every brand image of the app and the panel from the design in docs/diseno/nuevo/.
// Run from mobile/: node scripts/build-brand-images.js
// Uses sharp from backend/node_modules (no extra dependency for the app).
//
// - logo.png: the green truck with leaves and "Truck On Route", cut out of splash.jpeg (the sky
//   behind it is removed with a flood fill from the borders, so the white cab stays).
// - icon.png / adaptive-icon.png / favicon: the same truck with leaves, without text, redrawn
//   simple (white cab, green body, two leaves) on forest green so it reads at 48 px.
// - city-background.jpg: the photo of the city from splash.jpeg (default of CITY_BACKGROUND_URL).
// - leaves-corner.png, leaves-sprig.png, waves.png: decorations of the screens.
const path = require('node:path');
const sharp = require(path.resolve(__dirname, '../../backend/node_modules/sharp'));

const ROOT = path.resolve(__dirname, '..', '..');
const SPLASH = path.join(ROOT, 'docs', 'diseno', 'nuevo', 'splash.jpeg');
const mobile = (name) => path.join(ROOT, 'mobile', 'assets', 'images', name);
const admin = (...parts) => path.join(ROOT, 'admin-web', ...parts);

const FOREST = '#14532D';

// The truck mark, 96 × 96, facing right. Same drawing for the app icon and the panel.
const MARK = `
  <path d="M12 56C10 35 28 19 52 18" fill="none" stroke="#9FE0B0" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M55 25C54 12 64 5 82 5C83 19 72 27 55 25Z" fill="#7ED79A"/>
  <path d="M60 31C67 23 78 23 88 27C81 35 69 36 60 31Z" fill="#C3F0CF"/>
  <path d="M57 25L74 10" stroke="${FOREST}" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>
  <rect x="11" y="35" width="43" height="27" rx="5" fill="#5CC27A"/>
  <g fill="none" stroke="#FFFFFF" stroke-width="2.8" stroke-linecap="round">
    <path d="M25.5 46.5a7.5 7.5 0 0 1 13-3.5"/><path d="M39.5 50.5a7.5 7.5 0 0 1-13 3.5"/>
  </g>
  <path d="M36 39.5l5 3.6-5.6 2.2Z M29 57.5l-5-3.6 5.6-2.2Z" fill="#FFFFFF"/>
  <path d="M56 37h14c2.5 0 4 1 5.2 2.8L84 51v11H56Z" fill="#FFFFFF"/>
  <path d="M60 41h10l6.5 9.5H60Z" fill="${FOREST}"/>
  <rect x="9" y="60" width="77" height="4.5" rx="2.25" fill="#DDF3E4"/>
  <circle cx="24" cy="67" r="6" fill="#0B2E19" stroke="#FFFFFF" stroke-width="2.6"/>
  <circle cx="39" cy="67" r="6" fill="#0B2E19" stroke="#FFFFFF" stroke-width="2.6"/>
  <circle cx="73" cy="67" r="6" fill="#0B2E19" stroke="#FFFFFF" stroke-width="2.6"/>`;

const svg = (viewBox, body) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${body}</svg>`);

const markOn = (background) => svg('0 0 96 96', `${background}<g transform="translate(0 4)">${MARK}</g>`);
const squareIcon = markOn(`<rect width="96" height="96" fill="${FOREST}"/>`);
const roundedIcon = markOn(`<rect width="96" height="96" rx="22" fill="${FOREST}"/>`);
// Android shows the central 66 % of the adaptive foreground.
const adaptiveIcon = svg('0 0 96 96', `<g transform="translate(17 19) scale(0.65)">${MARK}</g>`);

// Corner of the splash and login: a dark green band with two leaves (top-left corner).
const LEAVES_CORNER = svg(
  '0 0 240 240',
  `<path d="M0 0H200C150 30 90 40 40 110C24 132 10 160 0 190Z" fill="${FOREST}"/>
   <path d="M0 0H130C100 25 50 45 0 120Z" fill="#1F7A43"/>
   <path d="M18 150C14 110 40 82 86 74C92 116 64 146 18 150Z" fill="#5CC27A"/>
   <path d="M22 146L80 80" stroke="#D9F5E0" stroke-width="3" stroke-linecap="round"/>
   <path d="M30 196C40 170 66 160 98 168C86 196 60 206 30 196Z" fill="#9FE0B0"/>
   <path d="M34 194L94 170" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/>`,
);

// Small sprig for the header cards (Calendario, Ayuda).
const LEAVES_SPRIG = svg(
  '0 0 120 120',
  `<path d="M60 112C60 80 64 56 80 30" stroke="#3E9B5A" stroke-width="3" fill="none" stroke-linecap="round"/>
   <path d="M78 34C76 14 92 4 116 4C116 26 100 38 78 34Z" fill="#5CC27A"/>
   <path d="M62 70C46 52 22 52 4 60C18 80 42 84 62 70Z" fill="#9FE0B0"/>
   <path d="M66 56C74 38 92 32 110 38C102 58 84 64 66 56Z" fill="#7ED79A"/>`,
);

// Bottom waves of the splash and the login card: three greens.
const WAVES = svg(
  '0 0 400 120',
  `<path d="M0 40C80 0 160 70 260 40C320 22 360 18 400 30V120H0Z" fill="#B9E6C6"/>
   <path d="M0 70C90 30 170 100 270 66C330 46 370 52 400 60V120H0Z" fill="#3E9B5A"/>
   <path d="M0 96C100 70 190 118 290 92C340 80 375 84 400 90V120H0Z" fill="${FOREST}"/>`,
);

/** Cuts the logo out of the splash: everything sky-like that touches the border goes away. */
async function cutLogo() {
  const { data, info } = await sharp(SPLASH)
    .extract({ left: 125, top: 195, width: 490, height: 515 })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const px = (i) => [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];
  const skyLike = (c) => {
    const max = Math.max(...c);
    const min = Math.min(...c);
    const greenish = c[1] > c[0] + 12 && c[1] > c[2] + 4;
    return max - min < 38 && min > 140 && !greenish;
  };
  const background = new Uint8Array(W * H);
  const stack = [];
  for (let x = 0; x < W; x += 1) stack.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y += 1) stack.push(y * W, y * W + W - 1);
  const seeds = stack.splice(0).filter((i) => skyLike(px(i)));
  for (const i of seeds) {
    background[i] = 1;
    stack.push(i);
  }
  while (stack.length) {
    const i = stack.pop();
    const x = i % W;
    const y = (i / W) | 0;
    const c = px(i);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx;
      if (background[j]) continue;
      const d = px(j);
      const diff = Math.abs(d[0] - c[0]) + Math.abs(d[1] - c[1]) + Math.abs(d[2] - c[2]);
      if (skyLike(d) && diff < 30) {
        background[j] = 1;
        stack.push(j);
      }
    }
  }
  // Holes of the letters (o, R, e) do not touch the border; below the truck there is no white.
  for (let i = W * 305; i < W * H; i += 1) if (skyLike(px(i))) background[i] = 1;

  const mask = Buffer.alloc(W * H);
  for (let i = 0; i < W * H; i += 1) mask[i] = background[i] ? 0 : 255;
  const alpha = await sharp(mask, { raw: { width: W, height: H, channels: 1 } })
    .blur(0.8)
    .extractChannel(0)
    .raw()
    .toBuffer();
  const rgba = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i += 1) {
    rgba[i * 4] = data[i * 3];
    rgba[i * 4 + 1] = data[i * 3 + 1];
    rgba[i * 4 + 2] = data[i * 3 + 2];
    rgba[i * 4 + 3] = alpha[i];
  }
  // Dark theme and photo backgrounds: the dark green letters ("Truck On Route") turn light
  // green (logo-dark) or white (logo-white); the truck and the leaves keep their colors.
  const recolor = (light) => {
    const out = Buffer.from(rgba);
    for (let y = 300; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        const i = (y * W + x) * 4;
        if (out[i + 3] === 0) continue;
        const lum = 0.2126 * out[i] + 0.7152 * out[i + 1] + 0.0722 * out[i + 2];
        if (lum > 150) continue;
        const t = Math.min(1, (150 - lum) / 70);
        for (let c = 0; c < 3; c += 1) out[i + c] = Math.round(out[i + c] * (1 - t) + light[c] * t);
      }
    }
    return out;
  };
  const finish = (buffer) =>
    sharp(buffer, { raw: { width: W, height: H, channels: 4 } })
      .trim()
      .resize({ width: 720, kernel: 'lanczos3' })
      .png()
      .toBuffer();
  return {
    logo: await finish(rgba),
    logoDark: await finish(recolor([205, 239, 214])),
    logoWhite: await finish(recolor([255, 255, 255])),
  };
}

(async () => {
  const { logo, logoDark, logoWhite } = await cutLogo();
  const small = { palette: true, quality: 95, compressionLevel: 9 };
  await sharp(logo).png(small).toFile(mobile('logo.png'));
  await sharp(logoDark).png(small).toFile(mobile('logo-dark.png'));
  await sharp(logoWhite).png(small).toFile(mobile('logo-white.png'));
  await sharp(logo).png(small).toFile(admin('src', 'assets', 'logo.png'));
  // Native splash: the logo centered with room around it (expo-splash-screen scales it).
  await sharp(logo)
    .resize({ width: 640 })
    .extend({ top: 120, bottom: 120, left: 112, right: 112, background: '#00000000' })
    .png(small)
    .toFile(mobile('splash-icon.png'));

  // City photo: the square and the kiosk, below the slogan and above "Cargando…".
  const city = sharp(SPLASH)
    .extract({ left: 0, top: 778, width: 738, height: 484 })
    .resize({ width: 1080, kernel: 'lanczos3' })
    .jpeg({ quality: 82, mozjpeg: true });
  await city.clone().toFile(mobile('city-background.jpg'));
  await city.clone().toFile(admin('src', 'assets', 'city-background.jpg'));

  await sharp(squareIcon, { density: 1200 }).resize(1024, 1024).png().toFile(mobile('icon.png'));
  await sharp(adaptiveIcon, { density: 1200 })
    .resize(1024, 1024)
    .png()
    .toFile(mobile('adaptive-icon.png'));
  await sharp(roundedIcon, { density: 600 }).resize(512, 512).png().toFile(mobile('logo-mark.png'));
  await sharp(roundedIcon, { density: 300 }).resize(64, 64).png().toFile(admin('public', 'favicon.png'));

  await sharp(LEAVES_CORNER, { density: 300 }).resize(480, 480).png().toFile(mobile('leaves-corner.png'));
  await sharp(LEAVES_SPRIG, { density: 300 }).resize(240, 240).png().toFile(mobile('leaves-sprig.png'));
  await sharp(WAVES, { density: 300 }).resize(1200, 360).png().toFile(mobile('waves.png'));

  // White → transparent, top to bottom; tinted with the theme's background where it is used.
  const FADE = svg(
    '0 0 64 256',
    '<defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="64" height="256" fill="url(#f)"/>',
  );
  // 64 px wide: a very narrow image stretched to the screen can blur its side edges.
  await sharp(FADE).resize(64, 256).png().toFile(mobile('fade.png'));

  const fs = require('node:fs');
  fs.writeFileSync(admin('public', 'favicon.svg'), roundedIcon);
  fs.writeFileSync(
    admin('src', 'assets', 'logo-mark.svg'),
    markOn(`<rect width="96" height="96" rx="22" fill="${FOREST}"/>`),
  );
  console.log('Imágenes de marca generadas (app y panel)');
})();
