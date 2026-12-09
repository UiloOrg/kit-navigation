import createPreset, { DEFAULT_COMMIT_TYPES } from 'conventional-changelog-conventionalcommits';

const SECTION = {
  feat: '新功能',
  fix: '缺陷修复',
  perf: '性能优化',
  revert: '回滚',
  docs: '文档',
  style: '样式',
  chore: '杂项',
  refactor: '重构',
  test: '测试',
  build: '构建',
  ci: '持续集成',
};

const types = DEFAULT_COMMIT_TYPES.map((type) => ({ ...type, section: SECTION[type.type] ?? type.section }));

export default createPreset({
  types,
  formatNoteTitle: (context, title) => (/breaking/i.test(title) ? '破坏性变更' : title),
});
