# 子仓共用规则

> 本目录是共享规则子集（submodule，只读）；`docs/agents.local/` 是本仓独立规则（手写）。

## 加载顺序

1. 读仓库根 `AGENTS.md`：只含差异、命令、强制读取与强制红线。
2. 按 `AGENTS.md` 的「强制读取」清单读本目录对应主题子仓。
3. 读 `docs/agents.local/`（如存在）中的本仓独立规则。
4. 冲突时以本仓 `AGENTS.md` 与 `docs/agents.local/` 的差异为准。

## 更新

- 规则只在规则子仓提交，本仓只更新 submodule 指针。
- 不要手改 `docs/agents/<主题>/`。
