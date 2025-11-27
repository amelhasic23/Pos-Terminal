import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    timeout: 30000,
    setupFiles: ['./test-setup.js'],
    testTimeout: 10000,
    hookTimeout: 10000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/**',
        '**/*.test.js',
        '**/*.config.js',
        'dist/**',
        'coverage/**',
        '*.bat',
        '*.html',
        '*.md'
      ],
      thresholds: {
        functions: 70,
        lines: 70,
        statements: 70
      }
    }
  }
});
