const { colorNames, fontFamily, typeScale } = require('./theme/tokens');

const colors = Object.fromEntries(
  colorNames.map((name) => [name, `rgb(var(--color-${name}) / <alpha-value>)`]),
);

const fontSize = Object.fromEntries(
  Object.entries(typeScale).map(([name, [size, lineHeight]]) => [
    name,
    [`${size}px`, { lineHeight: `${lineHeight}px` }],
  ]),
);

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx}', './components/**/*.{js,jsx}'],
  presets: [require('nativewind/preset')],
  // 'class' lets the user's choice (Claro/Oscuro/Sistema) override the system theme.
  darkMode: 'class',
  theme: {
    extend: {
      colors,
      fontSize,
      fontFamily: {
        sans: [fontFamily.regular],
        'sans-bold': [fontFamily.bold],
      },
      borderRadius: { card: '24px', control: '16px', sheet: '28px' },
      minHeight: { touch: '48px', control: '56px' },
      minWidth: { touch: '48px' },
    },
  },
  plugins: [],
};
