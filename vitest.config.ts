import { defineConfig } from 'vitest/config';

export default defineConfig({
  optimizeDeps: { include: ['vue', 'vue-router'] },
  test: {
    include: ['tests/**/*.test.ts'],
    fileParallelism: false,
    testTimeout: 10000,
    browser: {
      enabled: true,
      provider: 'playwright',
      name: 'chromium',
      headless: true,
      screenshotFailures: false,
    },
  },
});
