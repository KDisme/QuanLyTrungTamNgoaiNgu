module.exports = {
  root: true,
  env: { browser: true, es2022: true },
  parser: '@typescript-eslint/parser',
  parserOptions: { sourceType: 'module', ecmaVersion: 'latest', ecmaFeatures: { jsx: true } },
  plugins: ['react-hooks'],
  ignorePatterns: ['dist/', 'node_modules/'],
  rules: {
    'react-hooks/rules-of-hooks': 'error',
    'no-dupe-keys': 'error',
    'no-duplicate-case': 'error',
    'no-fallthrough': 'error',
    'no-unreachable': 'error',
    'no-async-promise-executor': 'error',
    'no-unsafe-finally': 'error',
    'no-cond-assign': 'error',
    'no-self-assign': 'error',
    'use-isnan': 'error',
    'valid-typeof': 'error',
    'no-debugger': 'error'
  }
};
