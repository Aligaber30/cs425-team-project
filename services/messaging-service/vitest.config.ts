import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    // Unit tests sit next to the code (src/**/*.spec.ts), e2e tests in test/.
    include: ['src/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
  },
});
