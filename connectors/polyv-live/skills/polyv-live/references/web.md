# 观看页配置

命令族：`web`

用途：观看页基础信息、菜单、分享、通用设置、观看页鉴权、观看页打赏，以及账号级通用图片资源上传。

执行前必须先运行：

```bash
<CLI> web --help
```

help 描述：Manage watch page configuration

## 直接子命令

- `web auth`: Watch condition and authorization APIs
- `web donate`: Watch page donate APIs。调用旧版 v3 接口，对应旧版后台的红包打赏和道具打赏。新版后台「打赏」页的打赏设置用 `donate config get` 读、`donate config update` 写：`web donate good-update` 写的礼物新版后台的「打赏」页不显示；`web donate cash-update` 必须带 `-c`（不带时改的是账号级的全局打赏设置）。见下面「观看页打赏」和 donate.md
- `web image-upload`: Upload common image assets
- `web info`: Watch page basic info
- `web menu`: Watch page menu APIs
- `web setting`: Watch page common settings
- `web share`: Watch page share APIs

## 通用图片上传

`web image-upload` 对应 `/live/v3/common/upload-image`，用于上传频道图标、直播封面、播放器 logo、管理员/助教头像、授权二维码、暖场图、广告图、打赏图标、邀请卡、菜单图片、AI 抠像背景图、卡片推送的二维码图片等通用图片资源。旧入口 `web setting image-upload` 仅作为兼容别名保留，新任务优先使用 `web image-upload`。

```bash
<CLI> web image-upload --type logoImage --files /path/to/logo.png --force -o json
```

`--type` 按用途选，只有下表的取值，写别的会在发请求前报错（`type must be one of: ...`，退出码 1）：

| `--type` | 用途 | 建议尺寸与限制 |
|---|---|---|
| `coverImage` | 频道图标（直播间图标） | 140×140，jpg / jpeg / png，不超过 2M |
| `splashImage` | 直播封面（直播引导图） | 750×1334，jpg / jpeg / png，不超过 2M |
| `logoImage` | 播放器 logo | 不大于 140×50，jpg / jpeg / png，不超过 2M |
| `adminAvatar` | 聊天室管理员头像 | 140×140，不超过 2M |
| `assistantAvatar` | 助教头像 | 140×140，不超过 2M |
| `authCodeImage` | 授权观看二维码图片 | 不超过 200K |
| `warmImage` | 暖场图片 | 1280×720，jpg / jpeg / png / gif，不超过 2M |
| `adImage` | 广告栏图片 | 750×120，png / jpg 等，不超过 2M |
| `startAdImage` | 片头广告图片 | 1280×720，不超过 4M |
| `stopAdImage` | 暂停广告图片 | 1280×720，不超过 4M |
| `goodImage` | 打赏图标 | 180×180，不超过 300K |
| `invitationImage` | 邀请卡图片 | 750×1334，jpg / jpeg / png，不超过 4M |
| `menuImage` | 频道菜单图片 | 不超过 2M |
| `cameraImage` | AI 抠像背景图（开播端功能配置里的「设置AI抠像背景图」） | 1280×720，png / jpg，不超过 2M |
| `commonImage` | 后台的通用图片：卡片推送的二维码图片（以及卡片入口图、卡片图、意见反馈图片、席位头像、分享图片等） | 二维码图片建议 400×400，不超过 1M；卡片入口图 300×300，不超过 2M；卡片图 376×512，不超过 10M |

> 前 13 行的取值和限制来自公开接口文档。`cameraImage` 公开接口文档没有列，取自后台「角色权限 → 功能配置」上传 AI 抠像背景图时用的类型和限制。上传后把返回的图片地址写进 `channel role config-update` 的 `aiVirtualBgUrl`，恢复默认图的做法见 channel-management.md「角色权限-功能配置」。
>
> `commonImage` 同样不在公开接口文档里，取自后台上传卡片推送的二维码图片时用的类型和限制。二维码卡片要用的本地图先用它上传，再把返回的地址写进 `card-push create|update` 的 `--qrCodeImage`，见 card-push.md「二维码卡片」：

```bash
<CLI> web image-upload --type commonImage --files /path/to/qr.png --force -o json
```

- `-o json` 返回图片地址数组，`--files` 里有几个文件就有几项，单图取第一项。地址可能是 `//liveimages.videocc.net/...` 这种协议相对地址，补上 `https:` 再用。
- `--files` 逗号分隔，一次最多 6 个文件。
- 上传后的图片是账号级的对象，没有删除命令：只在确实要换图时上传，不要拿上传来试探取值或做演练。

## 观看页打赏（`web donate`，旧版接口）

`web donate` 的三条命令调用旧版 v3 接口，对应旧版后台的「红包打赏」和「道具打赏」。新版后台「打赏」页的设置是另一份存储，用 `donate config get` 读、`donate config update` 写（见 donate.md）。

| 命令 | 接口 | 现在怎么用 |
|---|---|---|
| `web donate get` | `GET /live/v3/channel/donate/get` | 读旧版的打赏设置。读到的现金礼物以新版存储为先：频道在新版存储里有现金礼物时读到的是它们，没有时才是旧版存储（`web donate good-update` 写的）里的礼物。判断礼物有没有写进去不要用它，读 `donate config get` |
| `web donate good-update` | `POST /live/v3/channel/donate/update-good` | 写旧版道具打赏的礼物。**它写的礼物新版后台的「打赏」页不显示，`donate config get` 也读不到**，给新版后台添加礼物不要用它，见下 |
| `web donate cash-update` | `POST /live/v3/channel/donate/update-cash` | 改频道的六个红包金额、最低打赏金额和旧版的现金打赏开关。**必须带 `-c`**：不带频道号时改的是账号级的全局打赏设置，见 donate.md「红包打赏设置」 |

### web donate cash-update

```bash
<CLI> web donate cash-update -c <频道ID> --cashes <六个金额，逗号分隔> --cash-min <最低打赏金额> [--enabled <Y|N>] [--force] [-o json]
```

- `-c, --channel-id <id>` - 频道号，必须带：不带时改的是账号级的全局打赏设置。
- `--cashes <values>` - 六个红包金额，正好六个，逗号分隔。
- `--cash-min <amount>` - 最低打赏金额。
- `--enabled <Y|N>` - 这个频道旧版的现金打赏开关，不传时接口按开启写入；它不是新版后台「打赏」页的「现金打赏」开关。
- 写完用 `donate config get -c <频道ID>` 读回 `cashDonate.cashs`、`cashDonate.cashMin`。
- npm 上发布的 polyv-live-cli 1.10.0 及更早的版本里，这条命令带频道号改的也是账号级的全局打赏设置。没修的版本里 `-c` 的说明写的是「at present the command writes the account-level global settings ...」，那时不要执行它；分辨办法见 donate.md「红包打赏设置」。

### web donate good-update

```bash
<CLI> web donate good-update -c <频道ID> --goods '<JSON 数组>' [--enabled <Y|N>] [--force] [-o json]
```

**Required Options:**

- `-c, --channel-id <id>` - 频道号，必须带：不带时改的是账号级的全局打赏设置
- `--goods <json>` - 礼物数组，JSON，1 到 9 个对象。每个对象的四个字段都是必填：

| 字段 | 取值 |
|---|---|
| `goodName` | 礼物名称，最多 5 个字 |
| `goodImg` | 礼物图片地址，最多 120 个字符。本地图先用 `web image-upload --type goodImage` 上传，只用上传返回的地址（原因见下面最后两条） |
| `goodPrice` | 价格，单位元 |
| `goodEnabled` | 这个礼物启用还是停用：`Y` 或 `N` |

**Optional Options:**

- `--enabled <Y|N>` - 旧版道具打赏的总开关，不带时接口默认开启
- `-f, --force` - Skip confirmation prompt
- `-o, --output <format>` - Output format: `table` (default) or `json`

**Example:**

```bash
<CLI> web donate good-update -c "<频道ID>" --goods '[{"goodName":"鲜花","goodImg":"https://.../flower.png","goodPrice":1.99,"goodEnabled":"Y"}]' --enabled Y --force -o json
```

**这条命令只写旧版存储。** 它返回成功（`-o json` 打印 `{"success": true, "result": true}`，表格输出是 `Success | Yes`、`Result | Yes` 两行），`web donate get` 也能读到刚写的礼物，但新版后台「打赏」页的礼物打赏设置和 `donate config get` 读的是新建频道时存的另一份配置，看不到这条命令写的礼物：返回成功、旧版读回也对，到后台页面上看才发现没加上。实测在新版后台新建的频道上，添加、改名、改价都是这样。

- **给后台「打赏」页添加礼物、改名、改价、换图、启用或停用**：用 `donate config update --gifts`（现金礼物）、`--point-gifts`（积分礼物），写法和步骤见 donate.md「礼物明细的写法」。
- `--goods` 的字段名是 `goodName`、`goodImg`、`goodPrice`、`goodEnabled`，和新版接口的 `name`、`img`、`price`、`enabled` 不同；写成新版的名字会被当成缺 `goodName`。四个字段缺一个、名称超过 5 个字、图片地址超过 120 个字符时，SDK 在发请求前拦下，退出码 1，一次只报第一个问题：`Unexpected error: goodName is required and must be max 5 characters`、`Unexpected error: goodImg is required and must be max 120 characters`、`Unexpected error: goodPrice is required`、`Unexpected error: goodEnabled is required and must be Y or N`。
- 数量：不是 1 到 10 个时 SDK 在发请求前报 `Unexpected error: goods must contain 1-10 items`；给满 10 个时 SDK 放行，接口报 `Unexpected error: goods over limit`（退出码 1，什么都没写入），所以一次最多 9 个。
- 其它在发请求前拦下的：值不是 JSON 数组（`Unexpected error: value must be a JSON array`）、`--enabled` 不是 `Y`/`N`（`Unexpected error: value must be Y or N`）、非交互环境没带 `--force`（`Unexpected error: Interactive confirmation not available in non-TTY environment. Use --force flag (or the global --yes) to bypass confirmation.`）。频道不存在时报 `Unexpected error: illegal channel id: <频道号>`（退出码 1）。
- 已经上传好的图片地址（`web image-upload` 返回的）原样保存。
- **图片地址给的是系统默认礼物图（如 `//s1.videocc.net/default-img/donate/rocket.png`）时，接口会把它复制一份到账号的上传空间**，读回的是复制后的地址（`//liveimages.videocc.net/uploaded/images/...`）。复制出来的图片是账号级的对象，没有删除命令，所以这条命令只用已经上传好的图片地址。

### web donate get

```bash
<CLI> web donate get [-c <频道ID>] [-o json]
```

- `-c, --channel-id <id>` - 频道号；不带时读账号级的全局打赏设置（只读）
- `-o, --output <format>` - Output format: `table` (default) or `json`

`-o json` 的字段：`globalSettingEnabled`、`donateCashEnabled`、`donateGoodEnabled`（旧版道具打赏的开关）、`donateTips`、`cashMin`、`cashes`（六个红包金额）、`goods`（礼物数组，字段见上表，另有值为 `null` 的 `dynamicImg`、`dynamicFile`、`imgType`）、`donatePointEnabled`、`pointUnit`。

## 使用规则

- 需要输出给用户或后续处理时，优先加 `-o json` 或 `--output json`，但必须以 help 是否支持为准。
- 写入、删除、推送、启停、导入、批量处理类子命令必须先确认；命令支持 `--force` 时，只有用户明确授权才使用。
- 参数名、短参数和必填项必须从最深层 `--help` 获取，不要从本文件猜测。
