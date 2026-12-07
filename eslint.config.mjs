import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

export default [
  { ignores: ['.next*/**', '.playwright-cli/**', '.vercel/**', 'coverage/**', 'out/**', 'videos/**', 'next-env.d.ts', 'Native/**'] },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  // Las pruebas usan require para sustituir funciones de Next antes de cargar el código.
  { files: ['scripts/**/*.ts'], rules: { '@typescript-eslint/no-require-imports': 'off' } },
  // `astryx theme build` genera estos archivos.
  { files: ['**/themes/cluster-academia/cluster-academia.d.ts'], rules: { '@typescript-eslint/triple-slash-reference': 'off' } },
];
