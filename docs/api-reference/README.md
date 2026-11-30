# PolyV API 项目侧索引

本目录存放 polyv-live-cli 仓库维护的 API 索引，用于 AI Agent、BMAD 规划和 CLI/SDK 开发。
这里不存放原始保利威 API 文档。

## 文档来源

- 原始 API 文档默认根目录：`../document-center/docs/live/api`，相对于本仓库根目录解析
- 自定义 workspace 可用环境变量覆盖：`POLYV_API_DOCS_DIR`
- 兼容缓存目录：`docs/api/`，该目录已被 `.gitignore` 排除，不作为事实来源

## 文件说明

- `MODULE_DOC_MAPPING.json`：机器可读的模块到文档映射。`modules.*.docs` 中的路径默认相对于原始 API 文档根目录；以 `docs/api-reference/` 开头的路径表示本仓库内的项目侧索引。
- `CLI_COMMANDS_GUIDE.md`：按 CLI 开发视角整理的 API 文档选择指南。
- `INDEX.md`：面向人工阅读的 API 文档树索引。
- `BUSINESS_MODULES_INDEX.md`：按业务领域整理的 API 分组，用于规划新的 CLI 能力。
- `API_INVENTORY.md`：由真实 API 文档和 SDK 源码生成的接口清单，保留同功能最高版本，并标记 SDK 是否已实现。
- `api-inventory.json`：`API_INVENTORY.md` 的机器可读数据源，便于后续 SDK 补齐和 CI 校验。
- `CLI_INVENTORY.md`：由 `api-inventory.json`、SDK 源码和 CLI 源码生成的 CLI API 使用清单，标记哪些最新 API 已被 CLI 命令面使用。
- `cli-inventory.json`：`CLI_INVENTORY.md` 的机器可读数据源，便于规划 CLI 补齐模块和追踪直接 `httpClient` 调用。
- `CLI_COMPLETION_GOALS.md`：按批次补齐 CLI 未使用 API 的 `/goal` 提示词清单。
- `SDK_COMPLETION_GOALS.md`：按批次补齐 SDK 未实现 API 的 `/goal` 提示词清单。

## 生成命令

```bash
pnpm api:inventory
pnpm cli:inventory
```

两个生成脚本只在内容变化时改写文件。文档和已提交的 inventory 一致时，重新生成后 `git status` 没有输出。

## 检查文档差异

已提交的 `api-inventory.json` 是 CLI 当前依据的文档基线。按下面的顺序检查它和最新文档的差异：

```bash
pnpm api:inventory && pnpm cli:inventory && pnpm api:drift
```

`pnpm api:drift` 对比 `HEAD` 里的 `api-inventory.json` 和重新生成的文件，输出四类差异：

1. 文档新增的接口，以及 SDK 和 CLI 是否已覆盖。
2. 文档删除的接口。
3. 已有接口的参数变化：新增、删除、必填位变化、类型变化。每项后面列出调用该接口的 CLI 源码位置。
4. 只有说明文字变化的参数，例如枚举值增加。

报告末尾列出还没有 CLI 命令使用的全部接口，包括基线之前就缺的。同一个接口有多份文档时只列一次，其余文档写在下一行。

同一功能的多个版本里，CLI 只用最新版本。清单对标题相同的版本只保留最高版本，其余记在 `supersededApis`。报告另外输出两项检查：

1. CLI 仍在调用的旧版本接口。这一项应保持为 0。
2. 清单里同时存在多个版本的接口。这些版本的文档标题或所在目录不同，清单没有把它们判为同一功能，需要逐个决定 CLI 保留哪个版本。

新增的记录如果替代了某个旧版本，而 CLI 还在调用那个旧版本，报告会在新接口下面写出调用位置。这时应把现有命令迁移到新版本，不要为同一功能再增加一个命令。

参数变化不等于 CLI 缺少该参数。判断方法是在报告给出的 `file:line` 处读 CLI service 的调用参数，不要按选项名搜索，因为选项名和参数名常常不同，例如 `maxViewer` 对应 `--max-viewers`。

重新生成的 inventory 要和实现这些变化的代码一起提交。只提交 inventory 会让基线越过还没有实现的参数变化，之后 `pnpm api:drift` 不再报告它们。一次做不完时，不要提交 `docs/api-reference` 下的四个生成文件，留到下一次。

`pnpm test:scripts` 运行 `scripts/` 下脚本的测试。
