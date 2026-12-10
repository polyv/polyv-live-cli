# Donate Management Commands

Manage live streaming donation (打赏) interactions through the PolyV CLI.

## Overview

The donate commands allow you to:

- 读频道的打赏设置：现金打赏开关、红包金额、礼物打赏开关、支付方式、礼物单位、现金礼物和积分礼物（`donate config get`）
- 改礼物打赏设置：开关、支付方式、礼物单位、两个礼物列表（`donate config update`；礼物可以按金额生成，也可以用 `--gifts`、`--point-gifts` 逐个给出名称、图片、价格和启用状态）
- List donation records with time range filtering（`donate list`）

打赏设置分两份，由不同的接口写：

| 后台「打赏」页 | 字段 | 写它的命令 |
|---|---|---|
| 现金打赏开关 | `donateCashEnabled` | 没有命令（公开接口里没有按频道改它的接口），见「现金打赏开关」 |
| 六个红包金额、最低打赏金额 | `cashDonate.cashs`、`cashDonate.cashMin` | `web donate cash-update -c <频道ID> --cashes <六个金额> --cash-min <最低金额>`，必须带频道号，见「红包打赏设置」 |
| 礼物打赏开关、支付方式、礼物单位、现金礼物、积分礼物 | `donateGiftEnabled`、`giftDonate.*` | `donate config update` |

## Commands

### donate config get

读取频道的打赏设置。

本命令调用新版接口 `/live/v4/channel/donate/get`（新版后台的「打赏」页读的就是这份）。`web donate get` 调用旧版接口 `/live/v3/channel/donate/get`，两者的响应字段不同，它读到的道具打赏是旧版的另一份存储，不是这一页的礼物设置：`web donate good-update` 写进去的礼物这里读不到，后台页面也不显示；`donate config update` 写入的现金礼物 `web donate get` 能读到（积分礼物读不到）。判断礼物有没有写进去，以这里的读回为准。见 web.md「观看页打赏」。

```bash
<CLI> donate config get -c <channelId> [options]
```

**Required Options:**

- `-c, --channel-id <id>` - Channel ID

**Optional Options:**

- `-o, --output <format>` - Output format: `table` (default) or `json`

**Examples:**

```bash
# Get donate configuration
<CLI> donate config get -c "<频道ID>"

# Get configuration in JSON format
<CLI> donate config get -c "<频道ID>" -o json
```

**读回的字段（`-o json`，接口原样返回）:**

```json
{
  "channelId": "3151318",
  "donateCashEnabled": "Y",
  "donateGiftEnabled": "N",
  "cashDonate": { "cashs": [0.88, 6.66, 8.88, 18.88, 66.6, 88.8], "cashMin": 0.01 },
  "giftDonate": {
    "payWay": null,
    "cashUnit": "元",
    "pointUnit": "积分",
    "cashPays": [],
    "pointPays": [
      {
        "name": "积分礼物测试1",
        "img": "//s1.videocc.net/default-img/donate/666.png",
        "dynamicImg": null,
        "dynamicFile": null,
        "price": 888,
        "sequence": 0,
        "enabled": "Y",
        "unit": "积分",
        "imgType": null
      }
    ]
  }
}
```

上面是测试账号上新建频道的读回，别的账号以实际读回为准。

| 后台「打赏」页 | 字段 | 取值 |
|---|---|---|
| 现金打赏开关 | `donateCashEnabled` | `Y` 开启、`N` 关闭 |
| 六个红包金额、自定义打赏的最低金额 | `cashDonate.cashs`、`cashDonate.cashMin` | 金额数组、一个金额 |
| 礼物打赏开关 | `donateGiftEnabled` | `Y` 开启、`N` 关闭 |
| 支付方式 | `giftDonate.payWay` | `CASH` 现金支付、`POINT` 积分支付；礼物打赏关着时读到的是 `null` |
| 礼物单位 | `giftDonate.pointUnit` | 积分礼物的单位名，如「积分」；没有设置时是 `null` |
| 现金礼物 | `giftDonate.cashPays[]` | 每个礼物有 `name`、`img`、`price`、`enabled`（`Y` 启用） |
| 积分礼物 | `giftDonate.pointPays[]` | 同上 |

表格输出里支付方式是 `Pay Way:`、礼物单位是 `Point Unit:`，两个列表是 `Cash Pay Gifts:` 和 `Point Pay Gifts:`。`Point Donate Enabled` 这一行接口不返回，一直是 `N`，不代表积分支付的状态。

> **读回可能拿到旧版本。** 实测同一个频道在两分钟内写过几次之后，读回会在几个旧版本之间来回变（这中间没有任何写入），连续几次读回结果不一样，两分钟左右之后恢复一致；只写过一次的频道没有见到这种现象。原因没有查清，像是服务端的读有缓存。所以：
> - 写入之后读回还是旧值时，隔几秒再读，以看到刚写入的值的那一次为准。不要凭写入后马上的一次读回就判断写入没生效。
> - 写入后的读回和预期不一致时，先看那条写入命令的退出码和报错：退出码 0 说明接口已经收下。
> - 读到两个不同的版本时，不要拿其中任何一个当「现有设置」去拼下一条写入命令（`donate config update` 是整份替换，见下），等读回稳定了再改。

---

### donate config update

改频道的礼物打赏设置：礼物打赏开关、支付方式、礼物单位、现金礼物和积分礼物。调用新版接口 `/live/v4/channel/donate/gift/update`，对应后台「打赏」页的礼物打赏部分。红包打赏的六个金额和最低金额、现金打赏开关不在这条命令里，见下面「红包打赏设置」和「现金打赏开关」两节。

```bash
<CLI> donate config update -c <channelId> [options]
```

**Required Options:**

- `-c, --channel-id <id>` - Channel ID

**Optional Options:**

- `--gift-enabled <Y|N>` - 礼物打赏开关，每次调用都要带：`Y` 打开，`N` 关闭（本来就关着就保持关闭）。`N` 只能单独用，不能和礼物选项一起带（接口写入礼物时会把礼物打赏打开，CLI 在发请求前拦下，见下面「写入规则」）
- `--pay-way <CASH|POINT>` - 支付方式：`CASH` 现金支付、`POINT` 积分支付（不分大小写）
- `--point-unit <name>` - 礼物单位，积分礼物后面的单位名，如 `"积分"`。积分礼物列表为空时接口不保存它，读回是 `null`
- `--amounts <values>` - 现金礼物的金额列表，逗号分隔（如 `"0.88,6.66,8.88"`）：每个金额生成一个现金礼物，名称等于金额，图片是系统默认图，价格等于金额
- `--cash-enabled <Y|N>` - 按金额生成的现金礼物是否启用，要和 `--amounts` 一起给。它不是现金打赏开关
- `--point-amounts <values>` - 积分礼物的金额列表，逗号分隔（如 `"100,500"`）：每个金额生成一个启用的积分礼物，名称等于金额，图片是系统默认图。要指定名称和图片（包括原样保留「积分礼物测试1」这类按名称建的礼物），用 `--point-gifts`：带 `--point-amounts` 之后存下的是这些新生成的礼物，原来按别的名称建的礼物不会保留，按原价再带一次也只是生成一个同价、名称等于金额的新礼物
- `--gifts <json>` - 现金礼物明细，JSON 数组，每个礼物写 `name`、`price`、`img`、`enabled`（写法见下面「礼物明细的写法」）：整份替换存着的现金礼物，名称、图片、价格、启用状态都按给出的存。不能和 `--amounts` 一起带
- `--point-gifts <json>` - 积分礼物明细，写法同 `--gifts`：整份替换存着的积分礼物。不能和 `--point-amounts` 一起带
- `-f, --force` - Skip confirmation prompt
- `-o, --output <format>` - Output format: `table` (default) or `json`

**Examples:**

```bash
# 打开礼物打赏
<CLI> donate config update -c "<频道ID>" --gift-enabled Y --force

# 切到积分支付：同时给出积分礼物和礼物单位
<CLI> donate config update -c "<频道ID>" --gift-enabled Y --pay-way POINT --point-unit "积分" --point-amounts "100,500,1000" --force

# 切回现金支付：现金礼物和要保留的积分礼物、礼物单位一起带上
<CLI> donate config update -c "<频道ID>" --gift-enabled Y --pay-way CASH --amounts "1.66,8.88,88.8" --point-unit "积分" --point-amounts "100,500,1000" --force

# 换一组现金礼物。这条没带积分礼物和礼物单位，它们会被清空
<CLI> donate config update -c "<频道ID>" --gift-enabled Y --amounts "0.88,6.66,8.88,18.88" --force

# 生成停用的现金礼物
<CLI> donate config update -c "<频道ID>" --gift-enabled Y --amounts "1,5,10" --cash-enabled N --force

# 换一组礼物，礼物打赏保持关闭：分两次调用（写入礼物会把礼物打赏打开）
<CLI> donate config update -c "<频道ID>" --gift-enabled Y --amounts "1,5,10" --force
<CLI> donate config update -c "<频道ID>" --gift-enabled N --force

# 添加一个现金礼物「鲜花」1.99 元、启用，图片是上传好的地址；要保留的积分礼物和礼物单位在同一条命令里带上
<CLI> donate config update -c "<频道ID>" --gift-enabled Y --gifts '[{"name":"鲜花","price":1.99,"img":"https://.../flower.png"}]' --point-unit "积分" --point-gifts '[{"name":"积分礼物测试1","price":888,"img":"//s1.videocc.net/default-img/donate/666.png","enabled":"Y"}]' --force

# 按名称、图片、价格给出积分礼物
<CLI> donate config update -c "<频道ID>" --gift-enabled Y --pay-way POINT --point-unit "豆" --point-gifts '[{"name":"咖啡","price":5,"img":"https://.../coffee.png"},{"name":"点赞","price":10,"img":"https://.../like.png","enabled":"N"}]' --force
```

**写入规则：**

- **只带 `--gift-enabled`：只改开关**，支付方式、礼物单位、两个礼物列表保持原值。`N` 只能这样用。
- **带了任何一个礼物选项（`--amounts`、`--cash-enabled`、`--pay-way`、`--point-unit`、`--point-amounts`、`--gifts`、`--point-gifts`）：整份替换礼物设置。** 接口收到的 `giftDonate` 是什么就存什么：这次给了的列表存进去，没给的那一侧礼物列表被清空；没给 `--point-unit` 时礼物单位变成 `null`；没给 `--pay-way` 时支付方式是现金支付。所以**要保留的列表和礼物单位，请在同一条命令里一起带上**。CLI 不会替你把现有设置带上：写入前读到的可能是旧版本（见 `donate config get` 一节），照它拼会把旧数据写回去。
- **写入礼物会把礼物打赏打开。** 接口收到礼物设置时不保留开关的 `N`，存下来是 `Y`，实测现金礼物、积分礼物、停用的礼物都一样。所以 `--gift-enabled N` 不能和礼物选项一起带：CLI 在发请求前拦下，退出码 1，报 `Error: Donate config update options validation failed: --gift-enabled N cannot be combined with a gift option: the API turns gift donate on whenever gifts are written. Change the gifts with --gift-enabled Y, then turn gift donate off with a second call that gives --gift-enabled N alone (--gift-enabled N 不能和礼物选项一起用：接口写入礼物时会把礼物打赏打开。要换礼物又保持关闭，先用 --gift-enabled Y 写入礼物，再单独执行一次只带 --gift-enabled N 的调用)`。要换礼物又保持关闭，照报错说的分两次：先带 `--gift-enabled Y` 和礼物选项写入，再单独执行一次只带 `--gift-enabled N` 的调用（它不改礼物设置）。正在直播的频道在这两次调用之间礼物打赏是开着的，先把两次命令准备好再执行。
- **正在使用的支付方式那一侧至少要有 1 个礼物**，这是接口的规则（报 `积分支付礼物数量应在1~20之间`、`现金支付礼物数量应在1~20之间`）。所以 `--pay-way POINT` 而这次没给 `--point-amounts`、`--point-gifts` 时，CLI 在发请求前就拦下，退出码 1，报 `Error: --pay-way POINT needs at least one point gift: a call that gives a gift option replaces the whole gift settings, so pass --point-amounts or --point-gifts with the point gifts to keep (--pay-way POINT 时积分礼物至少 1 个：带礼物选项的调用会整份替换礼物设置，要保留的积分礼物用 --point-amounts or --point-gifts 一起带上)`；现金那一侧同理（`--pay-way CASH needs at least one cash gift`，要带 `--amounts` 或 `--gifts`）。新频道默认没有现金礼物，所以只带 `--point-amounts`、`--point-gifts` 而不带 `--pay-way POINT` 也会被这样拦下。新频道是「现金支付、没有现金礼物」，带礼物选项的调用回不到这种状态：支付方式是现金支付时必须带 `--amounts` 或 `--gifts`，频道上至少会多一个现金礼物。
- **`--gift-enabled` 每次调用都要带**：`Y` 打开礼物打赏，`N` 关闭（本来就关着就保持关闭；只换礼物时按上一条分两次）。不带时 CLI 在发请求前拦下，退出码 1，报 `Error: Donate config update options validation failed: --gift-enabled is required on every call: Y turns gift donate on, N keeps it off`。CLI 不替你读当前的开关：写入后一两分钟内的读回可能是旧版本（见 `donate config get` 一节），照它带会把开关改错。以前不带时 CLI 默认把开关发成 `Y`，只改礼物设置的调用会把礼物打赏打开。
- 取值的检查，都在发请求前：`--pay-way` 只收 `CASH`、`POINT`，别的值报 `error: option '--pay-way <CASH|POINT>' argument 'maybe' is invalid. Value must be "CASH" or "POINT"`；`--point-unit` 不能是空串或纯空格（`pointUnit cannot be empty`）；`--point-amounts` 要是逗号分隔的数字，1 到 20 个（`pointAmounts must be numbers separated by commas`、`pointAmounts takes at most 20 amounts`）；`--cash-enabled` 必须和 `--amounts` 一起给（`cashEnabled requires amounts`）；`--gifts`、`--point-gifts` 的取值检查见下面「礼物明细的写法」。退出码都是 1。
- 写入命令在非交互环境要带 `--force`，不带报 `Unexpected error: Interactive confirmation not available in non-TTY environment. Use --force flag (or the global --yes) to bypass confirmation.`（退出码 1），不发请求。
- 成功时 `-o json` 打印的是传入的选项（如 `{"channelId": "3151318", "giftEnabled": "Y", "payWay": "POINT", "pointUnit": "积分", "pointAmounts": "100,500,1000"}`），不是接口的回显。带 `--gifts`、`--point-gifts` 时多出 `gifts`、`pointGifts` 两项，是给出的礼物数组；表格输出里对应 `Cash Gifts: 鲜花 (1.99) enabled, 火箭 (66) disabled` 和 `Point Gifts: …` 两行，没带的选项不出现。带了礼物选项时多一项 `giftSettings`，写的是这次调用整份替换后存进去的礼物设置，如 `"giftSettings": {"payWay": "POINT", "cashGifts": 0, "pointGifts": 2, "pointUnit": "积分"}`（没给礼物单位时 `"pointUnit": null`）；表格输出里对应一行 `Gift settings replaced as a whole: pay way POINT, cash gifts 0, point gifts 2, point unit 积分`，后面跟一句 `(a gift list or the point unit this call did not give is now empty)`。改完用 `donate config get` 读回确认，读回可能有延迟，见 `donate config get` 一节。
- 频道不存在时报 `Error: updateDonateConfig failed: 找不到频道`（退出码 1）。
- 用积分支付之前，账号要先在后台「开发设置」里配好积分接口链接；后台页面选「积分支付」时没配会被拦下（提示「使用积分支付，需要设置积分接口链接」）。公开接口不检查这一项，没配的账号也能通过 CLI 把支付方式写成 `POINT` 并读回。

### 礼物明细的写法（`--gifts`、`--point-gifts`）

对应后台「打赏」页「礼物打赏设置」弹窗里的「添加礼物」，以及每个礼物的名称、价格、启用和「更换礼物」。两个选项的值都是 JSON 数组，**数组就是这一侧礼物列表存进去的整份内容**（整份替换，没有「追加」）。

> **不要用 `web donate good-update` 来加礼物。** 它写的是旧版道具打赏的存储：命令返回成功、`web donate get` 也读得到，但新版后台的「打赏」页和这里的 `donate config get` 都看不到它写的礼物。见 web.md「观看页打赏」。

| 字段 | 必填 | 取值 |
|---|---|---|
| `name` | 是 | 礼物名称，新加或改名最多 5 个字（和后台输入框上限一致），超过 5 个字时 CLI 在发请求前拦下并报 `gifts[0].name must be at most 5 characters`（积分礼物是 `pointGifts[0].name …`）。频道上已有的更长名称（如新频道默认的「积分礼物测试1」）原样带回时放行 |
| `price` | 是 | 价格，0 或正数，现金礼物的单位是元。写数字，或写成字符串的数字（`"66"`）都可以，发出去的是数字 |
| `img` | 静态礼物必填 | 礼物图片地址，要以 `https://`、`http://` 或 `//` 开头。本地图先用 `web image-upload --type goodImage` 上传（建议 180×180，不超过 300K），把返回的地址写进来 |
| `enabled` | 否 | `Y` 启用、`N` 停用，不分大小写。不带时 CLI 按 `Y` 发，和后台「添加礼物」默认启用一致；接口自己的默认是 `N`，所以 CLI 总是把它写明 |
| `imgType` | 否 | `STATIC` 静态礼物（不带时就是它）、`DYNAMIC` 动态礼物 |
| `dynamicImg` | 动态礼物必填 | 动态礼物的缩略图，PNG 500×500，地址的写法同 `img` |
| `dynamicFile` | 动态礼物必填 | 动态礼物的动效文件（SVGA）的地址。公开接口没有上传 SVGA 的命令：动态礼物在后台添加，这里只把 `donate config get` 读到的地址原样带回 |

- **顺序就是数组里的顺序。** 读回的 `sequence` 是接口按这个顺序从 1 起编的号。
- 读回的礼物对象（`donate config get` 的 `cashPays`、`pointPays`）里还有 `unit`、`sequence`，以及值为 `null` 的 `dynamicImg`、`dynamicFile`、`imgType`，放进数组里会被忽略，所以**读回的列表可以直接改一改再写回去**。
- 一个列表最多 20 个礼物。空数组 `[]` 表示清空这一侧的礼物，支付方式正在用的那一侧不能空（见上面「写入规则」）。
- 取值的检查都在发请求前，退出码 1，报 `Error: Donate config update options validation failed: gifts[0].…`（积分礼物是 `pointGifts[0].…`），一次列出所有问题。几种原话：缺图片 `gifts[0].img is required: upload it with web image-upload --type goodImage and give the address it returns`；图片是本地路径 `gifts[0].img must be an address that starts with https://, http:// or //, not a local path: upload it with web image-upload --type goodImage and give the address it returns`；`gifts[0].name is required`、`gifts[0].name must be at most 5 characters`、`gifts[0].price is required and must be a number from 0 up`、`gifts[0].enabled must be "Y" or "N"`、`gifts takes at most 20 gifts`；用了 `web donate good-update` 的字段名时 `gifts[0] has goodName: the fields of a gift are name, price, img and enabled (the good* names belong to web donate good-update, which writes the old storage the new console does not show)`。`--gifts` 和 `--amounts` 一起带时报 `--gifts and --amounts both give the cash gifts: give one of them`（`--point-gifts` 和 `--point-amounts` 同理）。值不是 JSON 数组时报 `error: option '--gifts <json>' argument '...' is invalid. Value must be a JSON array of gifts`。
- JSON 里有双引号，整段用单引号括起来；名称里有单引号时写成 `'\''`。

**怎么添加一个礼物：**

1. 要用本地图的，先 `<CLI> web image-upload --type goodImage --files <本地图> --force -o json`，取返回的地址（可能是 `//liveimages.videocc.net/...` 这种不带协议的写法，可以原样用）。
2. `<CLI> donate config get -c <频道ID> -o json` 读出两个礼物列表和礼物单位，等读回稳定（见 `donate config get` 一节）。
3. 把要保留的礼物原样放进数组，新礼物加进去（后台的新礼物排在最前面，要一样就放在数组第一位），另一侧的礼物和礼物单位在同一条命令里带上。

例：频道现在的积分礼物是「积分礼物测试1」888、单位「积分」，要加一个现金礼物「鲜花」1.99 元、启用：

```bash
<CLI> donate config update -c "<频道ID>" --gift-enabled Y \
  --gifts '[{"name":"鲜花","price":1.99,"img":"<上传返回的图片地址>"}]' \
  --point-unit "积分" \
  --point-gifts '[{"name":"积分礼物测试1","price":888,"img":"//s1.videocc.net/default-img/donate/666.png","enabled":"Y"}]' \
  --force
```

**改名、改价、换图、启用或停用一个礼物：** 同一个办法，读回列表，改数组里那一个礼物，整份写回。例如「火箭」88 元改名成「小火箭」，再改成 66 元：

```bash
<CLI> donate config update -c "<频道ID>" --gift-enabled Y --gifts '[{"name":"小火箭","price":88,"img":"<图片地址>"}]' --force
<CLI> donate config update -c "<频道ID>" --gift-enabled Y --gifts '[{"name":"小火箭","price":66,"img":"<图片地址>"}]' --force
```

> 这两条只给了现金礼物，没带积分礼物和礼物单位，它们会被清空（整份替换）。频道上有要保留的就一起带上。
>
> 用 `--gift-enabled Y` 写入礼物会把礼物打赏打开；本来关着的话，按上面「写入规则」再单独执行一次 `--gift-enabled N`。

---

### 红包打赏设置（六个红包金额、最低打赏金额）

后台「打赏」页的红包打赏部分：六个固定红包金额和自定义打赏的最低金额，读回在 `donate config get` 的 `cashDonate.cashs`、`cashDonate.cashMin`。用 `web donate cash-update` 改，写完用 `donate config get` 读回：

```bash
<CLI> web donate cash-update -c "<频道ID>" --cashes 1.66,5.20,9.90,19.90,38.80,68.80 --cash-min 0.50 --force -o json
<CLI> donate config get -c "<频道ID>" -o json
```

- `--cashes` 必填，正好六个金额，逗号分隔；`--cash-min` 必填，最低打赏金额。它调旧版接口 `/live/v3/channel/donate/update-cash`。
- **必须带 `-c`**：不带频道号时接口改的是账号级的全局打赏设置，不是某一个频道的。
- `--enabled <Y|N>` 改的是这个频道旧版的现金打赏开关（`web donate get -c` 读回的 `donateCashEnabled`），不是后台「打赏」页页首的「现金打赏」开关，见下一节。不传时接口按开启写入。
- **版本**：npm 上发布的 polyv-live-cli 1.10.0 及更早的版本里，这条命令带频道号改的也是账号级的全局打赏设置（频道号被放进了请求体，接口读不到），修复在之后的版本里。用 `web donate cash-update --help` 里 `-c` 的说明分辨：写「omit it to set the account-level global ...」的是修好的版本，不带 `-c` 才改全局设置；写「at present the command writes the account-level global settings ...」的还没修，带不带 `-c` 都不要执行。
- 写完马上读回可能还是旧值，隔几秒再读（见 `donate config get` 一节的「读回可能拿到旧版本」）。
- `donate config update --amounts` 改的不是它们：它写的是礼物打赏里按金额生成的现金礼物（`giftDonate.cashPays`），见上一节。

---

### 现金打赏开关

后台「打赏」页页首的「现金打赏」开关，读回是 `donate config get` 的 `donateCashEnabled`。**CLI 现在关不掉它**：公开接口里没有按频道改它的接口（后台走的是登录态接口 `/channel/donate-setting/update-donate-switch`）。

- `donate config update --cash-enabled` 不是它：那是按金额生成的现金礼物条目是否启用，带了 `--amounts` 还会改写礼物设置。
- `web donate cash-update -c <频道ID> --enabled N` 返回成功，改的是这个频道旧版的现金打赏开关（见上一节），页面上这个开关不变；它的 `--cashes` 是必填的，还会重写六个红包金额。
- 用户要关现金打赏时如实说明 CLI 做不到，让他在后台「打赏」页关。不要拿上面两条去试。

---

### donate list

List donation records for a channel within a time range.

```bash
<CLI> donate list -c <channelId> --start <timestamp> --end <timestamp> [options]
```

**Required Options:**
- `-c, --channel-id <id>` - Channel ID
- `--start <timestamp>` - Start time (13-digit millisecond timestamp)
- `--end <timestamp>` - End time (13-digit millisecond timestamp)

**Optional Options:**
- `--page <number>` - Page number (default: 1)
- `--size <number>` - Page size (default: 10)
- `-o, --output <format>` - Output format: `table` (default) or `json`

**Examples:**
```bash
# List donations within a time range
<CLI> donate list -c "<频道ID>" \
  --start 1615772426000 \
  --end 1615858826000

# List with pagination
<CLI> donate list -c "<频道ID>" \
  --start 1615772426000 \
  --end 1615858826000 \
  --page 2 \
  --size 20

# JSON output
<CLI> donate list -c "<频道ID>" \
  --start 1615772426000 \
  --end 1615858826000 \
  -o json
```

**Output (table format):**
```
Found 50 donate records
Page: 1, Size: 10
Total pages: 5
┌─────────────────┬────────────────────┬──────────────┬────────┬────────────────────┬────────────┬─────────────────────────┐
│ User ID         │ Nickname           │ Type         │ Amount │ Name               │ Session ID │ Time                    │
├─────────────────┼────────────────────┼──────────────┼────────┼────────────────────┼────────────┼─────────────────────────┤
│ user123         │ Test User          │ Props/Points │ 6.66   │ Flower             │ session001 │ 3/15/2021, 10:00:26 AM  │
│ user456         │ Another User       │ Cash         │ 8.88   │ Cash               │ session001 │ 3/15/2021, 10:16:66 AM  │
└─────────────────┴────────────────────┴──────────────┴────────┴────────────────────┴────────────┴─────────────────────────┘
```

**Output Columns:**
| Column | Description |
|--------|-------------|
| User ID | Viewer user ID |
| Nickname | Viewer nickname |
| Type | Donation type: Props/Points (type 1) or Cash (type 2) |
| Amount | Donation amount |
| Name | Gift name or "Cash" |
| Session ID | Live session ID |
| Time | Donation timestamp |

---

## API Endpoints

| Command | API Endpoint | Method |
|---------|--------------|--------|
| `donate config get` | `/live/v4/channel/donate/get` | GET |
| `donate config update` | `/live/v4/channel/donate/gift/update` | POST |
| `donate list` | `/live/v4/channel/reward/gift-list` | GET |

## Output Formats

All commands support two output formats:

- **table** (default): Human-readable formatted table
- **json**: Machine-readable JSON format for scripting

## Error Handling

The commands provide user-friendly error messages for common issues:

- Missing required parameters (channelId, start/end timestamps)
- Invalid parameter values (Y/N flags, numeric values)
- Invalid time ranges (start must be before end)
- API authentication errors
- API rate limiting

## Related Commands

- [`lottery`](lottery.md) - Manage lottery activities
- [`checkin`](checkin.md) - Manage check-in activities
- [`qa`](qa-questionnaire.md) - Manage Q&A and questionnaires
