---
name: review-polyv-vod-cli
description: "点播合并前审查。审查 packages/vod-cli 与 packages/vod-sdk 相对 main 的改动，写出测试证据、verify-polyv-vod-cli 验收、爆炸范围，以及是否建议合并。不合并，不推 main，不改产品代码。"
---

# 审查点播 CLI

审查 `packages/vod-cli` 和 `packages/vod-sdk` 相对 `origin/main` 的改动。点播 CLI 是 `polyv-vod-cli`。点播 SDK 是 `polyv-vod-api-sdk`。直播 CLI 和直播 SDK 不在这里审查。

给人看的完成说明是本文件第 3 节要求的那份 Markdown。写到 `.verify/polyv-vod-cli/runs/<验收 run id>/completion.md`。验收没跑时写到 `.verify/polyv-vod-cli/review-completion.md`。然后执行：

```bash
node .cursor/skills/review-polyv-vod-cli/scripts/check-completion.mjs <完成说明路径>
```

退出码 0 后，把该文件原文发给用户。检查失败就补文件，不要改成更短的摘要。只写「单测通过，SDK 151，CLI 133」这种句子，检查不会通过，也不算完成。

人明确同意之前到此为止。不合并。不向 `main` 推送。不执行 `gh pr merge`。审查过程中不改 `packages/` 里的产品代码。发现产品缺陷时，写进阻断项，停下来等实现者另一次提交再重新验收和审查。

从仓库根目录工作。先取基线再读 diff：

```bash
git fetch origin main
git diff --stat origin/main...HEAD
git diff origin/main...HEAD
git log --oneline origin/main..HEAD
```

工作区还有未提交改动时，同时读 `git diff` 和 `git diff --cached`，并在完成说明里写明审查的是工作区。

## 要套用的做法

按这些技能做判断。写明技能名，以及它改变了哪一个判断。不要把上游 pstack 技能正文抄进仓库。

- `/blast-radius`：正文在 `.cursor/skills/blast-radius/SKILL.md`。找出这次改动会在别处弄坏什么。多数看起来危险的改动，安全与否取决于一条事实。用运行证明它。口头说明、只指到某行、或只走查「失败路径走不到」都还不算证明。完成说明要写它做了什么、这条安全事实、已证实的风险、已排除的风险、合并前最便宜的一次检查。
- `/principle-prove-it-works`：绿的编译、绿的 lint、作者说测过，都不算行为已经成立。完成说明里要有命令、退出码和结果路径。
- `/principle-test-behavior-not-implementation`：测试断言调用方能看到的输出、退出码，或传给 SDK 的参数。弄坏这个行为时测试应失败。只改内部实现、可观察结果不变时，测试应继续通过。
- `/verify-polyv-vod-cli`：点播验收，正文在 `.cursor/skills/verify-polyv-vod-cli/SKILL.md`。证据在 `.verify/polyv-vod-cli/runs/<run id>/`。
- `/verify-polyv-live-cli` 只验收 `packages/cli` 和 `packages/sdk`。它的通过不能写成本次点播验收。完成说明若提到它，必须写明不计入。

`/blast-radius` 的把握分五档。你这么说。你指到 `file:line`。你走查后失败路径走不到。你跑了会大声失败的测试或脚本。你在运行着的应用里复现了。前三档写成未证明。后两档写成已用运行证明。

## 1. 测试有没有覆盖新行为

先回答新的或改过的行为有没有单元测试或集成测试。够的标准只有一条。新行为被一条测试练到，功能坏了这条测试会失败。

### 测试实际放在哪

`packages/vod-cli` 的单测是 Jest，匹配 `packages/vod-cli/src/**/*.test.ts`。配置在 `packages/vod-cli/jest.config.js`。覆盖率门槛是 branches 70，functions 80，lines 80，statements 80。集成测试配置是 `packages/vod-cli/jest.integration.config.js`，匹配 `packages/vod-cli/tests/integration/**/*.test.ts`。

- `packages/vod-cli/tests/integration/binary.integration.test.ts` 不需要凭证。它跑构建好的 `dist/index.js`，检查退出码、帮助、`--source` 和本地账号。
- `packages/vod-cli/tests/integration/vod-cli.integration.test.ts` 会上传和删除视频。缺少 `POLYV_VOD_USER_ID`、`POLYV_VOD_SECRET_KEY`、`POLYV_VOD_WRITE_TOKEN` 中任何一个时，这一文件按仓库约定跳过。跳过不是通过。

`packages/vod-sdk` 的单测是 Vitest，匹配 `packages/vod-sdk/src/**/*.test.ts` 和 `packages/vod-sdk/scripts/**/*.test.ts`。配置在 `packages/vod-sdk/vitest.config.ts`。覆盖率门槛与 CLI 相同。集成配置是 `packages/vod-sdk/vitest.config.integration.ts`。

- `packages/vod-sdk/tests/integration/real-api.test.ts` 缺少上述三件套时跳过。
- `packages/vod-sdk/tests/integration/callback.test.ts` 另外需要 `POLYV_VOD_APP_ID` 和 `POLYV_VOD_APP_SECRET`。缺少时跳过。

凭证文件是 `packages/vod-cli/.env.test`，没有则读 `packages/vod-sdk/.env.test`。键名见 `packages/vod-sdk/.env.example`。不要把值写进完成说明。

根脚本 `pnpm test:coverage` 只跑直播 CLI 和直播 SDK。点播不要用它的数字。

### 命令

在仓库根目录执行。先写 `node -v`。仓库要求 Node >= 18。

```bash
pnpm --filter polyv-vod-cli test:coverage
pnpm --filter polyv-vod-api-sdk test:coverage
```

覆盖率读这两个文件的 `total.lines.pct`、`total.branches.pct`、`total.functions.pct`、`total.statements.pct`。

- `packages/vod-cli/coverage/coverage-summary.json`
- `packages/vod-sdk/coverage/coverage-summary.json`

文件不存在就不要编百分比。写明命令没有写出该文件。

改动碰到的单测文件要单独再跑一次，确认新测试会执行。例如：

```bash
pnpm --filter polyv-vod-cli exec jest src/commands.test.ts --coverage=false
pnpm --filter polyv-vod-api-sdk exec vitest run src/services/services.test.ts
```

集成测试：

```bash
pnpm --filter polyv-vod-cli test:integration
pnpm --filter polyv-vod-api-sdk test:integration
```

`polyv-vod-cli` 的 `test:integration` 会先构建 SDK 和 CLI。读输出里每个文件是通过、失败，还是 skipped。skipped 的文件写成未执行，并写缺少的变量名。不要把整组写成集成测试通过。

只改了 `.cursor/skills/`、文档或锁文件，且 `packages/vod-cli` 与 `packages/vod-sdk` 的运行时代码没变时，可以不新增产品测试。这时第 1 节仍要写明没有产品行为改动，并跑：

```bash
node --test .cursor/skills/review-polyv-vod-cli/scripts/check-completion.test.mjs
```

把这条命令的退出码写进第 1 节。产品单测写成「单元测试未执行」，并写「产品覆盖率未重跑」和原因。不要给没跑的 Jest 或 Vitest 编百分比。

其余新的或改过的产品行为没有一条会失败的测试时，这是合并阻断项。原来某个文件就没有测试，不能当成已经覆盖。

## 2. 用户路径有没有走点播验收

先回答这次改动有没有用 `.cursor/skills/verify-polyv-vod-cli/SKILL.md` 做过验收。跳过这一问不算审查完成。

读该技能和 `features/README.md`，再按对应的 feature 文件操作。验收步骤以那些文件为准。

| 改动 | feature 文件 |
| --- | --- |
| `account`、`use`、`auth` 的本地账号 | `features/account-config.md` |
| 帮助文本、`--source`、退出码 | `features/cli-conventions.md` |
| `video search`、`video get` | `features/video-library.md` |
| `category list` | `features/category-tree.md` |
| `upload file` | `features/upload-file.md` |

`callback`、`stats`、`play token` 还没有 feature 文件。改了它们就写明地图没有覆盖，并列出你实际跑过的命令和 `commands.jsonl` 路径。不要改用直播验收填这个空。

证据要能对上这次 diff。打开 `commands.jsonl`，引用 `argv`、`exitCode` 和相关输出。目录不存在，或 doctor 的前四项有 `FAIL`，就是未验收。

凭证是 `ABSENT` 时，API feature 未验收。写缺少的变量名。离线的 `account-config` 或 `cli-conventions` 如果和这次 diff 无关，不能代替这次 API 改动的验收。

下面这些情况要写原因。

- 只改文档、锁文件，或与点播 CLI 行为无关的文件。写明没有点播用户路径。
- 只改 `.cursor/skills/verify-polyv-vod-cli/`。按该技能跑一遍 Launch、doctor、一个 feature、cleanup，并确认 cleanup 之后 `commands.jsonl` 还在。
- 只改本审查技能里不影响命令的说明。写明没有产品用户路径。checker 测试仍要跑。

`verify-polyv-live-cli` 的通过不是本问的证据。

## 3. 爆炸范围和能不能合并

完成说明用中文，并且包含下面这些标题，标题逐字如此。

```markdown
## 1. 测试

单元测试通过或失败或未执行。分别写 packages/vod-cli 和 packages/vod-sdk 的覆盖率百分比。
集成测试已执行或未执行。已执行时写 integration 测试文件。未执行时写原因。
不要把未执行写成通过。

## 2. 验收

写 verify-polyv-vod-cli，以及 .verify/polyv-vod-cli/runs/<run id>/ 的证据路径。
没跑就写未验收和原因。
提到 verify-polyv-live-cli 时写明不计入。

## 3. 结论

### 1. 结论

列出阻断项。写建议合并或不建议合并。写建议合并仍然等人决定。

### 2. 爆炸范围

它做了什么。含 diff 没有写明的行为。
安全事实。写未证明或已用运行证明，并附命令和输出要点。
已证实的风险。怎么坏、file:line、可能性、后果、怎么检查。没有就写没有。
已排除的风险。检查过什么。没有匹配也写搜过的路径。
合并前最便宜的一次检查。一条现成的测试、一条 feature 驱动，或一次 doctor。

### 3. 需要对方决定的事项

第一项是是否批准把这个分支合并进 main。本技能不合并。
```

代码审查读 `git diff origin/main...HEAD`。产品缺陷、会失败的测试缺口、以及该走点播验收却没有证据，都写入「### 1. 结论」的阻断项。

阻断项还包括这些。

- 新的产品行为没有会失败的测试，且不属于上一节允许的文档、技能或锁文件。
- 该走 `verify-polyv-vod-cli` 的路径没有 `.verify/polyv-vod-cli/runs/` 证据。
- diff 里有新的密钥、`POLYV_VOD_SECRET_KEY` 的值、`POLYV_VOD_WRITE_TOKEN` 的值，或 `ghp_` / `github_pat_` / `AKIA`。写文件路径，不写值。
- 安全事实未证明，而改动碰到账号存储、签名、上传、删除或回调设置。

没有阻断项，并且安全事实已用运行证明时，写建议合并。建议合并仍然等人决定。

共享面上优先看这些会波及别处的点。`packages/vod-cli/src/program.ts` 的命令注册。`packages/vod-cli/src/core/context.ts` 的执行器。`packages/vod-cli/src/core/source.ts` 的 `--source` 豁免。`packages/vod-sdk/src/client.ts` 的签名和请求。直播包 `packages/cli` 与 `packages/sdk` 不应开始依赖 `polyv-vod-api-sdk`。搜过没有匹配，就在已排除的风险里写搜索路径。

审查时不往仓库里提交一次性脚本。合并前最便宜的一次检查用仓库里已经有的命令。
