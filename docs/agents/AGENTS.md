# Uilo Agent Rules

> 规则父仓：规则正文只写 `core/`、`testing/`、`frontend/`、`security/`、`identity/`、`release/`、`desktop/`、`api/`、`workspace/` 九个主题子仓；`workspace/` 只被根仓、kit、cli 等父仓引用，叶子子仓不引入。
> 使用侧只挂载规则并生成 `AGENTS.md`，不在本仓写项目差异、红线或门禁；这些在根 `AGENTS.project.md`。

## 结构

- `README.md`：主题子仓清单与使用说明。
- `docs/agents/README.md`：体系说明、使用、优势对比与接入。
- 每个专题以 Skill frontmatter（`name` + `description`）开头；首屏结论建议前置，不强制。

## 使用侧

- 所有子仓的 `docs/agents/<主题>` 在 `.gitmodules` 注册为 `agent-rules-<主题>` submodule。
- 父仓内 `pnpm rules:link` 转相对软链节省空间，注册与 gitlink 保留；独立 clone 用 `--recurse-submodules`。
- 每仓 `AGENTS.project.md` + `AGENTS.local.md` + `docs/` 规则索引，由 `uilo-agents-md fix --only agents` 生成 `AGENTS.md`；产物加入 `.gitignore`。

## 校验

```bash
pnpm test:rules                  # 规则父仓：check --only rules
uilo-agents-md check                 # 使用侧：只读聚合校验
uilo-agents-md check --only agents --workspace # 校验 AGENTS.md 与嵌套子库索引
uilo-agents-md fix --only agents --workspace   # 使用侧：显式生成/同步 AGENTS.md
```

## 维护

- 规则变更只在主题子仓提交；随后更新使用侧 submodule 指针。
- 新增专题靠 frontmatter `description` 自动进入索引；README 只维护使用与引入说明。
- 不再维护第二份项目规则副本；项目规则只写根 `AGENTS.project.md`。
- GitHub 操作现取 `TOK=$(security find-generic-password -s uilo-github-mcp -w)`，禁止回显/落文件。
