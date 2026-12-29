# 跨互动能力

命令族：`interaction`

用途：互动监听事件、任务奖励、互动脚本、点赞、奖励消息、邀请海报、问答 webhook。

执行前必须先运行：

```bash
<CLI> interaction --help
```

help 描述：Manage cross-cutting live interaction APIs

## 直接子命令

- `interaction event`: Manage interaction listener events
- `interaction favor`: Send likes for a viewer
- `interaction invite-poster`: Manage invite poster interaction helpers
- `interaction reward`: Send a reward message
- `interaction script`: Manage pseudo-live disk video interaction scripts
- `interaction subscribe`: Manage session interaction subscriptions
- `interaction task-reward`: Manage task reward activities
- `interaction teacher-answer`: Send a teacher answer to a student question
- `interaction webhook`: Manage student question webhook

## 场次互动监听订阅

`interaction subscribe` 保存的是长期订阅：从下一次开播起，每个场次自动挂载，下课结束本场监听并回调，订阅配置本身保留。`interaction event` 则是按墙钟的开始、结束时间监听一次。

```bash
# 频道级订阅：只在这个频道开播时挂载
<CLI> interaction subscribe save --room-id <频道ID> --task-list '[{"type":"loginCount"}]' --user-done-callback https://example.com/callback --force

# 不带 --room-id 是账号级订阅：账号下任意频道开播都会挂载一份，确认提示里会说明
<CLI> interaction subscribe save --task-list '[{"type":"loginPv"}]' --user-done-callback https://example.com/callback --force

# 带 --subscribe-id 是更新已保存的订阅
<CLI> interaction subscribe save --subscribe-id <订阅ID> --room-id <频道ID> --task-list '[{"type":"loginCount"}]' --user-done-callback https://example.com/callback --force

# 查询：带 --room-id 返回该频道的频道级订阅加账号级订阅（每条带 scope），不带只返回账号级
<CLI> interaction subscribe list --room-id <频道ID> -o json
<CLI> interaction subscribe list -o json

# 查询进行中的监听：--room-id 必填，不带 --session-id 默认查当前上课场次
<CLI> interaction subscribe running --room-id <频道ID> -o json
<CLI> interaction subscribe running --room-id <频道ID> --session-id <场次ID> -o json

# 删除订阅：带 --room-id 只删频道级订阅，不带 --room-id 只删账号级订阅，两者互不影响
<CLI> interaction subscribe remove --room-id <频道ID> --subscribe-ids <订阅ID1>,<订阅ID2> --force
<CLI> interaction subscribe remove --subscribe-ids <订阅ID> --force
```

- `--user-done-callback` 必填，须为 http 或 https 地址，服务端以 form-data 向它 POST 结果。
- `--task-list` 是 JSON 数组，每项的 `type` 取：`onlineTime`、`signCount`、`likesCount`、`speakCount`、`customCount`、`loginDays`（观众达标时回调）；`loginCount`、`loginPv`、`loginList`、`taskEndTimeOnline`（本场下课、监听结束时回调）；`parent`（用嵌套的 `taskList` 组合子任务）。每种类型另有必填字段，以接口文档为准。
- 删除时 `--room-id` 决定删除范围：传入删频道级、不传删账号级；若当前正在上课会先结束本场对应监听再删除订阅配置。

## 任务奖励（后台「营销互动 › 任务奖励」）

后台这一页对应 `interaction task-reward`：`list`、`create`、`update` 带频道 ID，`stop`、`delete` 只带活动 ID。没有读取单个活动的子命令，读回一律用 `list`，再按 `activityId` 挑出要的那一条。

```bash
# 列出频道下的全部活动
<CLI> interaction task-reward list -c <频道ID> --page 1 --size 100 -o json
```

- `-c` 必填，只列这一个频道的活动（`interaction subscribe list` 不带频道时查的是账号级订阅，两者不一样）。
- 默认每页 10 条，活动多时加 `--size`（1–1000）或翻 `--page`。
- 一律加 `-o json`：默认的表格把整个 `contents` 塞进一个格子，一行一万多个字符，没法读。

`-o json` 返回 `pageNumber`、`pageSize`、`totalPages`、`totalItems`（活动总数）和 `contents`（活动数组）。每个活动的字段：

| 字段 | 含义 |
| --- | --- |
| `activityId` | 活动 ID，`update`、`stop`、`delete` 用它 |
| `activityName` | 任务名称 |
| `taskRule` | 任务规则，取值见下表 |
| `status` | 任务状态，取值见下表 |
| `activityMode` | 活动方式，目前只有 `1`（定时任务：到任务时间才生效） |
| `startTime`、`endTime` | 任务时间的起止，13 位毫秒时间戳，换成北京时间再汇报 |
| `tasks` | 规则数组，每条带 `sort`（顺序）、`reachCondition`（达成条件）、`rewardSetting`（奖励内容）、`acceptSetting`（领奖设置）、`participationCondition`（参与用户），取值见下一小节 |

后台列表显示的是文案，接口返回的是代码：

| 后台的列 | 字段 | 取值 |
| --- | --- | --- |
| 任务规则 | `taskRule` | `1` 解锁任务（观众按顺序解锁任务，完成后获得奖励）；`2` 并行任务（观众可同时参与多个任务，达成即获得奖励） |
| 任务状态 | `status` | `0` 已结束；`1` 未开始；`2` 进行中 |

- 新建出来的活动是 `status` `1`（未开始）。后台里未开始的活动可以编辑、删除，进行中的可以结束、查看，已结束的可以查看、删除；`stop` 对未开始的活动报「任务奖励活动未开始，不能结束」。
- `interaction task-reward stats -c <频道ID> -o json` 是各活动的参与统计，没有人参与时 `totalItems` 是 `0`。它不返回任务状态，任务状态只看 `list` 的 `status`。

### 新建、修改、结束、删除活动

```bash
# 新建：并行任务，一条规则（累计签到满 1 次，奖励是无奖励）
<CLI> interaction task-reward create -c <频道ID> --activity-name <任务名称> --task-rule 2 --start-time <毫秒时间戳> --end-time <毫秒时间戳> --tasks-json '[{"reachCondition":{"type":"sign","amount":1},"rewardSetting":{"type":"nothing","amount":0,"limit":0}}]' --force -o json

# 修改名称：规则、任务规则、两个时间每次都要带全，照抄读回的值
<CLI> interaction task-reward update -c <频道ID> --activity-id <活动ID> --activity-name <新任务名称> --task-rule 2 --start-time <毫秒时间戳> --end-time <毫秒时间戳> --tasks-json '<规则 JSON 数组>' --force -o json

# 结束进行中的活动、删除活动：只认活动 ID，不带频道
<CLI> interaction task-reward stop --activity-id <活动ID> --force -o json
<CLI> interaction task-reward delete --activity-id <活动ID> --force -o json
```

- `create` 成功时 `-o json` 只输出活动 ID，读回用上面的 `list`。`--help` 对 `--tasks-json`、`--task-rule` 各只有一句话，结构和取值以本节为准。
- 新建、修改、结束、删除在非交互环境都要带 `--force`，全局的 `--yes` 对 `interaction` 下的命令不起作用。
- 两个时间是 13 位毫秒时间戳，写成日期字符串会被拒绝。开始时间要晚于现在（否则「任务奖励活动开始时间错误」），结束时间要大于开始时间（否则报 `endTime must be greater than startTime`；这一条是 SDK 在发请求之前拦的，但输出和接口报错一个样子，前面同样带着 `createTaskRewardActivity failed:` 或 `updateTaskRewardActivity failed:`）；同一频道里活动的时间不能重叠（否则「该时间段已有其他任务，请重新选择时间」，修改时同样校验）。
- 任务名称最多 20 个字，和后台的名称框一致。`create` 和 `update` 遇到超过 20 个字的名称都在发请求之前拦下，报 `Task reward create options validation failed: --activity-name must be at most 20 characters`（`update` 的前缀是 `Task reward update`）。接口自己最长 64 个字符，再长才报「系统异常」，但后台编辑页的名称框只显示前 20 个字。同一条命令里几处不合规定时，这几条校验一起报出，用逗号分开。
- `stop` 只能结束进行中的活动，对未开始的活动报「任务奖励活动未开始，不能结束」；不想要的活动直接 `delete`。
- `update` 和 `delete` 对不存在的活动 ID 也返回成功，改完、删完都要用 `list` 读回确认。

`--task-rule` 是任务规则，对应后台的两个选项：

| 取值 | 后台的选项 | 含义 |
| --- | --- | --- |
| `1` | 解锁任务 | 观众按顺序解锁任务（按 `tasks` 里的顺序一条条解锁），完成后获得奖励 |
| `2` | 并行任务 | 观众可同时参与多个任务，达成即获得奖励 |

其它值报「任务规则不合法」。

`--tasks-json` 是规则的 JSON 数组，至少 1 条、最多 10 条（超过报「任务列表超过限制10」）。每条规则：

| 键 | 必填 | 含义 |
| --- | --- | --- |
| `reachCondition` | 是 | 达成条件，见下表 |
| `rewardSetting` | 是 | 奖励内容，见下表 |
| `acceptSetting` | 否 | 领奖设置，不写等于关闭 |
| `participationCondition` | 否 | 参与用户，不写等于全部观众 |
| `sort` | 否 | 顺序，不写按数组顺序排 1、2、3… |

达成条件 `reachCondition` 写成 `{"type":"<类型>","amount":<数值>}`，只有 `comment` 例外（见下表）：

| `type` | 后台的达成条件 | `amount` 的单位 | 后台填写的范围 | 备注 |
| --- | --- | --- | --- | --- |
| `sign` | 累计签到 | 次 | 1–500 | 超过 500 时 CLI 在发请求之前拦下 |
| `online` | 在线时长 | 分钟 | 1–1440 | 不能超过活动总时长（结束减开始），否则报「在线时长最大分钟数不可超过活动总时长」 |
| `questionnaire` | 答对题目 | 道 | 1–50 | 必须带 `templateId`，见下 |
| `custom` | 自定义 | — | — | 公开接口文档里有，后台新建时选不到 |
| `comment` | 发送指定评论 | — | — | 不写 `amount`，必带 `speakContent`，见下 |

- 类型名只能是上表的写法，别的（比如监听订阅 `--task-list` 里的 `signCount`、`onlineTime`）报「达成条件类型不合法」；`amount` 小于 1 报「达成条件数值不能小于1」。
- 同一个活动里，类型和数值都相同的达成条件只能有一条，否则报「达成条件“在线时长”不能重复」这样的提示；类型相同、数值不同可以。
- `questionnaire` 要带 `templateId`（数字型的题目模板 ID）：不带报「问卷任务问卷模板不能为空」，填不存在的数字报「非法问卷」。`questionnaire create`、`qa add-edit` 返回的问卷和答题卡 ID 是字符串，这个接口不认（报 JSON parse error）。数字模板 ID 的来源公开接口文档没写，后台是在「题目设置」弹窗里选的；CLI 现有的问卷、答题卡命令给不出这种 ID，带「答对题目」的活动目前只能在后台建。
- 累计签到的次数 CLI 按后台的上限校验：`amount` 超过 500 时，`create` 和 `update` 都在发请求之前拦下，报 `Task reward create options validation failed: tasks[0].reachCondition.amount must be at most 500 for sign`（`tasks` 后面的数字是这条规则在数组里的位置，从 0 数起；`update` 的前缀是 `Task reward update`）。小于 1 仍由接口报「达成条件数值不能小于1」。
- `comment` 是发送指定评论：`reachCondition` 写成 `{"type":"comment","speakContent":"<评论内容>"}`，观众在聊天室发送一次完全一致的评论即达成。`speakContent` 不能为空、最多 200 个字，只写空格也算空；不合规时 CLI 在发请求之前拦下，报 `createTaskRewardActivity failed: tasks[0].reachCondition.speakContent is required and cannot be empty` 或 `…speakContent cannot exceed 200 characters for comment`（接口自己的文案是「指定评论不能为空或超过200个字符」）。`amount` 不用写，写了也会被接口改成 `1`，`list` 读回的 `amount` 固定是 `1`。
- 其它类型的范围只是后台输入框的限制，接口不校验，CLI 也不拦（在线时长只有接口那条不超过活动总时长的校验）：按后台的范围填，才和后台建出来的活动一致。

奖励内容 `rewardSetting`：

| `type` | 后台的奖励内容 | 要带的键 | 后台填写的范围 |
| --- | --- | --- | --- |
| `custom` | 自定义 | `customReward`（自定义奖励的文字）、`limit`，`amount` 写 0 | `customReward` 最多 10 个字 |
| `nothing` | 无奖励 | `amount` 写 0、`limit` 写 0 | |
| `cash` | 现金红包 | `amount`、`limit` | `amount` 的单位是分，只收整数；后台填的是元，0.3–200 元（0.5 元就是 `50`） |
| `point` | 积分 | `amount`、`limit` | `amount` 1–9999 |
| `externalPoint` | 外部积分 | `amount`、`limit` | `amount` 1–9999 |

- 奖励份数 `limit`：`-1` 是不限制奖励份数；`1`–`10000` 是限制奖励份数，前 N 名达到的观众才能获得奖励；无奖励写 `0`。
- 类型名只能是上表的写法，别的报「奖励类型不合法」；现金的 `amount` 是 0 报「现金奖励金额不能为0」。范围同样只是后台的限制，接口不校验。
- 现金红包规则可以再带 `cashPaymentMethod`：`headquarters`（后台的默认值）或 `inviter`（后台的「由邀请员承担」，后台要频道开启了邀请观看才能勾选；接口两个值都接受）。不写时读回是 `null`。
- `list` 读回的 `amount`、`limit`、`customReward` 就是写入的值，现金的 `amount` 读回也是分。

领奖设置 `acceptSetting`（后台里是自定义奖励那一行的「领奖设置」按钮）：

```json
{"activeAcceptEnabled":"Y","acceptType":"form","formInfo":[{"field":"姓名","tips":"请输入您的名称","type":"userName","required":true},{"field":"手机","tips":"请输入您的手机号码","type":"userPhone","required":true}],"prizeUrl":"","qrCode":"","qrCodeTips":""}
```

| 键 | 含义 |
| --- | --- |
| `activeAcceptEnabled` | 观众主动领奖的开关，`Y` 开、`N` 关，别的值报「观众主动领奖开关值异常」。不写 `acceptSetting` 或只写 `{"activeAcceptEnabled":"N"}` 都是关 |
| `acceptType` | 固定写 `form`（观众填写表单） |
| `formInfo` | 领奖信息的数组，开关为 `Y` 时必须有，否则报「任务奖励领取方式错误」。每项的 `field` 是字段名、`tips` 是提示语，都不能为空（否则报「字段名不能为空」「提示语不能为空」）；`type` 是 `userName`（姓名）或 `userPhone`（手机）；`required` 是是否必填 |
| `prizeUrl`、`qrCode`、`qrCodeTips` | 任务奖励用不到，留空字符串或不写 |

参与用户 `participationCondition`：不写，或者写 `{"type":"all","userLabels":[]}`，是全部观众都能参与。按用户标签限定参与人（`{"type":"userLabel","userLabels":["…"]}`）要的标签 ID 是数字，`viewer label list` 返回的 ID 是字符串，这个接口不认，目前只能在后台选。

修改活动：`update` 是整份覆盖，不是只改传了的项。`--tasks-json` 每次都要带；漏了 `--task-rule` 报「任务规则不能为空」，漏了时间报「任务奖励活动时间错误」。只改名称或结束时间时，其余参数照抄 `list` 读回的值。

名称是例外：不带 `--activity-name` 就是保留原来的名称。写成空字符串时 CLI 在发请求之前拦下，报 `Task reward update options validation failed: --activity-name cannot be empty; leave it out to keep the current name`：空值会被丢出请求，接口保留原名称却回答成功，要的改动其实没有发生。存量活动的名称超过 20 个字时（旧版 CLI 或接口建的），不要照抄读回的名称，会被上面那条拦下：不带 `--activity-name` 就是保留它，或者借修改换一个 20 个字以内的新名称。

## 使用规则

- 需要输出给用户或后续处理时，优先加 `-o json` 或 `--output json`，但必须以 help 是否支持为准。
- 写入、删除、推送、启停、导入、批量处理类子命令必须先确认；命令支持 `--force` 时，只有用户明确授权才使用。
- 参数名、短参数和必填项必须从最深层 `--help` 获取，不要从本文件猜测。
