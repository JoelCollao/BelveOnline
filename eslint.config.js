// Reglas de dependencia entre capas (SDD §2.4) verificadas en CI
import tseslint from 'typescript-eslint';
import importPlugin from 'eslint-plugin-import';
import reactHooks from 'eslint-plugin-react-hooks';

const zone = (target, from, message) => ({ target, from, message });

export default tseslint.config(
  { ignores: ['dist', 'dist-e2e', '.wrangler', 'old', 'node_modules', 'src/generated', 'reference', 'test-results', 'playwright-report'] },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { import: importPlugin, 'react-hooks': reactHooks },
    settings: { 'import/resolver': { node: { extensions: ['.ts', '.tsx', '.js', '.json'] } } },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-explicit-any': 'off',
      'import/no-restricted-paths': ['error', { zones: [
        zone('./src/core', ['./src/behaviors', './src/adapters', './src/components', './src/app', './node_modules/react', './node_modules/react-dom'], 'core/ es TS puro (A-1)'),
        zone('./src/behaviors', ['./src/adapters', './src/components', './src/app', './node_modules/react'], 'behaviors/ no importa frameworks (A-2)'),
        zone('./src/adapters/storage', ['./src/components', './node_modules/react'], ''),
        zone('./src/adapters/catalog', ['./src/components', './node_modules/react'], ''),
        zone('./src/adapters/react', ['./src/components'], ''),
        zone('./src/components', ['./src/adapters/storage', './src/adapters/catalog'], 'se inyectan en bootstrap (A-5)'),
        zone('./worker', ['./src/components', './src/behaviors', './src/adapters', './src/app'], 'el Worker solo usa core/'),
        zone('./scripts', ['./src/components', './src/behaviors', './src/adapters/react'], ''),
      ] }],
    },
  },
  {
    files: ['src/core/**/*.ts'],
    rules: { 'no-restricted-globals': ['error', 'window', 'document', 'localStorage', 'navigator', 'location', 'matchMedia'] },
  },
);
