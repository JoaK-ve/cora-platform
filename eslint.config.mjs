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
      'apps/familia/android/**',
      'apps/familia/ios/**',
      '**/build/**',
      '**/*.generated.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    rules: {
      // Evitar que datos sensibles (p. ej. coordenadas) acaben en logs por descuido.
      'no-console': 'error',
    },
  },
);
