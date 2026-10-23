module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/__tests__/**/*.test.{js,jsx}'],
  setupFiles: ['<rootDir>/jest.setup.js'],
  collectCoverageFrom: ['services/**/*.js', 'hooks/**/*.js'],
  coverageThreshold: {
    './services/': { lines: 70, functions: 70, branches: 70, statements: 70 },
    './hooks/': { lines: 70, functions: 70, branches: 70, statements: 70 },
  },
};
