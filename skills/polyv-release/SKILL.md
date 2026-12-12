---
name: polyv-release
description: "按 tag 工作流发布 polyv-live-cli 仓库中的一个 npm 包。在有人要求发版、打 tag，或发布 polyv-live-cli、polyv-live-api-sdk、polyv-vod-cli、polyv-vod-api-sdk 时使用。版本只通过 scripts/release.sh 计算。构建和测试可以先做。推送分支、推送 tag、发布到 npm 必须先得到仓库所有者的明确同意。"
description_zh: "发布本仓库的 npm 包。先构建和测试，用 scripts/release.sh 计算下一版。没有所有者明确同意，不推送、不打 tag、不发布。"
description_en: "Publish one npm package from the polyv-live-cli repository through its tag workflow. Use when asked to release, tag, or publish polyv-live-cli, polyv-live-api-sdk, polyv-vod-cli, or polyv-vod-api-sdk. Build and test first. Do not push, tag, or publish until the repository owner consents."
---

# 发布 npm 包

在仓库根目录操作。包和 tag 的对应关系只认 `scripts/release-package.mjs` 里的 `PACKAGES`。发布动作只认 `scripts/release.sh` 和 `.github/workflows/release.yml`。

下面这些入口不会走这条工作流。不要用它们发布。

- 根目录 `pnpm release`，它执行 `changeset publish`。
- 根目录 `pnpm release:cli`，它执行 `pnpm --filter polyv-live-cli publish`。
- 根目录 `pnpm publish:sdk`，它在 `packages/sdk` 里 `npm version patch` 然后 `pnpm publish`。
- `packages/sdk` 的 `publish:sdk`，它执行 `npm publish --access public`。
- `packages/cli` 的 `npm run release:patch`、`release:minor`、`release:major`。它们走 `npm version`，`postversion` 会 `git push` 并 `git push --tags`。
- `packages/cli/RELEASE.md`。它要求配置 `NPM_TOKEN`，并用 `polyv-cli` 做安装校验。工作流不读 `NPM_TOKEN`，CLI 的二进制名是 `polyv-live-cli`。

`.changeset/` 里只有 `config.json`。没有工作流运行 `changeset publish`。

## 发布哪些包

一次发布一个包。下表和 `PACKAGES` 不一致时，以 `PACKAGES` 为准。

| 键 | 目录 | npm 包名 | tag | 安装 |
| --- | --- | --- | --- | --- |
| `cli` | `packages/cli` | `polyv-live-cli` | `v<version>` | `npm install -g polyv-live-cli` |
| `sdk` | `packages/sdk` | `polyv-live-api-sdk` | `sdk-v<version>` | `npm install polyv-live-api-sdk` |
| `vod` | `packages/vod-cli` | `polyv-vod-cli` | `vod-v<version>` | `npm install -g polyv-vod-cli` |
| `vod-sdk` | `packages/vod-sdk` | `polyv-vod-api-sdk` | `vod-sdk-v<version>` | `npm install polyv-vod-api-sdk` |

不发布根包 `polyv-live`。它的 `private` 是 `true`。

不发布 `@polyv/tool-manifest`。它不在 `PACKAGES` 里。它没有 `private: true`。仍然不要对它执行 `npm publish`。

直播 CLI 依赖 `polyv-live-api-sdk`，点播 CLI 依赖 `polyv-vod-api-sdk`，依赖写法都是 `workspace:*`。`release.yml` 的 publish job 只在 Actions 的工作副本里把这个协议改成对应 SDK 在当前提交里的版本，然后执行 `npm publish --access public`。不要把这次改写提交进仓库。工作流不检查这个版本是否已经在 npm 上。`CLAUDE.md` 要求先发布 `polyv-vod-api-sdk`，再发布依赖它的 `polyv-vod-cli`。发布 CLI 之前，用 `npm view <sdk 包名> version` 确认要写进依赖的版本已经在 npm 上。

注册表是 `https://registry.npmjs.org`，写在 `release.yml` 的 publish job 里。

## 下一版怎么定

从该包的 `package.json` 读取 `version`。

```bash
node -p "require('./<目录>/package.json').version"
```

`scripts/release.sh` 只接受三个档位。

- `patch` 把最后一位加 1。`1.10.0` 变成 `1.10.1`。
- `minor` 把中间一位加 1，最后一位归零。`1.10.0` 变成 `1.11.0`。
- `major` 把第一位加 1，后两位归零。`1.10.0` 变成 `2.0.0`。

`scripts/release.sh` 不选择档位。所有者指定档位。建议档位时读 `packages/cli/RELEASE.md` 的「版本策略」。不兼容的改动用 `major`。向后兼容的新功能用 `minor`。向后兼容的修复用 `patch`。该文件里的 `NPM_TOKEN` 和 `polyv-cli` 步骤不能用来发布。

上一个 tag 必须由 `scripts/release-package.mjs` 解析成同一个包键。不要用 `git tag --list 'v*'` 充当直播 CLI 的上一个 tag。`v*` 会匹配 `vod-v` 和 `vod-sdk-v`。`vod-v*` 不匹配 `vod-sdk-v`。

对每一个 tag 执行 `node scripts/release-package.mjs resolve <tag>`。保留输出里 `PACKAGE_KEY=` 等于本次包键的 tag。其中版本最新、且不是即将创建的那个 tag，就是上一个 tag。

算出 tag，不要手拼。

```bash
node scripts/release-package.mjs tag <键> <新版本>
```

远程或本地已经有这个 tag 时，`release.sh` 会退出。不要删除 tag，也不要推同一个 tag。先向所有者确认上次发布的结果，或提高版本。

把档位、上一个 tag、提交列表写进发布说明。所有者点名包和档位之后，才能执行 `release.sh`。只说「发版」时，停在发布说明，不要选 `major`，也不要执行脚本。

## 先构建和测试

这些命令不发布。在请求同意之前做完。任一命令失败就停，把退出码写进发布说明。

工作区必须干净。`release.sh` 看到未提交改动会退出。当前分支必须是所有者指定的发布分支。脚本会 `git push origin` 这个分支，然后推送 tag。分离 HEAD 时脚本会退出。脚本不会代替你开拉取请求，也不会合并。

跑测试前执行 `nvm use 23`。

`release.yml` 的测试 job 使用 Node 20。

publish job 使用 Node 24。

publish job 执行 `npm install -g npm@latest`。工作流注释写明 trusted publishing 需要 npm 11.5.1 或更高。本地不要为了核对去升级全局 npm。

在仓库根目录执行。

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm --filter <npm包名> test:unit
pnpm --filter <npm包名> test:coverage
```

用 `--filter` 指向这次要发布的包。根目录的 `pnpm test:coverage` 只跑 `polyv-live-cli` 和 `polyv-live-api-sdk`，不跑点播包。

四个包都有自己的 `test:coverage`。

`release.yml` 在发布前只跑该包的 `test:unit`。它不跑打到真实平台的集成测试。不要为了发布去跑集成测试，除非所有者要求。

`cli` 和 `vod` 发布时，`release.sh` 会运行 `scripts/sync-release-followers.mjs`。那个脚本构建两个 CLI。构建时关闭 pre 脚本和 post 脚本。生成的类型文件不能进入这次提交。然后它执行下面四项。退出码不是 0 时，`release.sh` 执行 `git checkout -- .`，并且不提交。

```bash
pnpm skill:check
pnpm skill:command-index:check
pnpm skill:sync:check
pnpm expert:check
```

不要手工改技能里的版本或命令索引来代替这个脚本。发布 `cli` 时，脚本把新版本写入 `skills/polyv-live-cli/SKILL.md` 的 frontmatter `version`，并写入直播命令索引。发布 `vod` 时，点播技能的 frontmatter `version` 保持不动，脚本把新版本写入点播命令索引。`sdk` 和 `vod-sdk` 的发布提交只包含该包的 `package.json`。

`packages/cli/CHANGELOG.md` 和 `pnpm changelog` 不是 GitHub Release 的正文。`release.sh` 不更新这份 changelog。

## 发布说明要有的证据

推送之前，给所有者的说明里写上这些内容。

- npm 包名、目录、当前版本、建议版本、档位、tag。
- 上表里的安装命令。
- 上一个同包 tag。
- `git log --pretty=format:'- %s (%h)' <上一个tag>..HEAD --no-merges` 的输出。
- 构建和测试命令的退出码。

tag 推送之后，`release.yml` 的 `github-release` job 创建 GitHub Release。标题里的名称是 `PACKAGE_LABEL`。四个值是 CLI、SDK、VOD CLI、VOD SDK。正文还有安装命令，以及一段提交列表。没有更早的同包 tag 时，列表从仓库的第一个提交算起。列表来自 `git log --no-merges`。工作流再把 `fix:`、`feat:`、`docs:`、`test:`、`chore:`、`refactor:`、`perf:` 换成它自己的字样。正文不含测试输出。测试结果留在发布说明里。

这个 job 用 tag 前缀做通配来找上一个 tag。直播 CLI 的前缀是 `v`，所以 `v*` 会算进 `vod-v` 和 `vod-sdk-v`。预览时用上一节的 `resolve` 规则。工作流完成后，如果生成的范围和预览不一致，告诉所有者。

## 怎么发布

所有者在对话里明确说出包键和档位之后，在仓库根目录执行。

```bash
./scripts/release.sh <键> <patch|minor|major>
```

直播 CLI 和直播 SDK 也可以用根目录里调用同一脚本的命令：`pnpm release:cli:patch`、`pnpm release:cli:minor`、`pnpm release:cli:major`、`pnpm release:sdk:patch`、`pnpm release:sdk:minor`、`pnpm release:sdk:major`。点播没有对应的根脚本。点播用 `./scripts/release.sh vod <档位>` 或 `./scripts/release.sh vod-sdk <档位>`。

脚本会把版本写进该包的 `package.json`，提交 `chore(release): <npm包名> v<版本>`，创建 tag，推送当前分支，再推送 tag。

tag 推上去之后，`release.yml` 没有 environment 审批。测试 job 通过后，publish job 就发布。发布命令是在该包目录执行 `npm publish --access public`。权限是 `id-token: write`。这是 npm trusted publishing，工作流不读取 `NPM_TOKEN`。

仓库里没有 npm token，也没有 trusted publisher 的登记记录。npm 上是否已经把这个仓库配成这四个包的 trusted publisher，从仓库看不出来。publish job 如果在认证这一步失败，停下来告诉所有者。不要创建 token，也不要把它写进仓库或 GitHub Secret。

## 怎么核对已发布的版本

等名为 Release 的工作流在该 tag 上成功，再核对。

```bash
npm view <npm包名> version
```

输出必须等于新版本。

CLI 再核对二进制版本。

```bash
npx --yes polyv-live-cli@<版本> --version
npx --yes polyv-vod-cli@<版本> --version
```

确认 GitHub 上该 tag 有 Release，安装命令和 `PACKAGES` 里的 `install` 一致。

核对失败时停。不要 `npm unpublish`，不要删除 tag，不要再推同一个版本。

## 没有明确同意就不能做

所有者要在这次对话里说出包键和档位。下面的操作会推送或发布。

- `./scripts/release.sh`。
- `pnpm release:cli:patch`、`pnpm release:cli:minor`、`pnpm release:cli:major`、`pnpm release:sdk:patch`、`pnpm release:sdk:minor`、`pnpm release:sdk:major`。
- `git tag`、`git push`、`git push --tags`，包括把发布提交推到 `main`。
- `npm publish`、`pnpm publish`、`pnpm release`、`pnpm release:cli`、`pnpm publish:sdk`、`pnpm changeset publish`、`npm unpublish`。
- 在 `packages/cli` 里执行 `npm version` 或 `npm run release:patch`、`release:minor`、`release:major`。
- 手工创建 GitHub Release。
- 合并拉取请求。
- 删除已有 tag。

`scripts/sync-packaged-skills.mjs` 只拷贝 `skills/polyv-live-cli` 和 `skills/polyv-vod-cli`。不要把本技能加进 expert 或 connector，也不要把它写进那个脚本的 `TARGETS`。
