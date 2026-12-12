# Agent instructions

开始任何开发、修 bug 或审查之前，先读并遵循 `.cursor/skills/poteto-mode/SKILL.md`，按它匹配到的 playbook 执行。不要等有人输入 `/poteto-mode`。在 Agents 窗口里，可以把 `/poteto-mode` 设为 custom mode，让它在后续每一轮都留在上下文里。

启动子代理时，按 `poteto-mode` 的要求，让子代理先读该技能目录下的 `worker.md`。交给 `poteto-agent` 的提示必须带上本仓库 `.cursor/skills/poteto-mode/SKILL.md` 的绝对路径。子代理定义在 `.cursor/agents/`。

各角色使用的模型以本仓库 `.cursor/rules/pstack-models.mdc` 为准。技能正文若写着读取 `~/.cursor/rules/pstack-models.mdc`，在本仓库仍使用项目这份的角色行。所有角色都不用 `-fast`。凡用 Grok 4.7，上下文必须是 256k。不必为了本仓库再运行 `/setup-pstack`。

需求门禁：先核对需求是否符合本仓库的规格，以及验收标准是否足够细、是否正确。不满足就直接拒绝，指出哪些部分不满足，以及还要补哪些验收标准。不要开始实现。

下面这一种请求不适用上一段拒绝。请求只给了一个接口文档地址，目的是按该文档实现子命令。这类请求包括帮助中心 URL，例如 `https://help.polyv.net/vod/api/...` 或 `https://help.polyv.net/#/live/api/...`，以及 Slack 里只贴了该地址的 @Build。先读并遵循 `.cursor/skills/api-doc-to-command/SKILL.md`。验收标准由该 skill 根据文档整理。不要因为提示词里没有验收标准就拒绝，也不要向用户索要验收标准。其他需求仍然走上一段门禁。

改动完成后，用 `.cursor/skills/verify-polyv-live-cli/SKILL.md` 验收，再开拉取请求。按接口文档实现子命令时，验收改走 `.cursor/skills/api-doc-to-command/SKILL.md`。`.cursor/skills/verify-polyv-live-cli/SKILL.md` 不覆盖 `packages/vod-cli`，点播不能把它的通过当作验收。验收通过并且代码审查通过后，再开拉取请求。不要合并该拉取请求。
