// eslint.config.js
// Uses typescript-eslint v8 unified package (already in your package.json).
// Run:  npx eslint src/
// Fix:  npx eslint src/ --fix

import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-explicit-any':  'warn',
      '@typescript-eslint/no-unused-vars':   ['warn', { argsIgnorePattern: '^_' }],
      'no-console':  ['warn', { allow: ['error', 'warn'] }],
      'no-debugger': 'error',
    },
  },
  {
    // Context files export Provider + hooks from same file.
    // react-refresh flags this but it is a known false positive for this pattern.
    files: ['src/**/*Context.tsx', 'src/*Context.tsx'],
    rules: {
      // This rule is injected by the vite react plugin — disable for context files
      'react-refresh/only-export-components': 'off',
    },
  },
  {
    ignores: ['dist/', 'node_modules/'],
  },
);