import base from '@uilo/lint-config/eslint';

/** 测试文件允许一个文件内多次定义组件（每个用例独立组件）。 */
const testOverrides = {
  files: ['tests/**/*.test.ts'],
  rules: {
    'vue/one-component-per-file': 'off',
  },
};

export default [...(Array.isArray(base) ? base : [base]), testOverrides];
