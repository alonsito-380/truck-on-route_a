// Design tokens from the "Guía de diseño (UI)" in specs/001-garbage-truck-tracking/plan.md.
// Single source of truth: global.css repeats these values as CSS variables (a test checks they
// match) and the map WebView receives them through setTheme.
const light = {
  primary: '#0B6E35',
  'on-primary': '#FFFFFF',
  'primary-container': '#DDF3E4',
  'on-primary-container': '#0B3D1F',
  accent: '#0BA84A',
  background: '#F4F6F4',
  surface: '#FFFFFF',
  'surface-variant': '#EEF1EE',
  'on-surface': '#1A1C1A',
  'on-surface-variant': '#4A524C',
  outline: '#7A847C',
  divider: '#DDE2DE',
  warning: '#7A4A00',
  'warning-container': '#FFF0D6',
  danger: '#B3261E',
  'danger-container': '#F9DEDC',
  neutral: '#5F6660',
};

const dark = {
  primary: '#5BD68A',
  'on-primary': '#00391A',
  'primary-container': '#12512B',
  'on-primary-container': '#C8F0D5',
  accent: '#5BD68A',
  background: '#101411',
  surface: '#1A201C',
  'surface-variant': '#242B26',
  'on-surface': '#E6EBE7',
  'on-surface-variant': '#B4BDB6',
  outline: '#8A948C',
  divider: '#2E3630',
  warning: '#FFB95C',
  'warning-container': '#4A3000',
  danger: '#F2B8B5',
  'danger-container': '#8C1D18',
  neutral: '#A3ACA5',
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
