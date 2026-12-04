const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
    {
    ignores: [
        'allure-results/',
        'allure-report/',
        'test-results/', 
        'cypress/videos/',
        'cypress/screenshots/'
        ],
    },
    js.configs.recommended,
    {
    languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'commonjs',
    globals: {
        ...globals.node,
        ...globals.jest,
    },
    },
    rules: {
    'no-unused-vars': ['error', { args: 'none' }],
    'no-undef': 'error',
    'eqeqeq': 'error',
    'semi': ['error', 'always']
    }
},
{
    files: ['cypress/**/*.js'],
    languageOptions: {
        sourceType: 'module',
        globals: {
            cy: 'readonly',
            Cypress: 'readonly'
        }
    }
},
];