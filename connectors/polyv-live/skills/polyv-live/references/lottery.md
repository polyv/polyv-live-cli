# 抽奖管理

## 概述

抽奖命令用于在直播过程中创建和管理抽奖活动，包括创建、查询、更新、删除抽奖活动，以及查询中奖用户和抽奖记录。

## 创建抽奖

```bash
# 创建无条件抽奖（默认）
<CLI> lottery create -c <频道ID> --name "幸运抽奖" --type none --amount 3 --prize-name "神秘礼品" --force

# 创建邀请抽奖（观众邀请3人参与，活动时长30分钟）
<CLI> lottery create -c <频道ID> --name "邀请抽奖" --type invite --amount 5 --prize-name "优惠券" --invite-num 3 --activity-duration 30 --force

# 创建观看时长抽奖（观看10分钟后可参与，活动时长30分钟）
<CLI> lottery create -c <频道ID> --name "时长抽奖" --type duration --amount 2 --prize-name "红包" --duration 10 --activity-duration 30 --force

# 创建评论抽奖（发送指定评论后可参与，活动时长20分钟）
<CLI> lottery create -c <频道ID> --name "评论抽奖" --type comment --amount 3 --prize-name "积分" --comment "参与抽奖" --activity-duration 20 --force

# 只让带指定标签的观众参与（标签ID最多10个）
<CLI> lottery create -c <频道ID> --name "标签抽奖" --type none --amount 3 --prize-name "礼品" --lottery-range userLabel --user-labels 1049,1408 --force

# 按自定义分组抽奖，每个分组各抽指定人数
<CLI> lottery create -c <频道ID> --name "分组抽奖" --type none --amount 30 --prize-name "礼品" --lottery-range customGroup --custom-group-ids 10001,10002 --custom-group-lottery-type specified --custom-group-lottery-specified '[{"customGroupId":10001,"amount":10},{"customGroupId":10002,"amount":20}]' --force

# 有条件的抽奖默认让中奖者填表单领奖；改成不需要领取
<CLI> lottery create -c <频道ID> --name "评论抽奖" --type comment --amount 3 --prize-name "积分" --comment "参与抽奖" --activity-duration 20 --accept-type none --force

# 中奖者通过外链领奖
<CLI> lottery create -c <频道ID> --name "评论抽奖" --type comment --amount 3 --prize-name "积分" --comment "参与抽奖" --activity-duration 20 --accept-type link --prize-url https://example.com/prize --force

# 创建时一并设三个开关：允许重复中奖开，兑换码、中奖名单关
<CLI> lottery create -c <频道ID> --name "时长抽奖" --type duration --amount 5 --prize-name "定制保温杯" --duration 10 --activity-duration 30 --lottery-range all --repeat-win-enabled Y --show-winner-code N --show-winners N --force

# 答题抽奖的答题方式和按奖项的奖品（目前仍建不成，CLI 在发请求前报错，原因见「抽奖条件类型说明」）
<CLI> lottery create -c <频道ID> --name "答题抽奖" --type question --amount 2 --prize-name "定制笔记本" --per-answer-duration 5 --prize-info '[{"prizeItem":"一等奖","correctAnswerCount":1,"prizeName":"定制笔记本","amount":2}]' --force

# JSON输出
<CLI> lottery create -c <频道ID> --name "测试抽奖" --type none --amount 3 --prize-name "奖品" --force -o json
```

## 查询抽奖列表

```bash
# 查询频道所有抽奖活动
<CLI> lottery list -c <频道ID>

# 分页查询
<CLI> lottery list -c <频道ID> --page 1 --size 20

# JSON输出
<CLI> lottery list -c <频道ID> -o json
```

## 查询抽奖详情

```bash
# 获取指定抽奖活动详情
<CLI> lottery get -c <频道ID> --id 20521

# JSON输出
<CLI> lottery get -c <频道ID> --id 20521 -o json
```

## 更新抽奖

```bash
# 更新抽奖活动配置
<CLI> lottery update -c <频道ID> --id 20521 --name "更新后的抽奖" --amount 5 --prize-name "新奖品" --force

# 改为所有人可参与（范围整体替换，原来的标签或分组不再带入）
<CLI> lottery update -c <频道ID> --id 20521 --lottery-range all --force

# 把参与条件改成评论，同时给出评论内容和活动时长（单位分钟）
<CLI> lottery update -c <频道ID> --id 20521 --type comment --comment "参与抽奖" --activity-duration 20 --force

# 把参与条件改成邀请好友或观看时长（观看时长单位分钟），邀请人数、观看时长要一起给
<CLI> lottery update -c <频道ID> --id 20521 --type invite --invite-num 2 --force
<CLI> lottery update -c <频道ID> --id 20521 --type duration --duration 5 --activity-duration 15 --force

# 只改评论内容，或只改活动时长
<CLI> lottery update -c <频道ID> --id 20521 --comment "666" --force
<CLI> lottery update -c <频道ID> --id 20521 --activity-duration 30 --force

# 改回无条件抽奖，原来的评论内容、活动时长、领奖设置都不再保留
<CLI> lottery update -c <频道ID> --id 20521 --type none --force

# 改三个开关：允许重复中奖开，兑换码、中奖名单关
<CLI> lottery update -c <频道ID> --id 20521 --repeat-win-enabled Y --show-winner-code N --show-winners N --force

# JSON输出
<CLI> lottery update -c <频道ID> --id 20521 --amount 10 --force -o json
```

接口用请求体整体覆盖这个抽奖，没带上的设置会被清空。所以 `lottery update` 总是先读出当前设置，把没改的原样带回；这里说的「保留原来的」都是这个意思。

改参与条件（`--type`）：

- 无条件改成评论：要同时给 `--comment`（最多 20 个字）和 `--activity-duration`，缺哪个都报错。领奖方式不传时，按 `lottery create` 的默认发 `form` 和默认表单字段（姓名必填）。
- 改成邀请好友：要同时给 `--invite-num`（邀请人数，至少 1）。改成观看时长：要同时给 `--duration`（观看时长，单位分钟，2–999），观看时长不能大于活动时长。抽奖原本就是这个条件时，不传就保留原来的值。
- 改成答题（`question`）：`lottery update` 设不了问卷、答题方式、答题时间和奖品配置，CLI 在发请求前报错。
- 换成别的条件后，原条件的设置（评论内容、观看时长、活动时长、领奖设置）不再保留；读回的 `inviteNum` 可能还留着原来的邀请人数，不生效。从别的条件换过来时，不会拿读回里残留的旧值当新条件的值，该给的选项必须给。

## 删除抽奖

```bash
# 删除指定抽奖活动
<CLI> lottery delete -c <频道ID> --id 20521 --force
```

## 查询中奖用户

```bash
# 查询中奖用户列表
<CLI> lottery winners -c <频道ID> --lottery-id fv3mao43u6

# 分页查询
<CLI> lottery winners -c <频道ID> --lottery-id fv3mao43u6 --page 1 --limit 20

# 查询指定观众中奖记录
<CLI> lottery winners -c <频道ID> --lottery-id fv3mao43u6 --viewer-id viewer-1

# JSON输出
<CLI> lottery winners -c <频道ID> --lottery-id fv3mao43u6 -o json
```

## 查询抽奖记录

```bash
# 查询频道抽奖记录
<CLI> lottery records -c <频道ID>

# 按场次筛选
<CLI> lottery records -c <频道ID> --session-id fwly13xczv

# 按时间范围筛选
<CLI> lottery records -c <频道ID> --start-time 1615772426000 --end-time 1615773566000

# 分页查询
<CLI> lottery records -c <频道ID> --page 1 --limit 20

# JSON输出
<CLI> lottery records -c <频道ID> -o json
```

## 查询旧版 V3 抽奖记录

```bash
# 查询单频道旧版抽奖记录，必须传时间范围
<CLI> lottery legacy-records -c <频道ID> --start-time 1615772426000 --end-time 1615773566000

# 按场次筛选
<CLI> lottery legacy-records -c <频道ID> --start-time 1615772426000 --end-time 1615773566000 --session-id fwly13xczv

# 分页和 JSON 输出
<CLI> lottery legacy-records -c <频道ID> --start-time 1615772426000 --end-time 1615773566000 --page 1 --limit 20 -o json
```

## 抽奖分组

抽奖分组（白名单分组）挂在频道下面，用 `lottery group` 管理。分组名称不能为空，最长 15 个字：超过 15 个字时 `lottery group create` 和 `lottery group update` 在发请求前报错（`title must be at most 15 characters`），不会建出或留下后台名称框放不下的名称。

```bash
# 列出频道的抽奖分组
<CLI> lottery group list -c <频道ID> -o json

# 新建分组
<CLI> lottery group create -c <频道ID> --title "幸运组" --force

# 分组改名
<CLI> lottery group update -c <频道ID> --id 4181 --title "新老朋友" --force

# 删除分组
<CLI> lottery group delete -c <频道ID> --id 4181 --force
```

分组成员用 `lottery group-viewer` 管理：`list` 列出成员（`--group-id`），`add` 按观众 ID 添加（`--group-id`、`--viewer-ids`），`add-names` 按观众 ID 和名称添加（`--group-id`、`--viewer-names`），`delete` 按组成员记录 ID 删除（`--group-id`、`--ids`）。参数写法以 `<CLI> lottery group-viewer <子命令> --help` 为准。

### lottery group create

| 选项 | 说明 | 格式 |
|------|------|------|
| `-c, --channel-id` | 频道ID（必填） | - |
| `--title` | 分组名称（必填），不能为空，最多 15 个字 | 字符串 |
| `-f, --force` | 跳过确认提示 | - |
| `-o, --output` | 输出格式 | table（默认）/ json |

### lottery group update

| 选项 | 说明 | 格式 |
|------|------|------|
| `-c, --channel-id` | 频道ID（必填） | - |
| `--id` | 分组ID（必填） | - |
| `--title` | 新的分组名称（必填），不能为空，最多 15 个字 | 字符串 |
| `-f, --force` | 跳过确认提示 | - |
| `-o, --output` | 输出格式 | table（默认）/ json |

### lottery group list

| 选项 | 说明 | 格式 |
|------|------|------|
| `-c, --channel-id` | 频道ID（必填） | - |
| `--page` | 页码 | 数字 |
| `--size` | 每页数量 | 数字 |
| `-o, --output` | 输出格式 | table（默认）/ json |

### lottery group delete

| 选项 | 说明 | 格式 |
|------|------|------|
| `-c, --channel-id` | 频道ID（必填） | - |
| `--id` | 分组ID（必填） | - |
| `-f, --force` | 跳过确认提示 | - |

## 命令选项

### lottery create

| 选项 | 说明 | 格式 |
|------|------|------|
| `-c, --channel-id` | 频道ID（必填） | - |
| `--name` | 抽奖活动名称（必填）。接口限制最长 20 个字符，超长返回 `活动名称最长20个字符`，文档里没有写 | - |
| `--type` | 抽奖条件类型（必填） | none/invite/duration/comment/question |
| `--amount` | 中奖人数（必填） | 数字 |
| `--prize-name` | 奖品名称（必填） | - |
| `--activity-duration` | 活动时长，单位分钟，1–999；`invite`、`duration`、`comment` 类型必填，`none` 类型不能传 | 数字 |
| `--duration` | 观看时长，单位分钟，2–999，不能大于活动时长；仅 `duration` 类型必填，其它类型不能传 | 数字 |
| `--invite-num` | 邀请人数，至少 1；仅 `invite` 类型必填，其它类型不能传 | 数字 |
| `--comment` | 评论内容，最多 20 个字；仅 `comment` 类型必填，其它类型不能传 | 字符串 |
| `--answer-type` | 答题方式：pushQuestion（逐题推送）、autonomyAnswer（整套推送）；不传时按 pushQuestion 发送。仅 `question` 类型可用，其它类型不能传 | pushQuestion/autonomyAnswer |
| `--per-answer-duration` | 每题答题时间，单位秒，1–9999；`question` 类型必填，其它类型不能传 | 数字 |
| `--prize-info` | 按奖项设置的奖品列表，JSON 数组，1–10 项；`question` 类型必填，其它类型不能传。每项：`prizeItem`（奖项，最多 20 个字）、`correctAnswerCount`（答对几题能中这个奖，至少 1）、`prizeName`（奖品名称，最多 20 个字）、`amount`（中奖人数，1–10000）、`acceptType`（领奖方式 form / link / qrCode，不传按 form，并带默认表单字段）。领奖设置 `formInfo`、`prizeUrl`、`qrCode`、`qrCodeTips` 的含义同 `--accept-type` 下各项，写在同一项里；另可带 `thumbnail`、`realPrice`、`price`、`hiddenWinnerAmount` | JSON数组 |
| `--repeat-win-enabled` | 允许重复中奖：Y 开、N 关；不传时读回为 `null`（后台显示「关」） | Y/N |
| `--show-winner-code` | 兑换码（是否展示兑奖码）：Y 开、N 关；不传时读回为 `null`（后台显示「开」） | Y/N |
| `--show-winners` | 中奖名单（是否展示中奖名单）：Y 开、N 关；不传时读回为 `null`（后台显示「开」） | Y/N |
| `--receive-info` | 中奖者信息收集配置 | JSON字符串 |
| `--lottery-range` | 参与抽奖的观众：all（全部）、notWinning（未中奖用户）、customGroup（自定义分组）、userLabel（用户标签） | - |
| `--user-labels` | 用户标签ID（`platform label list` 列出的数字ID，不是频道观众标签），最多10个；需要 `--lottery-range userLabel` | 逗号分隔的数字ID |
| `--custom-group-ids` | 自定义分组ID，最多10个；需要 `--lottery-range customGroup` | 逗号分隔的ID |
| `--custom-group-lottery-type` | 分组抽取方式：average（等额）、random（随机）、specified（每组指定人数） | - |
| `--custom-group-lottery-amount` | 每组抽取数量；需要 `--custom-group-lottery-type average` | 数字 |
| `--custom-group-lottery-specified` | 每组抽取数量；需要 `--custom-group-lottery-type specified`，且每个分组都要出现一次 | JSON数组 |
| `--accept-type` | 领奖方式：none（不需要领取）、form（表单，默认）、link（外链）、qrCode（识别二维码）；只对 `--type` 不是 none 的抽奖有效 | - |
| `--prize-url` | 领奖外链；需要 `--accept-type link` | URL |
| `--qr-code` | 领奖二维码图片地址；需要 `--accept-type qrCode`。图片要在保利威允许的图片域名上（如 `s2.videocc.net`），否则接口返回 `非法图片域名` | URL |
| `--qr-code-tips` | 二维码旁的提示文字；需要 `--accept-type qrCode` | 字符串 |
| `-f, --force` | 跳过确认提示 | - |
| `-o, --output` | 输出格式 | table（默认）/ json |

### lottery list

| 选项 | 说明 | 格式 |
|------|------|------|
| `-c, --channel-id` | 频道ID（必填） | - |
| `--page` | 页码 | 数字，默认1 |
| `--size` | 每页数量 | 数字，默认10 |
| `-o, --output` | 输出格式 | table（默认）/ json |

### lottery get

| 选项 | 说明 | 格式 |
|------|------|------|
| `-c, --channel-id` | 频道ID（必填） | - |
| `--id` | 抽奖活动ID（必填） | - |
| `-o, --output` | 输出格式 | table（默认）/ json |

### lottery update

| 选项 | 说明 | 格式 |
|------|------|------|
| `-c, --channel-id` | 频道ID（必填） | - |
| `--id` | 抽奖活动ID（必填） | - |
| `--name` | 新的抽奖活动名称 | - |
| `--amount` | 新的中奖人数 | 数字 |
| `--prize-name` | 新的奖品名称 | - |
| `--type` | 新的参与条件，取值同 `lottery create` 的 `--type`；不传时保留原来的。哪些改得了一定要配什么，见「更新抽奖」 | none/invite/duration/comment/question |
| `--comment` | 新的评论内容，最多 20 个字，不能为空；只在参与条件是评论时有效，否则报错 | 字符串 |
| `--activity-duration` | 新的活动时长，单位分钟，1–999；只在有参与条件时有效，否则报错。不传时保留原来的；无条件抽奖改成有条件的必须传 | 数字 |
| `--invite-num` | 新的邀请人数，观众要邀请这么多位好友才能参与，至少 1；只在参与条件是邀请好友时有效，否则报错。不传时保留原来的；从别的条件改成邀请好友必须传 | 数字 |
| `--duration` | 新的观看时长，单位分钟，2–999，不能大于活动时长；只在参与条件是观看时长时有效，否则报错。不传时保留原来的；从别的条件改成观看时长必须传 | 数字 |
| `--repeat-win-enabled` | 允许重复中奖：Y 开、N 关。不传时保留原来的 | Y/N |
| `--show-winner-code` | 兑换码（是否展示兑奖码）：Y 开、N 关。不传时保留原来的 | Y/N |
| `--show-winners` | 中奖名单（是否展示中奖名单）：Y 开、N 关。不传时保留原来的 | Y/N |
| `--lottery-range` | 新的参与范围：all / notWinning / customGroup / userLabel；整体替换原范围，同 `lottery create` | - |
| `--user-labels` | 用户标签ID；需要 `--lottery-range userLabel` | 逗号分隔的数字ID |
| `--custom-group-ids` | 自定义分组ID；需要 `--lottery-range customGroup` | 逗号分隔的ID |
| `--custom-group-lottery-type` | 分组抽取方式；需要 `--lottery-range customGroup` | average / random / specified |
| `--custom-group-lottery-amount` | 每组抽取数量；需要 `--custom-group-lottery-type average` | 数字 |
| `--custom-group-lottery-specified` | 每组抽取数量；需要 `--custom-group-lottery-type specified` | JSON数组 |
| `--accept-type` | 新的领奖方式，同 `lottery create`；整体替换原领奖设置，不传时保留原来的 | - |
| `--prize-url` | 领奖外链；需要 `--accept-type link` | URL |
| `--qr-code` | 领奖二维码图片地址；需要 `--accept-type qrCode`。图片要在保利威允许的图片域名上（如 `s2.videocc.net`），否则接口返回 `非法图片域名` | URL |
| `--qr-code-tips` | 二维码旁的提示文字；需要 `--accept-type qrCode` | 字符串 |
| `-f, --force` | 跳过确认提示 | - |
| `-o, --output` | 输出格式 | table（默认）/ json |

### lottery delete

| 选项 | 说明 | 格式 |
|------|------|------|
| `-c, --channel-id` | 频道ID（必填） | - |
| `--id` | 抽奖活动ID（必填） | - |
| `-f, --force` | 跳过确认提示 | - |

### lottery winners

| 选项 | 说明 | 格式 |
|------|------|------|
| `-c, --channel-id` | 频道ID（必填） | - |
| `--lottery-id` | 抽奖ID（必填） | - |
| `--viewer-id` | 指定观众ID；传入后查询该观众中奖记录 | - |
| `--page` | 页码 | 数字，默认1 |
| `--limit` | 每页数量 | 数字，默认20 |
| `-o, --output` | 输出格式 | table（默认）/ json |

### lottery records

| 选项 | 说明 | 格式 |
|------|------|------|
| `-c, --channel-id` | 频道ID（必填） | - |
| `--session-id` | 场次ID | - |
| `--start-time` | 开始时间（毫秒时间戳） | 数字 |
| `--end-time` | 结束时间（毫秒时间戳） | 数字 |
| `--page` | 页码 | 数字，默认1 |
| `--limit` | 每页数量 | 数字，默认20 |
| `-o, --output` | 输出格式 | table（默认）/ json |

### lottery legacy-records

| 选项 | 说明 | 格式 |
|------|------|------|
| `-c, --channel-id` | 频道ID（必填） | - |
| `--start-time` | 开始时间（毫秒时间戳，必填） | 数字 |
| `--end-time` | 结束时间（毫秒时间戳，必填） | 数字 |
| `--session-id` | 场次ID | - |
| `--page` | 页码 | 数字，默认1 |
| `--limit` | 每页数量 | 数字，默认20 |
| `-o, --output` | 输出格式 | table（默认）/ json |

## 抽奖条件类型说明

| 类型 | 说明 | 必需参数 |
|------|------|----------|
| `none` | 无条件抽奖（默认） | - |
| `invite` | 邀请好友参与 | `--invite-num`（邀请人数，至少 1）、`--activity-duration`（活动时长，单位分钟，1–999） |
| `duration` | 观看时长抽奖 | `--duration`（观看时长，单位分钟，2–999，不能大于活动时长）、`--activity-duration`（活动时长，单位分钟，1–999） |
| `comment` | 发送指定评论参与抽奖 | `--comment`（评论内容，最多 20 个字）、`--activity-duration`（活动时长，单位分钟，1–999） |
| `question` | 回答问题抽奖 | `--per-answer-duration`（每题答题时间，单位秒，1–9999）、`--prize-info`（按奖项的奖品列表），`--answer-type` 可选（不传按逐题推送）。**目前仍建不成**：接口还要求题目模板 ID（`questionGroupId`），公开接口文档把它列为答题抽奖必填，而题目模板只能在后台「题目配置」里新建，公开 OpenAPI 没有新建模板的接口，`lottery create` 也没有传它的选项。所以三个选项都给对了，`lottery create --type question` 仍在发请求前报错（`--type question needs a question template (questionGroupId) ...`），不会建出残缺的抽奖 |

## 读回里的设置项

`lottery get -c <频道ID> --id 20521 -o json` 的 `data` 里，和后台「编辑抽奖」弹窗对应的字段：

| 字段 | 后台里的项 | 说明 |
|------|-----------|------|
| `lotteryCondition` | 参与条件 | none / invite / duration / comment / question |
| `comment` | 评论内容 | 评论类型才有 |
| `inviteNum`、`inviteType` | 邀请人数、邀请方式 | 邀请好友类型才有 |
| `duration` | 观看时长 | 单位分钟，同后台的输入框（2–999）。只有观看时长抽奖会设置它 |
| `activityDuration`、`activityDurationType` | 活动时长 | 数值加单位（minute / hour / second）；`lottery create --activity-duration` 和 `lottery update --activity-duration` 写的都是分钟 |
| `lotteryRange`、`lotteryOnlineEnabled` | 参与用户 | `lotteryRange` 为参与范围（all / notWinning / customGroup / userLabel）；`lotteryOnlineEnabled` 表示开奖时观众需在线，服务端默认 `Y` |
| `acceptType`、`formInfo`、`prizeUrl`、`qrCode`、`qrCodeTips` | 领奖方式及其设置 | |
| `repeatWinEnabled` | 允许重复中奖 | `Y` 开、`N` 关，可用 `lottery create` 或 `lottery update` 的 `--repeat-win-enabled` 设置；`null` 是没设置过，后台显示「关」 |
| `showWinnerCode` | 兑换码 | `Y` 开、`N` 关，可用 `lottery create` 或 `lottery update` 的 `--show-winner-code` 设置；`null` 是没设置过，后台显示「开」 |
| `showWinners` | 中奖名单 | `Y` 开、`N` 关，可用 `lottery create` 或 `lottery update` 的 `--show-winners` 设置；`null` 是没设置过，后台显示「开」 |

不传这三个开关时建完读回是 `null`，后台按默认显示（允许重复中奖关、兑换码开、中奖名单开）；创建或更新时传入 `Y` 或 `N` 即按传入值保存。

## 输出格式

### Table 格式（默认）

抽奖列表示例：
```
┌──────────┬─────────────────────┬──────────┬────────┬────────┬───────────────────┐
│ ID       │ Name                │ Type     │ Status │ Amount │ Prize             │
├──────────┼─────────────────────┼──────────┼────────┼────────┼───────────────────┤
│ 20521    │ 幸运抽奖            │ none     │ ended  │ 3      │ 神秘礼品          │
│ 20522    │ 邀请抽奖            │ invite   │ active │ 5      │ 优惠券            │
└──────────┴─────────────────────┴──────────┴────────┴────────┴───────────────────┘
```

中奖用户示例：
```
┌────────────┬────────────┬─────────────┬─────────────────────┐
│ Viewer ID  │ Nickname   │ Winner Code │ Win Time            │
├────────────┼────────────┼─────────────┼─────────────────────┤
│ viewer123  │ Winner1    │ ABC123      │ 2024-03-19 10:00:00 │
└────────────┴────────────┴─────────────┴─────────────────────┘
```

### JSON 格式

使用 `-o json` 选项输出结构化JSON数据，便于脚本处理。

## 相关文档

- [频道管理](./channel-management.md) - 频道基础操作
- [签到管理](./checkin.md) - 签到互动功能
- [聊天管理](./chat-management.md) - 聊天消息管理
