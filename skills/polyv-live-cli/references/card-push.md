# 卡片推送

管理直播间的卡片配置，并在直播中推送或取消推送卡片。频道分享设置（`card-push share`）也在这个命令组下，见下面「分享设置」。

## 当前 npm 命令面

```bash
<CLI> card-push list --channelId <频道ID>
<CLI> card-push create --channelId <频道ID> ...
<CLI> card-push update --channelId <频道ID> --cardPushId <卡片ID> ...
<CLI> card-push push --channelId <频道ID> --cardPushId <卡片ID>
<CLI> card-push cancel --channelId <频道ID> --cardPushId <卡片ID>
<CLI> card-push delete --channelId <频道ID> --cardPushId <卡片ID>
<CLI> card-push share get --channelId <频道ID>
<CLI> card-push share update --channelId <频道ID> --share-btn-enable <Y|N> --title-type <follow|custom> ...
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

后台「新建卡片」的普通卡片只要求卡片标题和跳转外链，其余项不带参数时按后台的默认值建卡：红包样式、不显示倒计时、领取时间为推送后可立即领取、卡片入口开启。二维码卡片（`--cardType qrCode`）没有跳转外链这一栏，要给的是二维码图片或企微渠道活码，见下面「二维码卡片」。

```bash
# 只给标题和链接，其余按后台默认
<CLI> card-push create \
  --channelId <频道ID> \
  --title "限时优惠" \
  --link "https://shop.example.com/promo"

# 二维码卡片，企业微信样式，自定义二维码图片，不带跳转外链
<CLI> card-push create \
  --channelId <频道ID> \
  --cardType qrCode \
  --imageType weixinWork \
  --title "扫码有礼" \
  --qrCodeImage "https://liveimages.videocc.net/uploaded/images/2026/12/xxxx.png"
```

要改哪一项就带哪个参数：

```bash
# 礼盒样式、10 秒倒计时、推送后可立即领取
<CLI> card-push create \
  --channelId <频道ID> \
  --cardType common \
  --imageType giftbox \
  --title "限时优惠" \
  --link "https://shop.example.com/promo" \
  --duration 10 \
  --showCondition PUSH

# 观看 30 秒后领取，20 秒倒计时
<CLI> card-push create \
  --channelId <频道ID> \
  --cardType common \
  --imageType redpack \
  --title "新手红包" \
  --link "https://shop.example.com/redpack" \
  --duration 20 \
  --showCondition WATCH \
  --conditionValue 30 \
  --conditionUnit SECONDS

# 跳转方式用当前页打开（后台默认是新页面打开，不带参数就是它）
<CLI> card-push create \
  --channelId <频道ID> \
  --title "限时优惠" \
  --link "https://shop.example.com/promo" \
  --redirectType current
```

> 后台表单项和参数的对应：
>
> | 后台表单项 | 不带参数时 | 参数 | 取值 |
> | --- | --- | --- | --- |
> | 卡片类型 | 普通卡片 | `--cardType` | `common` 普通卡片、`qrCode` 二维码卡片 |
> | 卡片样式 | 红包 | `--imageType` | `redpack` 红包、`giftbox` 礼盒、`custom` 自定义、`weixinWork` 企业微信 |
> | 卡片标题 | 必填 | `--title` | 最多 16 个字符 |
> | 跳转外链 | 普通卡片必填，二维码卡片没有这一栏 | `--link` | 以 `http://` 或 `https://` 开头 |
> | 扫码类型 | 只在二维码卡片上出现 | `--qrCodeImage`、`--weixinWordQrCodeId` | 自定义二维码给 `--qrCodeImage <图片地址>`；渠道活码给 `--weixinWordQrCodeId <渠道活码ID>` |
> | 跳转方式 | 新页面打开 | `--redirectType` | `iframe` 弹窗打开、`current` 当前页打开、`tab` 新页面打开 |
> | 卡片倒计时 | 不显示倒计时 | `--duration` | `0` 不显示倒计时，`5`、`10`、`20`、`30` 秒 |
> | 领取时间 | 推送后可立即领取 | `--showCondition` | `PUSH` 推送后可立即领取；`WATCH` 观看满 `--conditionValue` `--conditionUnit` 后领取 |
> | 卡片入口 | 开启 | `--enterEnabled` | `Y` 开启、`N` 关闭 |
>
> 必填的只有 `--channelId`、`--title`，普通卡片还要 `--link`。带了 `--imageType`、`--duration`、`--showCondition` 就必须是上表里的取值，否则在发请求前报错退出，退出码 1。
>
> 后台叫「领取时间」的是 `--showCondition`：`card-push list` 读回的 `showCondition`、`conditionValue`、`conditionUnit` 就是这一项，`PUSH` 是推送后可立即领取。
>
> 后台叫「跳转方式」的是 `--redirectType`。三个选项和取值的对应不要按字面猜：**弹窗打开是 `iframe`，当前页打开是 `current`，新页面打开是 `tab`**。`--help` 只写了 `iframe|tab`，`current` 同样可用。不带时按后台默认的 `tab` 建卡；表外的值接口会拒绝（`跳转方式值不正确`，退出码 1）。建完、改完用 `card-push list` 读回 `redirectType` 核对。
>
> 二维码卡片（`--cardType qrCode`）在后台没有跳转外链这一栏，`create` 也不再要求 `--link`。后台的「扫码类型」和参数的对应：
>
> | 后台「扫码类型」 | 参数 | `card-push list` 读回 |
> | --- | --- | --- |
> | 自定义二维码 | `--qrCodeImage <图片地址>` | `qrCodeImage` 是这个地址 |
> | 渠道活码（企业微信） | `--weixinWordQrCodeId <渠道活码ID>` | `weixinWordQrCodeId` 是这个 ID，`weixinwordQrCodeName` 是渠道活码的名称，`qrCodeImage` 是渠道活码的图 |
>
> - 二维码卡片不带 `--link` 时按后台的做法建卡，读回 `hrefType` 是 `multiplatform`，`link` 是空的。带了 `--link` 照旧存上，读回 `hrefType` 是 `common`。
> - `--qrCodeImage` 必须是图片地址，以 `http://`、`https://` 或 `//` 开头；是本地图的路径时在发请求前报错退出，退出码 1。本地图先上传成地址：`<CLI> web image-upload --type commonImage --files <本地图> --force -o json`，返回地址数组，取第一项（后台给卡片图片用的就是 `commonImage` 这个类型，尺寸和限制见 web.md「通用图片上传」；上传的图片是账号级的对象，没有删除命令）。`web image-upload` 可能返回 `//liveimages.videocc.net/...` 这种不带协议的地址，原样可用，补上 `https:` 也行。
> - 后台要求二维码卡片必须有二维码图片或渠道活码（否则提示「保存失败，请上传二维码」）。公开接口不查这一条，CLI 也不拦：两样都不带照样建出卡片，只是读回 `qrCodeImage` 是 `null`。
> - 两样都带时接口不保存 `--qrCodeImage`，二维码图片以渠道活码的为准。
> - `--weixinWordQrCodeId` 的 ID 不存在时，接口报 `Unexpected error: 渠道码不存在`，退出码 1，**但卡片已经建出来了**：读回能看到它带着这个 ID，`weixinwordQrCodeName` 是 `null`。CLI 没有列出渠道活码的命令，ID 从后台「新建卡片 → 扫码类型 → 渠道活码」的下拉里取；建完用 `card-push list` 核对，不要的卡片用 `card-push delete` 删掉。
> - 二维码卡片的卡片样式，后台只给企业微信（`weixinWork`，后台默认）和自定义（`custom`）两种。`custom` 还要卡片入口图和卡片图两张图，接口报 `卡片入口图片不能为空`，`create` 目前没有这两个选项。
> - 读回里的 `hrefType` 是跳转类型：`common` 用 `link` 这一个链接，`multiplatform` 是多平台链接（二维码卡片不带 `--link` 建卡时读到的是它，update 之后读到的是 `common`）。

## 更新卡片

```bash
<CLI> card-push update \
  --channelId <频道ID> \
  --cardPushId 123 \
  --title "更新后的标题" \
  --duration 20

# 换一张自定义二维码图片
<CLI> card-push update \
  --channelId <频道ID> \
  --cardPushId 123 \
  --cardType qrCode \
  --qrCodeImage "https://liveimages.videocc.net/uploaded/images/2026/12/yyyy.png"
```

> 只带要改的项，没带的保持原值。有两处是接口自己的行为，不是没生效：不带 `--cardType` 时卡片类型被改回普通卡片（`common`）；每次 update 之后读回的 `hrefType` 都是 `common`。**改二维码卡片的任何一项都带上 `--cardType qrCode`**，不然改个标题它就成了普通卡片。
>
> 改跳转方式带 `--redirectType <iframe|current|tab>`，取值对照见上面「创建卡片」里的「跳转方式」。卡片标题不能清空，后台同样要求必须有标题（提示「请输入卡片标题」）：`--title ""` 或 `--title=` 会在发请求前报错退出，退出码 1，报 `Error: title cannot be empty; leave --title out to keep the current title (卡片标题不能为空，不改标题时不要带 --title)`，卡片不变。不改标题就不要带 `--title`。改完用 `card-push list` 读回核对，没有读单张卡片的命令。
>
> 改二维码图片带 `--qrCodeImage <图片地址>`，改用渠道活码带 `--weixinWordQrCodeId <渠道活码ID>`（后台「扫码类型」的对照见上面「二维码卡片」）：
>
> - 带了 `--qrCodeImage`，就按后台选「自定义二维码」的做法把卡片上原来的渠道活码一并清掉，不然读回的还是渠道活码的图。要保留渠道活码就不要带 `--qrCodeImage`。
> - `--qrCodeImage ""`、空的 `--weixinWordQrCodeId`、不是图片地址的 `--qrCodeImage`，都在发请求前报错退出，退出码 1，卡片不变。不改二维码图片就不要带 `--qrCodeImage`。
> - `--weixinWordQrCodeId` 的 ID 不存在时，接口报 `Unexpected error: 渠道码不存在`，退出码 1，**但这次修改已经写进去了**（读回能看到卡片带着这个 ID）。改完用 `card-push list` 核对。
> - 卡片 ID 不存在时接口报 `Unexpected error: 数据不存在`，退出码 1。

## 推送、取消、删除

```bash
<CLI> card-push push --channelId <频道ID> --cardPushId 123
<CLI> card-push cancel --channelId <频道ID> --cardPushId 123
<CLI> card-push delete --channelId <频道ID> --cardPushId 123
```

> 后台的「保存并推送」是两步：`create` 建出的卡片是未推送状态，要再 `push` 一次才是推送中。
>
> ```bash
> <CLI> card-push create --channelId <频道ID> --title "限时优惠" --link "https://shop.example.com/promo" -o json
> <CLI> card-push push --channelId <频道ID> --cardPushId <上一步返回的 id> -o json
> <CLI> card-push list --channelId <频道ID> -o json
> ```
>
> 用 `card-push list` 读回 `pushStatus` 核对：`N` 未推送，`Y` 推送中，`L` 上次推送。设了倒计时的卡片会在倒计时结束后自己离开推送中，时刻不固定，所以判断「是不是推送中」要看紧跟在 `push` 之后的那次读回。

## 分享设置

```bash
# 读频道的分享设置
<CLI> card-push share get --channelId <频道ID> -o json

# 设置微信分享图标；--share-btn-enable 和 --title-type 是必填的，带上频道当前的值
<CLI> card-push share update \
  --channelId <频道ID> \
  --share-btn-enable Y \
  --title-type follow \
  --weixin-share-cover-img "https://liveimages.videocc.net/uploaded/images/2026/03/xxxx.jpeg" \
  --force

# 清空微信分享图标
<CLI> card-push share update \
  --channelId <频道ID> \
  --share-btn-enable Y \
  --title-type follow \
  --weixin-share-cover-img "" \
  --force
```

> `card-push share get` 读回接口的全部字段。`weixinShareCoverImg` 是微信分享图标的地址，没设置时是 `null` 或空字符串。
>
> `--weixin-share-cover-img` 有三种用法：不带这个选项，图标保持原值；给一个地址，就存上；给空字符串 `""`，就清空，读回是空字符串，观看页回退用直播间图标。不带协议的地址（`//liveimages.videocc.net/...`）原样保存。改完用 `card-push share get` 读回核对。
>
> 地址最长 256 个字符，超出时在发请求前报错退出，退出码 1。只支持保利威图片域名（`videocc.net`、`polyv.net`、`polyv.cn`），其它域名接口报 `Unexpected error: 图片地址不正确`，退出码 1，图标不变。本地图要先上传：按接口文档是上传频道所有装修图片素材接口（`type` 传 `coverImage`），CLI 里是 `web image-upload --type coverImage`，上传后的图片是账号级的对象，没有删除命令（见 web.md「通用图片上传」）。
>
> `--share-btn-enable` 和 `--title-type` 每次都要带，发出去的就是新的值，所以只改图标时先 `card-push share get` 读出当前的值再带上。`--title-type custom` 要同时给 `--weixin-share-title` 和 `--weixin-share-desc`，缺哪个接口就报哪个不能为空（`分享标题不能为空`、`分享简介不能为空`），退出码 1。

## 常用参数

| 参数 | 说明 |
| --- | --- |
| `--channelId` | 频道 ID |
| `--page` | `card-push list` 的页码，从 1 开始 |
| `--pageSize` | `card-push list` 的每页条数，1–1000，别名 `--page-size`，默认 10 |
| `--cardPushId` | 卡片推送 ID，更新、推送、取消、删除时使用 |
| `--cardType` | 卡片类型，`common` 普通卡片 或 `qrCode` 二维码卡片，`create` 不带时为 `common`；`update` 不带时接口把卡片类型改回 `common`，改二维码卡片时要带上 |
| `--imageType` | 卡片样式，`giftbox` 礼盒、`redpack` 红包、`custom` 自定义、`weixinWork` 企业微信；`create` 不带时为后台默认的 `redpack` |
| `--title` | 卡片标题，最多 16 个字符，不能为空；`create` 必填 |
| `--link` | 点击跳转链接，以 `http://` 或 `https://` 开头；`create` 普通卡片必填，二维码卡片（`--cardType qrCode`）没有这一栏，不带时读回 `hrefType` 是 `multiplatform` |
| `--qrCodeImage` | 二维码卡片的二维码图片地址（后台「扫码类型」选自定义二维码），以 `http://`、`https://` 或 `//` 开头；本地图先用 `web image-upload` 上传。`update` 带了它会清掉卡片上的渠道活码 |
| `--weixinWordQrCodeId` | 二维码卡片的企微渠道活码 ID（后台「扫码类型」选渠道活码）；带了它接口不保存 `--qrCodeImage`，ID 不存在时报 `渠道码不存在`，但卡片已经建出或改过 |
| `--duration` | 卡片倒计时，`0` 不显示倒计时，`5`、`10`、`20`、`30` 秒；`create` 不带时为后台默认的 `0` |
| `--durationPosition` | `bottom` 或 `top` |
| `--showCondition` | 领取时间，`PUSH` 推送后可立即领取，`WATCH` 观看满 `--conditionValue` `--conditionUnit` 后领取；`create` 不带时为后台默认的 `PUSH` |
| `--conditionValue` | `WATCH` 时的观看时长 |
| `--conditionUnit` | `SECONDS` 秒 或 `MINUTES` 分钟，`--showCondition WATCH` 时必带 |
| `--countdownMsg` | 倒计时文案，最多 8 个字符 |
| `--enterEnabled` | 卡片入口，`Y` 开启、`N` 关闭；`create` 不带时为后台默认的 `Y` |
| `--linkEnabled` | `Y` 或 `N` |
| `--redirectType` | 跳转方式：`iframe` 弹窗打开、`current` 当前页打开、`tab` 新页面打开；`create` 不带时为后台默认的 `tab` |
| `--share-btn-enable` | `card-push share update` 必填，分享按钮 `Y` 显示、`N` 隐藏 |
| `--title-type` | `card-push share update` 必填，`follow` 跟随频道、`custom` 自定义；`custom` 要同时给 `--weixin-share-title` 和 `--weixin-share-desc` |
| `--weixin-share-cover-img` | `card-push share update` 的微信分享图标地址，最长 256 个字符，只支持保利威图片域名；不带保持原值，`""` 清空 |

## 使用注意

- `push` 会影响观众端展示，执行前确认频道 ID 和卡片 ID。
- `delete` 为删除配置操作，执行前建议先 `list` 核对。
- 写脚本时使用 `-o json`，避免依赖表格列宽。
