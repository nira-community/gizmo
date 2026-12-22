import stylistic from '@stylistic/eslint-plugin';
import globals from 'globals';

export default [
  {ignores: ['.wrangler/**', '.resource-notebooks/**']},
  {
    files: ['**/*.{js,mjs}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {...globals.node, WebSocket: 'readonly'},
    },
    plugins: {'@stylistic': stylistic},
    rules: {
      'curly': ['error', 'all'],
      'eqeqeq': ['error', 'always'],
      'no-var': 'error',
      'prefer-const': 'error',
      'no-undef': 'error',
      'no-unused-vars': ['error', {
        argsIgnorePattern: '^_',
        caughtErrors: 'none',
      }],
      'no-empty': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
      'no-fallthrough': 'error',
      'default-case': 'error',
      '@stylistic/brace-style': ['error', '1tbs'],
      '@stylistic/comma-dangle': ['error', 'always-multiline'],
      '@stylistic/comma-spacing': 'error',
      '@stylistic/eol-last': 'error',
      '@stylistic/indent': ['error', 2, {
        SwitchCase: 1,
        MemberExpression: 2,
        CallExpression: {arguments: 2},
        FunctionDeclaration: {parameters: 2},
        FunctionExpression: {parameters: 2},
      }],
      '@stylistic/keyword-spacing': 'error',
      '@stylistic/max-len': ['error', {
        code: 80,
        ignoreUrls: true,
        ignorePattern: '^import |^export .* from ',
      }],
      '@stylistic/max-statements-per-line': ['error', {max: 1}],
      '@stylistic/no-multiple-empty-lines': ['error', {max: 1, maxEOF: 0}],
      '@stylistic/no-trailing-spaces': 'error',
      '@stylistic/object-curly-spacing': ['error', 'never'],
      '@stylistic/quotes': ['error', 'single', {avoidEscape: true}],
      '@stylistic/semi': ['error', 'always'],
      '@stylistic/space-before-blocks': 'error',
      '@stylistic/spaced-comment': ['error', 'always'],
    },
  },
];
