// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/coverage/**',
      '**/node_modules/**',
      '**/.expo/**',
      'apps/mobile/android/**',
      'apps/mobile/ios/**',
      '**/build/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    // Config plugins de Expo: CommonJS ejecutado por Node durante `expo prebuild`.
    files: ['apps/mobile/plugins/**/*.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { require: 'readonly', module: 'writable', __dirname: 'readonly' },
    },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    rules: {
      // Evitar que datos sensibles (p. ej. coordenadas) acaben en logs por descuido.
      'no-console': 'error',
    },
  },
);
