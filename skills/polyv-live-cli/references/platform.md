# 平台账号信息管理命令

## 概述

平台账号信息管理命令用于查看和配置保利威账号的基本信息和开关配置。

## 命令列表

| 命令 | 描述 |
|------|------|
| `platform get` | 获取账号基本信息 |
| `platform switch get` | 获取账号开关配置 |
| `platform switch update` | 更新账号开关配置 |
| `platform callback get` | 获取回调设置 |
| `platform callback update` | 更新回调设置 |
| `platform setting get` | 获取全局频道设置 |
| `platform setting update` | 更新全局频道设置 |
| `platform anchor list` | 查询主讲列表 |
| `platform anchor get` | 查询主讲详情 |
| `platform anchor create` | 创建主讲 |
| `platform anchor update` | 更新主讲信息及关联/取消关联频道 |
| `platform anchor update-status` | 启用或禁用主讲 |
| `platform anchor relation-list` | 查询主讲已关联的频道列表 |
| `platform anchor unrelation-list` | 查询主讲未关联的频道列表 |

## platform get

获取账号基本信息，包括用户ID、邮箱、频道数、连麦限制等。

### 用法

```bash
<CLI> platform get [选项]
```

### 选项

| 选项 | 简写 | 描述 | 默认值 |
|------|------|------|--------|
| `--output` | `-o` | 输出格式 (table\|json) | table |

### 示例

```bash
# 获取账号基本信息（表格格式）
<CLI> platform get

# 获取账号基本信息（JSON格式）
<CLI> platform get -o json
```

### 输出字段说明

| 字段 | 描述 |
|------|------|
| 用户 ID | 保利威账号的用户ID |
| 邮箱 | 账号绑定的邮箱地址 |
| 最大频道数 | 账号可创建的最大频道数量 |
| 总频道数 | 当前已创建的频道总数 |
| 可用频道数 | 剩余可创建的频道数量 |
| 连麦限制 | 连麦功能的限制数 |
| 观看域名 | 自定义观看域名（如已配置） |

### JSON 输出示例

```json
{
  "userId": "user123",
  "email": "admin@example.com",
  "maxChannels": 100,
  "totalChannels": 10,
  "availableChannels": 90,
  "linkMicLimit": 10,
  "watchDomain": "https://live.example.com"
}
```

---

## platform switch get

获取账号的开关配置状态。返回项中的 `type` 值可作为 `platform switch update --param` 的参数。

### 用法

```bash
<CLI> platform switch get [选项]
```

### 选项

| 选项 | 简写 | 描述 | 默认值 |
|------|------|------|--------|
| `--output` | `-o` | 输出格式 (table\|json) | table |

### 示例

```bash
# 获取开关配置（表格格式）
<CLI> platform switch get

# 获取开关配置（JSON格式）
<CLI> platform switch get -o json
```

### 输出字段说明

| 字段 | 描述 |
|------|------|
| `type` | 开关参数名 |
| `enabled` | 开关状态（Y/N） |

### JSON 输出示例

```json
[
  {
    "type": "isClosePreview",
    "enabled": "N"
  },
  {
    "type": "mobileWatch",
    "enabled": "Y"
  }
]
```

---

## platform switch update

更新账号的开关配置。

### 用法

```bash
<CLI> platform switch update --param <参数名> --enabled <Y|N> [选项]
```

### 选项

| 选项 | 简写 | 描述 | 必需 | 默认值 |
|------|------|------|------|--------|
| `--param` | - | 开关参数名称 | 是 | - |
| `--enabled` | - | 启用状态 (Y\|N) | 是 | - |
| `--force` | `-f` | 跳过确认提示 | 否 | - |
| `--output` | `-o` | 输出格式 (table\|json) | 否 | table |

### 可用参数

| 参数名 | 描述 |
|--------|------|
| `isClosePreview` | 系统观看页开关（Y 表示关闭系统观看页） |
| `mobileWatch` | 移动端观看开关 |
| `mobileAudio` | 移动端音频开关 |
| `autoPlay` | 自动播放开关 |
| `booking` | 预约开关 |
| `redPack` | 红包开关 |
| `shareBtnEnabled` | 分享按钮开关 |
| `chat` | 聊天开关 |
| `chatPlayBack` | 回放聊天开关 |
| `closeChaterList` | 在线列表开关（Y 表示关闭在线列表） |
| `consultingMenu` | 咨询菜单开关 |
| `closeDanmu` | 弹幕开关（Y 表示关闭弹幕） |
| `praise` | 点赞开关 |
| `welcome` | 欢迎语开关 |
| `viewerSendImgEnabled` | 观众发图开关 |
| `sendFlowersEnabled` | 送花开关 |
| `pushSharingEnabled` | 推送分享开关 |
| `qaMenuEnabled` | 问答菜单开关 |
| `filterManagerMsgEnabled` | 过滤管理员消息开关 |
| `showCustomMessageEnabled` | 自定义消息显示开关 |
| `chatOnlineNumberEnable` | 聊天在线人数开关 |
| `pvShowEnabled` | PV 展示开关 |
| `recordAutoConvertEnabled` | 频道录制完成后自动转存开关 |
| `rtsEnabled` | RTS 开关 |

### 示例

```bash
# 启用聊天功能
<CLI> platform switch update --param chat --enabled Y

# 关闭弹幕
<CLI> platform switch update --param closeDanmu --enabled Y

# JSON输出
<CLI> platform switch update --param autoPlay --enabled N -o json
```

### 错误处理

| 错误情况 | 错误信息 |
|----------|----------|
| 参数为空 | `param (配置项名称) 是必需的` |
| enabled 值无效 | `enabled 必须是 Y 或 N` |
| 不支持的参数 | `不支持的配置项: xxx。可用配置项: isClosePreview, mobileWatch, mobileAudio, autoPlay, booking, redPack, shareBtnEnabled, chat, chatPlayBack, closeChaterList, consultingMenu, closeDanmu, praise, welcome, viewerSendImgEnabled, sendFlowersEnabled, pushSharingEnabled, qaMenuEnabled, filterManagerMsgEnabled, showCustomMessageEnabled, chatOnlineNumberEnable, pvShowEnabled, recordAutoConvertEnabled, rtsEnabled` |

---

## API 映射

| CLI 命令 | SDK 方法 | API 端点 |
|----------|----------|----------|
| `platform get` | `account.getUserInfo()` | `/live/v3/user/get-info` |
| `platform switch get` | `account.switchGet()` | `/live/v3/user/switch/get` |
| `platform switch update` | `account.switchUpdate()` | `/live/v3/user/switch/update` |
| `platform callback get` | `v4User.getCallback()` | `/live/v4/user/callback/get` |
| `platform callback update` | `v4User.updateCallback()` | `/live/v4/user/callback/update` |
| `platform setting get` | `v4User.getGlobalChannelSettings()` | `/live/v4/user/global-setting/switch/get` |
| `platform setting update` | `v4User.updateGlobalChannelSettings()` | `/live/v4/user/global-setting/switch/update` |

---

## platform callback get

获取回调设置，包括回调URL和启用状态。

### 用法

```bash
<CLI> platform callback get [选项]
```

### 选项

| 选项 | 简写 | 描述 | 默认值 |
|------|------|------|--------|
| `--output` | `-o` | 输出格式 (table\|json) | table |

### 示例

```bash
# 获取回调设置（表格格式）
<CLI> platform callback get

# 获取回调设置（JSON格式）
<CLI> platform callback get -o json
```

### 输出字段说明

| 字段 | 描述 |
|------|------|
| 回调 URL | 接收回调通知的URL地址 |
| 是否启用 | 回调功能是否启用（是/否） |

### JSON 输出示例

```json
{
  "url": "https://example.com/callback",
  "enabled": true
}
```

---

## platform callback update

更新回调设置，可以更新回调URL和启用状态。

### 用法

```bash
<CLI> platform callback update [选项]
```

### 选项

| 选项 | 简写 | 描述 | 必需 | 默认值 |
|------|------|------|------|--------|
| `--url` | - | 直播状态回调URL（写入 `streamCallbackUrl`，必须以 http:// 或 https:// 开头） | 否 | - |
| `--clear-url` | - | 清空直播状态回调URL（写入空字符串到 `streamCallbackUrl`） | 否 | - |
| `--enabled` | - | 回放生成回调启用状态 (Y\|N)，对应 `rebirthVodCallbackEnabled` | 否 | - |
| `--force` | `-f` | 跳过确认提示 | 否 | - |
| `--output` | `-o` | 输出格式 (table\|json) | 否 | table |

**注意：** 至少需要提供一个选项（`--url`、`--clear-url` 或 `--enabled`）。

### 示例

```bash
# 更新直播状态回调URL
<CLI> platform callback update --url https://example.com/callback

# 清空直播状态回调URL
<CLI> platform callback update --clear-url

# 启用回放生成回调
<CLI> platform callback update --enabled Y

# 禁用回放生成回调
<CLI> platform callback update --enabled N

# 同时更新直播状态回调URL和回放生成回调状态
<CLI> platform callback update --url https://example.com/callback --enabled Y

# JSON格式输出
<CLI> platform callback update --url https://example.com/callback -o json
```

### 错误处理

| 错误情况 | 错误信息 |
|----------|----------|
| 无参数提供 | `至少需要提供一个参数 (url 或 enabled)` |
| URL格式错误 | `url 必须以 http:// 或 https:// 开头` |
| enabled值无效 | `enabled 必须是 Y 或 N` |

---

## platform setting get

获取全局频道设置，包括并发观看人数、自动转码、打赏等功能的状态。

### 用法

```bash
<CLI> platform setting get [选项]
```

### 选项

| 选项 | 简写 | 描述 | 默认值 |
|------|------|------|--------|
| `--output` | `-o` | 输出格式 (table\|json) | table |

### 示例

```bash
# 获取全局频道设置（表格格式）
<CLI> platform setting get

# 获取全局频道设置（JSON格式）
<CLI> platform setting get -o json
```

### 输出字段说明

| 设置项 | 描述 |
|--------|------|
| 最大并发观看人数 | 最大并发观看人数开关（开启/禁用） |
| 自动转码 | 自动转码功能开关 |
| 打赏功能 | 打赏功能开关 |
| 转存自动上传 | 转存自动上传PPT开关 |
| 转存自动转码 | 转存自动转码开关 |
| PPT全屏 | PPT全屏显示开关 |
| 封面图片类型 | 播放器封面图片类型（contain/cover） |

**注意：** `testModeButtonEnabled` 只能通过 `platform setting update --test-mode-button-enabled` 写入，`platform setting get` 不返回该字段。

### JSON 输出示例

```json
{
  "channelConcurrencesEnabled": "Y",
  "timelyConvertEnabled": "Y",
  "donateEnabled": "N",
  "rebirthAutoUploadEnabled": "N",
  "rebirthAutoConvertEnabled": "N",
  "pptCoveredEnabled": "N",
  "coverImgType": "contain"
}
```

---

## platform setting update

更新全局频道设置，可以同时更新多个设置项。

### 用法

```bash
<CLI> platform setting update [选项]
```

### 选项

| 选项 | 描述 | 值 |
|------|------|------|
| `--channel-concurrences-enabled` | 最大并发观看人数开关 | Y/N |
| `--timely-convert-enabled` | 自动转码开关 | Y/N |
| `--donate-enabled` | 打赏功能开关 | Y/N |
| `--rebirth-auto-upload-enabled` | 转存自动上传PPT | Y/N |
| `--rebirth-auto-convert-enabled` | 转存自动转码 | Y/N |
| `--ppt-covered-enabled` | PPT全屏开关 | Y/N |
| `--cover-img-type` | 封面图片类型 | contain/cover |
| `--test-mode-button-enabled` | 测试模式按钮（只写，不会由 `platform setting get` 返回） | Y/N |
| `--force` | 跳过确认提示 | - |
| `--output` | 输出格式 (table\|json) | table |

**注意：** 至少需要提供一个设置选项。

### 示例

```bash
# 更新单个设置
<CLI> platform setting update --channel-concurrences-enabled Y

# 更新多个设置
<CLI> platform setting update \
  --channel-concurrences-enabled Y \
  --timely-convert-enabled Y \
  --donate-enabled N

# 更新封面图片类型
<CLI> platform setting update --cover-img-type contain

# JSON格式输出
<CLI> platform setting update --donate-enabled Y -o json
```

### 错误处理

| 错误情况 | 错误信息 |
|----------|----------|
| 无参数提供 | `至少需要提供一个参数 (At least one parameter is required)` |
| Y/N值无效 | `xxx 必须是 Y 或 N` |
| 封面类型无效 | `coverImgType 必须是 contain 或 cover` |

---

## platform anchor 主讲管理

用于管理账号级主讲（主播）及其与频道的关联关系。

### 常用子命令

| 命令 | 说明 |
|------|------|
| `<CLI> platform anchor list` | 分页列出主讲，不带条件时是第 1 页、每页 10 条；支持 `--nickname`（模糊匹配）、`--sex (M\|W)`、`--status (0\|1，0=禁用，1=启用)`、`--page`、`--page-size`（最大 1000）；返回字段的含义见下面「主讲列表的返回字段」 |
| `<CLI> platform anchor get --anchor-id <ID>` | 获取主讲详情 |
| `<CLI> platform anchor create --nickname <昵称> [--sex <U\|M\|W>] [--avatar <URL>] [--actor <头衔>] [--mobile <手机号>] [--wx-qr-code <图片URL>] [--wx-work-qr-code <图片URL>] [--profile-photos <图片URL,...>]` | 创建主讲，昵称最长 20 个字。`--sex` 省略时是 `U`（未知）；`--avatar` 可省略，省略时用系统默认头像 `https://s1.videocc.net/default-img/avatar/teacher.png`（与后台新建表单的预填值相同）；可选 `--description`、`--add-channel-ids`、`--force`。后台表单「更多设置」里的头衔、主讲手机、主讲微信二维码、企业微信二维码、主讲形象分别是 `--actor`（最长 100 个字符）、`--mobile`（最长 20 个字符）、`--wx-qr-code`（主讲微信二维码图片的 URL）、`--wx-work-qr-code`（企业微信二维码图片的 URL）、`--profile-photos`（主讲形象图片的 URL，多张用英文逗号分隔，最多 6 张） |
| `<CLI> platform anchor update --anchor-id <ID>` | 更新主讲信息或关联频道，支持 `--nickname`、`--sex <U\|M\|W>`、`--avatar`、`--description`、`--actor <头衔>`、`--mobile <手机号>`、`--wx-qr-code <图片URL>`、`--wx-work-qr-code <图片URL>`、`--profile-photos <图片URL,...>`、`--add-channel-ids <ID,ID>`、`--del-channel-ids <ID,ID>`、`--force`；没带的选项保持原值 |
| `<CLI> platform anchor update-status --anchor-id <ID> --status <0\|1>` | 启用（`1`）或禁用（`0`）主讲 |
| `<CLI> platform anchor relation-list --anchor-id <ID> [--order-by <startTimeAsc\|startTimeDesc>]` | 查询主讲已关联的频道列表，分页，默认第 1 页、每页 10 条（`--page`、`--page-size`）；`--order-by` 按频道开播时间升序（`startTimeAsc`）或降序（`startTimeDesc`）排，见下面「主讲关联频道列表」 |
| `<CLI> platform anchor unrelation-list --anchor-id <ID>` | 查询主讲未关联的频道列表 |
| `<CLI> platform anchor wechat-bind-qr-code --anchor-id <ID> --output-file <图片路径> [--rebind]` | 取主讲微信绑定邀请链接，并把它的二维码存成本地 PNG；`--rebind` 取换绑链接 |

**注意：**
- `platform anchor create` 只必须给 `--nickname`。`--sex` 可省略，省略时是 `U`（未知，后台表单的默认值），也收 `M`（男）、`W`（女），别的值在发请求前报 `sex must be U, M or W`；头像留空即可，不要为了通过校验随手编一个 URL。`platform anchor update --sex` 同样收 `U`（未知）、`M`、`W`，省略时保持原值；`platform anchor list --sex` 目前仍只收 `M`、`W`。
- 主讲没有删除命令（CLI 和后台都不能删），新建前先向用户确认确实需要。
- `--wx-qr-code`、`--wx-work-qr-code`、`--profile-photos` 的图片必须放在 `videocc.net`、`polyv.net` 或 `polyv.cn` 的域名下，这是接口自己的规则（别处的图片接口报 `非法图片域名`），CLI 在发请求前按同样的规则拦下，退出码 1。`--actor`、`--mobile` 超长，或 `--profile-photos` 超过 6 张、一张都没给，同样在发请求前报错。这几项建好后用 `platform anchor get --anchor-id <ID>` 读回，字段名和选项一致：`actor`、`mobile`、`wxQrCode`、`wxWorkQrCode`、`profilePhotoList`（数组）。
- `platform anchor update` 也能改头衔、主讲手机、主讲微信二维码、企业微信二维码和主讲形象（`--actor`、`--mobile`、`--wx-qr-code`、`--wx-work-qr-code`、`--profile-photos`），选项名、取值规则和报错都和新建时相同。没带的选项保持原值；要清空就给空值，例如 `--actor ""`、`--profile-photos ""`。`--profile-photos` 给的是完整的一组，会替换掉原来的全部形象照。改完用 `platform anchor get --anchor-id <ID>` 读回。
- `platform anchor update` 传入 `--add-channel-ids` 时，CLI 会先逐个校验频道 ID 是否存在，不存在时直接报错退出，避免服务端静默忽略非法频道号。
- `platform anchor update` 传入 `--del-channel-ids` 时，CLI 会先读这位主讲的关联列表，其中有没关联过的频道就报错 `频道未关联该主讲: <频道号>` 并退出，什么都不会改。服务端对未关联的频道也返回成功，所以这一步校验由 CLI 完成；对已经取消过关联的频道再取消一次，同样报这个错。
- 主讲是否已绑定微信看 `platform anchor get` 返回的 `wxBound`。微信绑定和换绑的邀请链接没有接口可取，后台是按主讲详情里的 `encryptedAnchorId` 拼出 `https://live.polyv.cn/others/anchor-wechat-bind/index.html?anchorId=<encryptedAnchorId>`，换绑再加 `&rebind=1`。`platform anchor wechat-bind-qr-code` 先读一次主讲详情，再在本地生成图片，不访问任何图片服务。JSON 输出包含 `anchorId`、`nickname`、`wxBound`、`mode`（`bind` 或 `rebind`）、`url`、`outputFile`（绝对路径）。目标目录不存在时会一并创建，已有的同名文件会被替换。主讲不存在时退出码 1（`找不到主讲: <主讲ID>`；接口对不存在的主讲返回空而不是报错，这一步判断由 CLI 完成），不写文件。CLI 没有解除主讲微信绑定的命令：后台用的是登录态接口，公开接口清单里没有等价接口。
- 写操作在非交互模式下请带上 `--force`（`-f`）。

### 主讲列表的返回字段

`platform anchor list -o json` 返回一个分页对象，主讲在 `contents` 数组里。后台「主讲管理」列表的各列对应如下：

| 字段 | 含义 |
|------|------|
| `totalItems` | 主讲总数，就是后台列表上的「共 N 条」 |
| `pageNumber`、`pageSize`、`totalPages` | 当前页码、每页条数（默认 10）、总页数 |
| `contents[].anchorId` | 主讲 ID |
| `contents[].nickname` | 昵称 |
| `contents[].status` | `0` 是禁用，`1` 是启用，对应后台列表的「启用 / 禁用」；和筛选参数 `--status` 的取值相同 |
| `contents[].channelCount` | 当前关联的频道数；关联了哪些频道用 `platform anchor relation-list --anchor-id <ID>` 读 |
| `contents[].sessionCount`、`contents[].watchDuration` | 开播场次数、观看累计时长（分钟） |
| `contents[].sex`、`contents[].avatar` | 性别（`U` 未知、`M` 男、`W` 女）、头像 |
| `contents[].wxBound` | 是否已绑定微信 |
| `contents[].encryptedAnchorId` | 加密后的主讲 ID，微信绑定链接用它拼出来 |

- 回答「一共有多少个主讲」读 `totalItems`，「现在是启用还是禁用」读 `status`（`0` 禁用、`1` 启用），它是数字，不是 `Y` / `N`。
- 不带 `-o json` 时，表格输出把整个分页对象打成两列（字段名、值），每条主讲的原样 JSON 挤在 `Contents` 一个单元格里，没有「启用 / 禁用」字样。要逐个主讲列出 ID、昵称、状态、频道数，一律加 `-o json`。
- `platform anchor get` 的返回里也有 `status`，含义相同；详情里没有 `channelCount`，关联频道数只在列表里有。

### 主讲关联频道列表

`platform anchor relation-list -o json` 返回一个分页对象，频道在 `contents` 数组里，每条有 `channelId`、`name`、`startTime`（开播时间，毫秒时间戳）、`endTime`、`liveStatus`、`streamType`、`splashImg`、`lastPushStreamTime`。后台主讲详情的「已关联频道」按开播时间排序，对应 `--order-by`：

| 后台的排序 | 命令 |
|------|------|
| 开播时间升序 | `<CLI> platform anchor relation-list --anchor-id <ID> --order-by startTimeAsc -o json` |
| 开播时间降序 | `<CLI> platform anchor relation-list --anchor-id <ID> --order-by startTimeDesc -o json` |

- 排序由接口完成（接口参数 `sortField`），不要自己拉取后在本地重排。不带 `--order-by` 时是接口的默认顺序，实测不是开播时间升序（两场的样本里开播晚的在前），要按开播时间排就带上它。
- `--order-by` 只收 `startTimeAsc`、`startTimeDesc` 两个值，写法与 `channel list --order-by` 相同；接口原文的 `startTime_asc` 不收，别的值在发请求前报 `order-by must be startTimeAsc or startTimeDesc`，退出码 1。
- `platform anchor unrelation-list` 没有排序参数，`--order-by` 只在 `relation-list` 上。
- 空列表不代表主讲不存在：主讲不存在时接口同样返回空页（`totalItems` 为 0），退出码 0。

### 示例

```bash
# 主讲总数，以及第 1 页每位主讲的状态（status：0 禁用、1 启用）和关联频道数
<CLI> platform anchor list -o json

# 只看禁用的主讲；按昵称模糊查找
<CLI> platform anchor list --status 0 -o json
<CLI> platform anchor list --nickname 张老师 -o json

# 只给昵称新建主讲：性别是默认的未知（U），头像用系统默认；再读回
<CLI> platform anchor create --nickname 张老师 --force -o json
<CLI> platform anchor get --anchor-id 9481 -o json

# 指定性别新建主讲
<CLI> platform anchor create --nickname 李老师 --sex W --force -o json

# 连头衔、主讲手机、主讲微信二维码一起新建，再读回核对
<CLI> platform anchor create --nickname 张老师 --sex W --actor 首席讲师 --mobile 13800138000 --wx-qr-code https://liveimages.videocc.net/assets/wimages/pc_images/logo.png --force -o json
<CLI> platform anchor get --anchor-id 9481 -o json

# 主讲形象给两张图，用英文逗号分隔
<CLI> platform anchor create --nickname 李老师 --sex W --profile-photos https://liveimages.videocc.net/assets/wimages/pc_images/logo.png,https://s1.videocc.net/default-img/avatar/teacher.png --force -o json

# 改头衔、主讲手机和主讲微信二维码，再读回核对；没带的选项保持原值
<CLI> platform anchor update --anchor-id 9481 --actor 高级讲师 --mobile 13800138000 --wx-qr-code https://liveimages.videocc.net/assets/wimages/pc_images/logo.png --force -o json
<CLI> platform anchor get --anchor-id 9481 -o json

# 清空头衔
<CLI> platform anchor update --anchor-id 9481 --actor "" --force -o json

# 换企业微信二维码，并把主讲形象换成两张图（替换掉原来的全部）
<CLI> platform anchor update --anchor-id 9481 --wx-work-qr-code https://liveimages.videocc.net/assets/wimages/pc_images/logo.png --profile-photos https://liveimages.videocc.net/assets/wimages/pc_images/logo.png,https://s1.videocc.net/default-img/avatar/teacher.png --force -o json

# 改性别（U 未知、M 男、W 女），再读回核对
<CLI> platform anchor update --anchor-id 9481 --sex U --force -o json
<CLI> platform anchor get --anchor-id 9481 -o json

# 查看主讲详情及已关联频道
<CLI> platform anchor get --anchor-id 9481 -o json
<CLI> platform anchor relation-list --anchor-id 9481 -o json

# 已关联频道按开播时间升序 / 降序（startTime 是毫秒时间戳）
<CLI> platform anchor relation-list --anchor-id 9481 --order-by startTimeAsc -o json
<CLI> platform anchor relation-list --anchor-id 9481 --order-by startTimeDesc -o json

# 为主讲关联频道 / 取消关联频道
<CLI> platform anchor update --anchor-id 9481 --add-channel-ids 8947503 --force -o json
<CLI> platform anchor update --anchor-id 9481 --del-channel-ids 8947503 --force -o json

# 取主讲微信绑定邀请链接并把二维码存成本地 PNG；换绑链接加 --rebind
<CLI> platform anchor wechat-bind-qr-code --anchor-id 9481 --output-file ./anchor-wechat-bind.png -o json
```

---

## API 映射

- [身份认证配置](authentication.md)
- [频道管理](channel-management.md)
- [录制设置](record-settings.md)
