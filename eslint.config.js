const parser = require('@typescript-eslint/parser');
const typescript = require('@typescript-eslint/eslint-plugin');
const n8n = require('eslint-plugin-n8n-nodes-base');

module.exports = [{
  files: ['nodes/**/*.ts', 'credentials/**/*.ts'],
  languageOptions: { parser },
  plugins: { '@typescript-eslint': typescript, 'n8n-nodes-base': n8n },
  rules: {
    ...typescript.configs.recommended.rules,
    '@typescript-eslint/no-explicit-any': 'off',
    '@typescript-eslint/no-require-imports': 'off',
    'n8n-nodes-base/node-param-description-miscased-url': 'error',
  },
}];
