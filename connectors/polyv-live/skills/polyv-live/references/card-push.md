# 卡片推送

管理直播间的卡片配置，并在直播中推送或取消推送卡片。

## 当前 npm 命令面

```bash
<CLI> card-push list --channelId <频道ID>
<CLI> card-push create --channelId <频道ID> ...
<CLI> card-push update --channelId <频道ID> --cardPushId <卡片ID> ...
<CLI> card-push push --channelId <频道ID> --cardPushId <卡片ID>
<CLI> card-push cancel --channelId <频道ID> --cardPushId <卡片ID>
<CLI> card-push delete --channelId <频道ID> --cardPushId <卡片ID>
```

`card-push` 使用 camelCase 参数，例如 `--channelId`、`--cardPushId`、`--imageType`、`--showCondition`。

## 列出卡片

```bash
# 全部卡片，最新的在前
<CLI> card-push list --channelId <频道ID>
<CLI> card-push list --channelId <频道ID> -o json

# 像后台那样分页读：第 2 页，每页 10 条
<CLI> card-push list --channelId <频道ID> --page 2 --pageSize 10 -o json
```

> 顺序和后台列表一致：创建时间新的在前；同一秒创建的卡片，卡片 ID 小的在前。
>
> 不带 `--page`、`--pageSize` 时一次返回频道的全部卡片，`-o json` 是数组。接口本身不分页，分页和排序由 CLI 完成。要分页读就加 `--page <页码>`（从 1 开始）和 `--pageSize <每页条数>`（1–1000，别名 `--page-size`）：只给 `--pageSize` 时读第 1 页，只给 `--page` 时每页 10 条（和后台的默认条数一样）。这时 `-o json` 返回的是一页，不再是数组：`{ "pageNumber": 页码, "pageSize": 每页条数, "totalPages": 总页数, "totalItems": 频道的卡片总数, "contents": [这一页的卡片] }`。页码超过最后一页时 `contents` 是空数组，`totalItems` 和 `totalPages` 照常给出。页码小于 1、每页条数不在 1–1000、或者不是整数，都在发请求前报错退出，退出码 1。

## 创建卡片

手动推送卡片：

```bash
<CLI> card-push create \
  --channelId <频道ID> \
  --cardType common \
  --imageType giftbox \
  --title "限时优惠" \
  --link "https://shop.example.com/promo" \
  --duration 10 \
  --showCondition PUSH
```

观看时长触发卡片：

```bash
<CLI> card-push create \
  --channelId <频道ID> \
  --cardType common \
  --imageType redpack \
  --title "新手红包" \
  --link "https://shop.example.com/redpack" \
  --duration 15 \
  --showCondition WATCH \
  --conditionValue 30 \
  --conditionUnit SECONDS
```

## 更新卡片

```bash
<CLI> card-push update \
  --channelId <频道ID> \
  --cardPushId 123 \
  --title "更新后的标题" \
  --duration 20
```

> 只带要改的项，没带的保持原值。卡片标题不能清空，后台同样要求必须有标题（提示「请输入卡片标题」）：`--title ""` 或 `--title=` 会在发请求前报错退出，退出码 1，报 `Error: title cannot be empty; leave --title out to keep the current title (卡片标题不能为空，不改标题时不要带 --title)`，卡片不变。不改标题就不要带 `--title`。改完用 `card-push list` 读回核对，没有读单张卡片的命令。

## 推送、取消、删除

```bash
<CLI> card-push push --channelId <频道ID> --cardPushId 123
<CLI> card-push cancel --channelId <频道ID> --cardPushId 123
<CLI> card-push delete --channelId <频道ID> --cardPushId 123
```

## 常用参数

| 参数 | 说明 |
| --- | --- |
| `--channelId` | 频道 ID |
| `--page` | `card-push list` 的页码，从 1 开始 |
| `--pageSize` | `card-push list` 的每页条数，1–1000，别名 `--page-size`，默认 10 |
| `--cardPushId` | 卡片推送 ID，更新、推送、取消、删除时使用 |
| `--cardType` | `common` 或 `qrCode` |
| `--imageType` | `giftbox`、`redpack`、`custom`、`weixinWork` |
| `--title` | 卡片标题，最多 16 个字符，不能为空 |
| `--link` | 点击跳转链接 |
| `--duration` | 倒计时秒数，支持 `0`、`5`、`10`、`20`、`30` |
| `--durationPosition` | `bottom` 或 `top` |
| `--showCondition` | `PUSH` 手动推送，`WATCH` 观看时长触发 |
| `--conditionValue` | 观看时长触发值 |
| `--conditionUnit` | `SECONDS` 或 `MINUTES` |
| `--countdownMsg` | 倒计时文案，最多 8 个字符 |
| `--enterEnabled` | `Y` 或 `N` |
| `--linkEnabled` | `Y` 或 `N` |
| `--redirectType` | `iframe` 或 `tab` |

## 使用注意

- `push` 会影响观众端展示，执行前确认频道 ID 和卡片 ID。
- `delete` 为删除配置操作，执行前建议先 `list` 核对。
- 写脚本时使用 `-o json`，避免依赖表格列宽。
