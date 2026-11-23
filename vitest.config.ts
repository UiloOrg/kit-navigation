import { defineVitestConfig } from '@uilo/cli-config';

export default defineVitestConfig({
  optimizeDeps: { include: ['vue-router'] },
});
