const fs = require('node:fs');
const path = require('node:path');
const tokens = require('../theme/tokens');

function luminance(hex) {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

// [foreground, background, minimum ratio] — WCAG 2.2 AA (plan.md, Guía de diseño).
const PAIRS = [
  ['on-surface', 'background', 4.5],
  ['on-surface', 'surface', 4.5],
  ['on-surface-variant', 'surface', 4.5],
  ['on-surface-variant', 'background', 4.5],
  ['primary', 'surface', 4.5],
  ['primary', 'background', 4.5],
  ['on-primary', 'primary', 4.5],
  ['on-primary-container', 'primary-container', 4.5],
  ['warning', 'warning-container', 4.5],
  ['danger', 'danger-container', 4.5],
  ['danger', 'surface', 4.5],
  ['neutral', 'surface', 4.5],
  ['neutral', 'surface-variant', 4.5],
  ['primary', 'surface-variant', 4.5],
  ['outline', 'surface', 3],
  ['accent', 'surface', 3],
  ['on-brand', 'brand', 4.5],
];

describe.each([
  ['light', tokens.light],
  ['dark', tokens.dark],
])('%s theme tokens', (_name, colors) => {
  it.each(PAIRS)('%s on %s meets %s:1', (fg, bg, minimum) => {
    expect(contrast(colors[fg], colors[bg])).toBeGreaterThanOrEqual(minimum);
  });
});

describe('global.css', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'global.css'), 'utf8');
  const [lightBlock, darkBlock] = css.split('.dark:root');

  const asRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');

  it.each(tokens.colorNames)('repeats the value of %s from tokens.js', (name) => {
    expect(lightBlock).toContain(`--color-${name}: ${asRgb(tokens.light[name])};`);
    expect(darkBlock).toContain(`--color-${name}: ${asRgb(tokens.dark[name])};`);
  });
});

// Login card in dark mode: translucent deep green (bg-brand/80) over a dark photo.
describe('dark login card', () => {
  it.each([
    ['on-surface', 4.5],
    ['primary', 4.5],
    ['on-primary-container', 4.5],
  ])('%s on brand meets %s:1', (fg, minimum) => {
    expect(contrast(tokens.dark[fg], tokens.dark.brand)).toBeGreaterThanOrEqual(minimum);
  });
});
