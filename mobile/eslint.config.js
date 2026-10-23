const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['node_modules/', '.expo/', 'dist/', 'coverage/', 'assets/map/mapHtml.generated.js'],
  },
  {
    rules: {
      'max-lines': ['error', 300],
    },
  },
  {
    files: ['__tests__/**/*.{js,jsx}', 'jest.setup.js'],
    languageOptions: { globals: { ...globals.jest, ...globals.node } },
  },
  {
    files: ['scripts/**/*.js', '*.config.js'],
    languageOptions: { globals: { ...globals.node } },
  },
]);
