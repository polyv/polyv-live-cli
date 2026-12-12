---
name: api-doc-to-command
description: >-
  从保利威帮助中心的一个接口文档地址实现直播或点播 CLI 子命令，在云端构建并用刚构建的本地 CLI 测试，审查通过后开拉取请求，不合并。
  在用户只给了 help.polyv.net 文档 URL、Slack @Build 只贴了文档地址、或要求按文档补子命令但没有写验收标准时使用。
  验收标准由本 skill 根据文档整理，不要因为提示词缺少验收标准而拒绝。
---

# 按接口文档实现子命令

你只收到一个接口文档地址。按下面的顺序做出子命令，开拉取请求，不要合并。不要向用户索要验收标准。

这个流程只覆盖「按文档实现子命令」。别的需求仍走 `AGENTS.md` 的需求门禁。

代码分层以 `CLAUDE.md` 为准。本文件只管从文档到拉取请求的顺序，以及直播和点播分开验收。两处冲突时，分层跟 `CLAUDE.md`，顺序跟本文件。

## 分支

每个接口一条新分支。按 feature playbook 做完这一次，再开拉取请求。

1. `git fetch origin main`。
2. 从最新的 `origin/main` 新建分支。当前运行若规定了分支名，用那个规定。否则用 `cursor/<产品>-<文档路径末段>`。
3. 不要在已有功能分支上继续。不要在 `main` 上改，也不要把提交推到 `main`。
4. 实现按 `.cursor/skills/poteto-mode/playbooks/feature.md`。该 playbook 正文里的默认模型不用于本仓库。角色模型读 `.cursor/rules/pstack-models.mdc` 的 `feature, refactoring` 行。不要使用 `-fast`。Grok 4.7 的上下文用 256k。不要改 Cloud Agent 的模型选择器。子代理的 `model` 参数按该文件的角色行填写。

一条消息里有多个文档地址时，做完一个拉取请求，再从 `origin/main` 开下一条分支。

## 读文档

先打开用户给的地址，再设计命令。

1. 地址里若有 `#/`，抓取时去掉 `#`。片段不会发给服务器。`https://help.polyv.net/#/vod/api/getSecretKey` 要抓 `https://help.polyv.net/vod/api/getSecretKey`。
2. 读到接口 URL、请求方式、请求参数、响应字段，才算读完。页面只有壳时，改抓 PDF。PDF 地址是 `https://help.polyv.net/pdf/` 加上站点路径，再加 `.pdf`。例如文档 `https://help.polyv.net/vod/api/video_management/danmu/get_danmu` 的 PDF 是 `https://help.polyv.net/pdf/vod/api/video_management/danmu/get_danmu.pdf`。
3. 本地文档只作对照。直播目录是 `POLYV_API_DOCS_DIR`，缺省 `../document-center/docs/live/api`。点播目录是 `POLYV_VOD_API_DOCS_DIR`，缺省 `../document-center/docs/vod/api`。目录不存在就只用用户给的地址。不要为了找本地文档停下来。

用 URL 判断产品。

- 路径含 `/vod/`，做点播，`packages/vod-cli` 与 `packages/vod-sdk`。
- 路径含 `/live/`，做直播，`packages/cli` 与 `packages/sdk`。
- 两条都没有时，看文档里的接口 URL。`/live/v3` 或 `/live/v4` 是直播。`api.polyv.net/v2` 且页面在点播目录是点播。
- 仍不能判断就停。写出文档里哪一句不够，不要猜一个产品开始写。

在 SDK 里搜索文档的接口路径。已经有命令在调这条路径时，报告那个命令并停。文档是同一功能的旧版本，而 CLI 已调用更新的版本时，不要再加一条命令。版本取舍见 `CLAUDE.md` 的 API versions。

## 验收标准

写代码之前，按文档和相邻命令填完下面 9 条。写进工作记录，并原样放进拉取请求正文。不要请用户改这张表。

1. 产品，以及判断依据（URL 路径或接口 URL）。
2. 文档标题、HTTP 方法、接口路径。
3. 子命令路径，以及它对齐的现有命令文件。
4. 每个业务参数的 flag、是否必填、文档里的参数名。
5. 成功时 stdout 要有的字段。`-o json` 的输出可以单独解析。诊断打在 stderr。
6. 文档写明的失败：退出码非 0，stderr 有原因。
7. 单测断言调用方能看到的输出，或传给 SDK 的参数。
8. 本次构建出的 `dist/index.js --help` 列出该命令。
9. 用本次构建的二进制打真实接口的命令、退出码和脱敏响应。没有密钥时，写缺少的文件或变量，以及停在哪一步。

`sign`、`ptime`、`appId`、`timestamp`、`requestId` 由 SDK 签名，不做成用户 flag。签名规则见 `CLAUDE.md`。点播在改签名或加端点之前，对照 Java SDK 的 `VodBaseService.commonRequestLogic`。公开文档里的签名字段有几处是错的，以 `CLAUDE.md` 的 VOD packages 表为准。

## 实现

先读同资源的两个现有命令，再命名。flag 用仓库里已有的 kebab-case。文档里的驼峰名不必原样变成 flag。直播里 `maxViewer` 对应 `--max-viewers`。

优先放进已有的一级命令。新的一级命令要同时改 `scripts/check-skill-regression.mjs` 的 `commands`，并在产品 skill 的代码块里调用它。新增的 reference 文件必须从该 skill 的 `SKILL.md` 链出，否则 `pnpm skill:check` 失败。

调用接口的命令都要 `--source <id>`。离线命令的例外以 `CLAUDE.md` 为准。两个产品现有命令的 JSON 都是 `-o, --output`。跟相邻命令保持一致。

直播：

- 命令放在 `packages/cli/src/commands/`，handler 放在 `packages/cli/src/handlers/`，在 `packages/cli/src/index.ts` 注册。
- SDK 方法放在 `packages/sdk`。直播类型是手写的。`pnpm --filter polyv-live-api-sdk types:generate` 写入 `packages/sdk/src/types/generated/`，构建不跑这个生成器，也没有代码引用该目录。不要为了这个命令提交那次生成结果。

点播：

- 命令放在 `packages/vod-cli/src/commands/`，在 `packages/vod-cli/src/program.ts` 注册。
- 通过 `packages/vod-cli/src/core/context.ts` 的执行器调用 `polyv-vod-api-sdk`。点播没有 handler 目录。
- 参数用 `optionsOf(this, args)`。失败用 `ctx.err` 和 `ctx.fail()`。除 `packages/vod-cli/src/index.ts` 外不要写 `process.exitCode`。
- 单测调用 `run`，平台用 `packages/vod-cli/src/__tests__/harness.ts` 的替身。用例放在现有的 `packages/vod-cli/src/**/*.test.ts`。
- 已提交的生成类型在 `packages/vod-sdk/src/types/generated/`。有文档镜像时，可以跑 `pnpm --filter polyv-vod-api-sdk types:generate`，只保留这个接口相关的类型差异。没有文档镜像时，按相邻 service 手写这个接口要用的类型和方法，并在拉取请求里写明没有跑生成器。

## 构建并用本地 CLI 测试

测试前若有 nvm，先 `nvm use 23`。没有 nvm 时用当前 Node，并在报告里写 `node -v`。仓库要求 Node >= 18。

用本次构建的 `dist/index.js`。不要用 `npx` 上的已发布包代替，已发布包里没有这次的命令。

直播的构建脚本以 `packages/sdk/package.json` 和 `packages/cli/package.json` 为准。

```bash
pnpm --filter polyv-live-api-sdk build
pnpm --filter polyv-live-cli build
node packages/cli/dist/index.js <命令路径> --help
pnpm --filter polyv-live-cli test:unit
pnpm --filter polyv-live-cli test:coverage
```

改了 `packages/sdk` 的源码时，再跑 `pnpm --filter polyv-live-api-sdk test:unit`。覆盖率阈值在 `packages/cli/package.json`：branches 70，functions、lines、statements 80。

直播的真实调用只走 `.cursor/skills/verify-polyv-live-cli/SKILL.md`，驱动刚构建的 `packages/cli/dist/index.js`。凭证在 `packages/cli/.env.test` 的 `POLYV_APP_ID` 和 `POLYV_APP_SECRET`。`plv doctor` 不是五条 PASS 时，真实调用没有完成。把 FAIL 写进拉取请求。不要改跑 `pnpm --filter polyv-live-cli test:integration`。那个脚本结束时会执行 `cleanup:test-channels`，删除测试账号上名称含 `Test` 的频道。

点播的构建脚本以 `packages/vod-sdk/package.json` 和 `packages/vod-cli/package.json` 为准。

```bash
pnpm --filter polyv-vod-api-sdk build
pnpm --filter polyv-vod-cli build
node packages/vod-cli/dist/index.js <命令路径> --help
pnpm --filter polyv-vod-cli test:unit
pnpm --filter polyv-vod-cli test:coverage
```

改了 `packages/vod-sdk` 的源码时，再跑 `pnpm --filter polyv-vod-api-sdk test:unit`。覆盖率阈值在 `packages/vod-cli/jest.config.js`，数字与直播相同。根脚本 `pnpm test:coverage` 只覆盖直播 CLI 和直播 SDK。点播要用上面的 filter。

点播 SDK 的 `build` 会先跑 `prebuild`（`packages/vod-sdk/scripts/generate-types.ts`）。文档目录不存在时，生成器直接退出，不改 `packages/vod-sdk/src/types/generated`。文档目录存在时，生成器会清空并重写该目录。构建后看 `git status --short packages/vod-sdk/src/types/generated`。与本次接口无关的差异还原。

点播验收只走 `.cursor/skills/verify-polyv-vod-cli/SKILL.md`。按该技能的 Launch 构建，再 `pvod start`、`pvod doctor`，然后驱动这次命令对应的 feature 文件。`callback`、`stats`、`play token` 还没有 feature 文件时，按该技能 Drive 一节写明地图没覆盖，并用 `pvod` 跑这次的命令。凭证以 doctor 的 `credentials` 行为准。环境变量和 gitignore 的 `.env.test` 都能让这行变成 `PASS`。这行是 `PASS` 时就继续，密钥可以只来自环境变量。API 命令前先跑 `pvod load-account`，把凭证写入这次 run 的隔离账号。该命令只打印保存结果。doctor 写 `ABSENT` 时，真实接口没有跑成。完成说明只写缺少的变量名。不要把这一步写成成功。

`.cursor/skills/verify-polyv-live-cli/SKILL.md` 不验收点播。`plv doctor` 或 `plv default-pass` 的通过不能写进点播完成说明。

点播的单测、覆盖率和集成测试由 `.cursor/skills/review-polyv-vod-cli/SKILL.md` 第 1 节执行。根脚本 `pnpm test:coverage` 只覆盖直播。跳过的集成测试不是通过。

没有对应产品的测试密钥时，离线 feature 仍可按点播验收技能驱动。API feature 停在 doctor 的 `ABSENT` 行。写出缺少的变量名。不要把未执行的接口调用写成成功。

改了库存生成文件时，和命令放在同一次提交。不要单独提交库存。工作没做完就不要提交这四份：`docs/api-reference/api-inventory.json`、`docs/api-reference/API_INVENTORY.md`、`docs/api-reference/cli-inventory.json`、`docs/api-reference/CLI_INVENTORY.md`。见 `CLAUDE.md` 的 Doc drift。

## 更新产品 skill

只手改 `skills/` 下的规范副本。

- 直播改 `skills/polyv-live-cli`。
- 点播改 `skills/polyv-vod-cli`。

把命令写进该资源已有的 reference。点播再写 `skills/polyv-vod-cli/references/task-routing.md`。不要新开一个没有从该 skill 的 `SKILL.md` 链出的 reference 文件。

用上一节构建出的 CLI 生成索引。`command-index.md` 由脚本生成，不要手改。

```bash
node scripts/generate-skill-command-index.mjs polyv-live-cli
node scripts/generate-skill-command-index.mjs polyv-vod-cli
```

只跑你改过的那一个 skill 名。然后：

```bash
node scripts/sync-packaged-skills.mjs
pnpm skill:sync:check
pnpm skill:check
```

`scripts/sync-packaged-skills.mjs` 会写入这三处，不要手改：

- `experts/polyv-live-ops/skills/polyv-live-cli`，与 `skills/polyv-live-cli` 逐字节相同。
- `experts/polyv-vod-ops/skills/polyv-vod-cli`，与 `skills/polyv-vod-cli` 逐字节相同。
- `connectors/polyv-vod/skills/polyv-vod`，由点播 skill 生成。生成时把 npx 前缀改成已安装的 `polyv-vod-cli`，并加上「连接与认证」。见 `connectors/polyv-vod/README.md`。

`connectors/polyv-live/skills/polyv-live` 是手写分叉。同步脚本不写它。`pnpm skill:sync:check` 也不会因为它和根 skill 不同而失败。根 skill 的 reference 有改动时，按 `connectors/polyv-live/README.md` 的「skill 同步」执行：

```bash
rsync -a --delete skills/polyv-live-cli/references/ connectors/polyv-live/skills/polyv-live/references/
```

不要用 `skills/polyv-live-cli/SKILL.md` 覆盖连接器的 `SKILL.md`。连接器这份使用已安装的 `polyv-live-cli`，并保留「连接与认证」。新命令要出现在连接器 `SKILL.md` 的路由或示例里时，按连接器自己的前缀补一句。生成的 `command-index.md` 开头仍写着 npx 前缀。那一行跟生成器走，不要手改。执行时展开连接器 `SKILL.md` 定义的 `<CLI>`，也就是 `polyv-live-cli`。

## 审查并开拉取请求

第 1 到 8 条有命令输出或测试结果。第 9 条要么有真实调用记录，要么有缺失凭证的记录。

直播在此之后按 `.cursor/skills/no-comments/SKILL.md` 处理注释，并按 `.cursor/skills/blast-radius/SKILL.md` 写爆炸范围。你认同的问题先改掉。直播没有单独的 review 技能。

点播在验收通过之后，按 `.cursor/skills/review-polyv-vod-cli/SKILL.md` 审查。该技能不改产品代码，不合并，不推 `main`。它要跑单测覆盖率和集成测试，核对点播验收证据，做代码审查和爆炸范围，并给出是否建议合并。建议合并等人决定。审查指出的产品缺陷由实现者另一次提交修掉，然后重新验收和审查。

审查通过后再开拉取请求。按 `.cursor/skills/poteto-mode/playbooks/opening-a-pr.md`。base 是 `main`。打开即可评审，不要开成草稿，除非仓库说明要求草稿。

正文含文档 URL、产品、上面 9 条验收标准、本地 `dist/index.js` 的 `--help` 结果。点播再附上审查技能检查通过的完成说明。直播附上单测覆盖率、集成测试做了哪些或没做的原因、爆炸范围和是否建议合并。

不要合并。不要把分支推到 `main`。

## 报告

给用户看的完成说明不要缩成「单测通过」加上两个测试个数。

点播任务把 `.cursor/skills/review-polyv-vod-cli/SKILL.md` 写出的完成说明原文发给用户。发送前运行该技能里的 `check-completion.mjs`，退出码必须是 0。完成说明里要有单测结果和覆盖率、集成测试是否执行以及执行了哪些或没执行的原因、`verify-polyv-vod-cli` 的证据路径、代码审查、爆炸范围、是否建议合并。直播验收的通过不能出现在点播验收那一节里充数。

直播任务的完成说明同样要有单测结果和覆盖率、集成测试是否执行、爆炸范围和是否建议合并。不要把点播审查技能用于直播。

两种产品都另附分支名、拉取请求链接、文档 URL、子命令。没有拉取请求时写明原因。建议合并仍然等人决定。
