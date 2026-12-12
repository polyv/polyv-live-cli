# Agent instructions

开始任何开发、修 bug 或审查之前，先读并遵循 `.cursor/skills/poteto-mode/SKILL.md`，按它匹配到的 playbook 执行。不要等有人输入 `/poteto-mode`。在 Agents 窗口里，可以把 `/poteto-mode` 设为 custom mode，让它在后续每一轮都留在上下文里。

启动子代理时，按 `poteto-mode` 的要求，让子代理先读该技能目录下的 `worker.md`。交给 `poteto-agent` 的提示必须带上本仓库 `.cursor/skills/poteto-mode/SKILL.md` 的绝对路径。子代理定义在 `.cursor/agents/`。

各角色使用的模型以本仓库 `.cursor/rules/pstack-models.mdc` 为准。技能正文若写着读取 `~/.cursor/rules/pstack-models.mdc`，在本仓库仍使用项目这份的角色行。所有角色都不用 `-fast`。凡用 Grok 4.7，上下文必须是 256k。不必为了本仓库再运行 `/setup-pstack`。

需求门禁：先核对需求是否符合本仓库的规格，以及验收标准是否足够细、是否正确。不满足就直接拒绝，指出哪些部分不满足，以及还要补哪些验收标准。不要开始实现。

改动完成后，用 `.cursor/skills/verify-polyv-live-cli/SKILL.md` 验收，再开拉取请求。
