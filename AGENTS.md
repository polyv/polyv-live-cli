# Agent instructions

开始任何开发、修 bug 或审查之前，先读并遵循 `.cursor/skills/poteto-mode/SKILL.md`，按它匹配到的 playbook 执行。不要等有人输入 `/poteto-mode`。在 Agents 窗口里，可以把 `/poteto-mode` 设为 custom mode，让它在后续每一轮都留在上下文里。

启动子代理时，按 `poteto-mode` 的要求，让子代理先读该技能目录下的 `worker.md`。交给 `poteto-agent` 的提示必须带上本仓库 `.cursor/skills/poteto-mode/SKILL.md` 的绝对路径。子代理定义在 `.cursor/agents/`。

各角色使用的模型以本仓库 `.cursor/rules/pstack-models.mdc` 为准。技能正文若写着读取 `~/.cursor/rules/pstack-models.mdc`，在本仓库仍使用项目这份的角色行。所有角色都不用 `-fast`。凡用 Grok 4.7，上下文必须是 256k。不必为了本仓库再运行 `/setup-pstack`。

需求门禁：先核对需求是否符合本仓库的规格，以及验收标准是否足够细、是否正确。不满足就直接拒绝，指出哪些部分不满足，以及还要补哪些验收标准。不要开始实现。例外：请求只给了一个接口文档地址、目的是按该文档实现子命令时，包括帮助中心 URL（例如 `https://help.polyv.net/vod/api/...` 或 `https://help.polyv.net/#/live/api/...`）以及 Slack 里只贴了该地址的 @Build，不要拒绝，也不要向用户索要验收标准，先读并遵循 `.cursor/skills/api-doc-to-command/SKILL.md`，由该 skill 根据文档整理验收标准。

改动完成后先验收，再写给用户看的完成说明，然后开拉取请求。不要合并。不要把分支推到 `main`。

直播改动（`packages/cli`、`packages/sdk`）用 `.cursor/skills/verify-polyv-live-cli/SKILL.md` 验收。本仓库没有直播专用的 review 技能。直播的完成说明仍要写单测结果和覆盖率、集成测试有没有做、做了哪些或没做的原因，并在验收通过后按 `.cursor/skills/blast-radius/SKILL.md` 写爆炸范围和是否建议合并。建议合并等人决定。

点播改动（`packages/vod-cli`、`packages/vod-sdk`）用 `.cursor/skills/verify-polyv-vod-cli/SKILL.md` 验收。直播那份技能的通过不是点播通过。点播给用户看的完成说明走 `.cursor/skills/review-polyv-vod-cli/SKILL.md`。把该文件检查通过的完成说明原文发给用户。只留在运行记录里不算完成。只写「单测通过」和测试个数也不算完成。

按接口文档实现子命令时，顺序和产品分流以 `.cursor/skills/api-doc-to-command/SKILL.md` 为准。点播验收和完成说明仍是上面这两份点播技能。
