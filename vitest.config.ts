import { defineVitestConfig } from '@uilo/config';

export default defineVitestConfig({
  optimizeDeps: { include: ['vue-router'] },
});
