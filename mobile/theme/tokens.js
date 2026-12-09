// Design tokens from the "Guía de diseño (UI)" in specs/001-garbage-truck-tracking/plan.md.
// Single source of truth: global.css repeats these values as CSS variables (a test checks they
// match) and the map WebView receives them through setTheme.
// Forest green palette of docs/diseno/nuevo/ (not neon). `route` is the bright green of the
// route line on the map only; `brand` is the deep green of the waves, the icon and the panel's
// sidebar. Every text pair meets WCAG AA (__tests__/themeTokens.test.js).
const light = {
  primary: '#1B6B3A',
  'on-primary': '#FFFFFF',
  'primary-container': '#E1F2E5',
  'on-primary-container': '#0E3B20',
  accent: '#2E8B4E',
  route: '#2BD35F',
  brand: '#14532D',
  'on-brand': '#FFFFFF',
  background: '#F3F7F3',
  surface: '#FFFFFF',
  'surface-variant': '#EDF4EE',
  'on-surface': '#16211A',
  'on-surface-variant': '#48554C',
  outline: '#7B877E',
  divider: '#E0E8E2',
  warning: '#7A4A00',
  'warning-container': '#FFF0D6',
  danger: '#B3261E',
  'danger-container': '#F9DEDC',
  neutral: '#5D665F',
};

const dark = {
  primary: '#7CD69A',
  'on-primary': '#06341A',
  'primary-container': '#1D4A2E',
  'on-primary-container': '#CDEFD6',
  accent: '#7CD69A',
  route: '#4BE47F',
  brand: '#0F3D22',
  'on-brand': '#E6F5EA',
  background: '#0D1510',
  surface: '#17211A',
  'surface-variant': '#213026',
  'on-surface': '#E4ECE6',
  'on-surface-variant': '#B1BEB4',
  outline: '#8A978D',
  divider: '#2B3A30',
  warning: '#FFB95C',
  'warning-container': '#4A3000',
  danger: '#F2B8B5',
  'danger-container': '#8C1D18',
  neutral: '#A6B0A8',
};

// Truck states: always icon + text + color (plan.md, "Estados del camión").
const statusColors = {
  on_route: 'primary',
  no_signal: 'warning',
  out_of_service: 'neutral',
  idle: 'neutral',
  passed: 'neutral',
  no_truck: 'neutral',
};

const fontFamily = {
  regular: 'AtkinsonHyperlegible_400Regular',
  bold: 'AtkinsonHyperlegible_700Bold',
};

// [size px, line height px]
const typeScale = {
  display: [34, 40],
  title: [26, 32],
  heading: [20, 26],
  body: [18, 26],
  label: [18, 24],
  caption: [15, 20],
};

const colorNames = Object.keys(light);

module.exports = { light, dark, statusColors, fontFamily, typeScale, colorNames };
