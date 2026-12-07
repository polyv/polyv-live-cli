# Donate Management Commands

Manage live streaming donation (打赏) interactions through the PolyV CLI.

## Overview

The donate commands allow you to:

- 读频道的打赏设置：现金打赏开关、红包金额、礼物打赏开关、支付方式、礼物单位、现金礼物和积分礼物（`donate config get`）
- 改礼物打赏设置：开关、支付方式、礼物单位、两个礼物列表（`donate config update`）
- List donation records with time range filtering（`donate list`）

打赏设置分两份，由不同的接口写：

| 后台「打赏」页 | 字段 | 写它的命令 |
|---|---|---|
| 现金打赏开关 | `donateCashEnabled` | 没有命令（公开接口里没有按频道改它的接口） |
| 六个红包金额、最低打赏金额 | `cashDonate.cashs`、`cashDonate.cashMin` | CLI 现在做不到：`web donate cash-update` 带不带频道号改的都是账号级的全局打赏设置，不要用 |
| 礼物打赏开关、支付方式、礼物单位、现金礼物、积分礼物 | `donateGiftEnabled`、`giftDonate.*` | `donate config update` |

## Commands

### donate config get

读取频道的打赏设置。

本命令调用新版接口 `/live/v4/channel/donate/get`（新版后台的「打赏」页读的就是这份）。`web donate get` 调用旧版接口 `/live/v3/channel/donate/get`，两者的响应字段不同，它读到的道具打赏是旧版的另一份存储，不是这一页的礼物设置。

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

改频道的礼物打赏设置：礼物打赏开关、支付方式、礼物单位、现金礼物和积分礼物。调用新版接口 `/live/v4/channel/donate/gift/update`，对应后台「打赏」页的礼物打赏部分。红包打赏的六个金额和最低金额、现金打赏开关不在这条命令里，见上面「打赏设置分两份」的表。

```bash
<CLI> donate config update -c <channelId> [options]
```

**Required Options:**

- `-c, --channel-id <id>` - Channel ID

**Optional Options:**

- `--gift-enabled <Y|N>` - 礼物打赏开关
- `--pay-way <CASH|POINT>` - 支付方式：`CASH` 现金支付、`POINT` 积分支付（不分大小写）
- `--point-unit <name>` - 礼物单位，积分礼物后面的单位名，如 `"积分"`
- `--amounts <values>` - 现金礼物的金额列表，逗号分隔（如 `"0.88,6.66,8.88"`）：每个金额生成一个现金礼物，名称等于金额，图片是系统默认图，价格等于金额
- `--cash-enabled <Y|N>` - 按金额生成的现金礼物是否启用，要和 `--amounts` 一起给。它不是现金打赏开关
- `--point-amounts <values>` - 积分礼物的金额列表，逗号分隔（如 `"100,500"`）：每个金额生成一个启用的积分礼物，名称等于金额，图片是系统默认图。礼物只能按金额生成，CLI 没有指定名称和图片的选项：带 `--point-amounts` 之后存下的是这些新生成的礼物，原来按别的名称建的礼物（如新频道默认的「积分礼物测试1」）不会保留，按原价再带一次也只是生成一个同价、名称等于金额的新礼物
- `-f, --force` - Skip confirmation prompt
- `-o, --output <format>` - Output format: `table` (default) or `json`

**Examples:**

```bash
# 打开礼物打赏
<CLI> donate config update -c "<频道ID>" --gift-enabled Y --force

# 切到积分支付：同时给出积分礼物和礼物单位
<CLI> donate config update -c "<频道ID>" --pay-way POINT --point-unit "积分" --point-amounts "100,500,1000" --force

# 切回现金支付：现金礼物和要保留的积分礼物、礼物单位一起带上
<CLI> donate config update -c "<频道ID>" --pay-way CASH --amounts "1.66,8.88,88.8" --point-unit "积分" --point-amounts "100,500,1000" --force

# 换一组现金礼物。这条没带积分礼物和礼物单位，它们会被清空
<CLI> donate config update -c "<频道ID>" --amounts "0.88,6.66,8.88,18.88" --force

# 生成停用的现金礼物
<CLI> donate config update -c "<频道ID>" --amounts "1,5,10" --cash-enabled N --force
```

**写入规则：**

- **只带 `--gift-enabled`：只改开关**，支付方式、礼物单位、两个礼物列表保持原值。
- **带了任何一个礼物选项（`--amounts`、`--cash-enabled`、`--pay-way`、`--point-unit`、`--point-amounts`）：整份替换礼物设置。** 接口收到的 `giftDonate` 是什么就存什么：这次给了的列表存进去，没给的那一侧礼物列表被清空；没给 `--point-unit` 时礼物单位变成 `null`；没给 `--pay-way` 时支付方式是现金支付。所以**要保留的列表和礼物单位，请在同一条命令里一起带上**。CLI 不会替你把现有设置带上：写入前读到的可能是旧版本（见 `donate config get` 一节），照它拼会把旧数据写回去。
- **正在使用的支付方式那一侧至少要有 1 个礼物**，这是接口的规则（报 `积分支付礼物数量应在1~20之间`、`现金支付礼物数量应在1~20之间`）。所以 `--pay-way POINT` 而这次没给 `--point-amounts` 时，CLI 在发请求前就拦下，退出码 1，报 `Error: --pay-way POINT needs at least one point gift: a call that gives a gift option replaces the whole gift settings, so pass --point-amounts with the point gifts to keep (--pay-way POINT 时积分礼物至少 1 个：带礼物选项的调用会整份替换礼物设置，要保留的积分礼物用 --point-amounts 一起带上)`；现金那一侧同理（`--pay-way CASH needs at least one cash gift`，要带 `--amounts`）。新频道默认没有现金礼物，所以只带 `--point-amounts` 不带 `--pay-way POINT` 也会被这样拦下。新频道是「现金支付、没有现金礼物」，带礼物选项的调用回不到这种状态：支付方式是现金支付时必须带 `--amounts`，频道上至少会多一个现金礼物。
- 不带 `--gift-enabled` 时，CLI 把礼物打赏开关发成 `Y`，也就是打开。礼物打赏关着的频道只改礼物设置时，要保住关闭状态就带上 `--gift-enabled N`。
- 取值的检查，都在发请求前：`--pay-way` 只收 `CASH`、`POINT`，别的值报 `error: option '--pay-way <CASH|POINT>' argument 'maybe' is invalid. Value must be "CASH" or "POINT"`；`--point-unit` 不能是空串或纯空格（`pointUnit cannot be empty`）；`--point-amounts` 要是逗号分隔的数字，1 到 20 个（`pointAmounts must be numbers separated by commas`、`pointAmounts takes at most 20 amounts`）；`--cash-enabled` 必须和 `--amounts` 一起给（`cashEnabled requires amounts`）。退出码都是 1。
- 写入命令在非交互环境要带 `--force`，不带报 `Unexpected error: Interactive confirmation not available in non-TTY environment. Use --force flag (or the global --yes) to bypass confirmation.`（退出码 1），不发请求。
- 成功时 `-o json` 只是把传入的选项原样打印（如 `{"channelId": "3151318", "payWay": "POINT", "pointUnit": "积分", "pointAmounts": "100,500,1000"}`），不是接口的回显。改完用 `donate config get` 读回确认，读回可能有延迟，见 `donate config get` 一节。
- 频道不存在时报 `Error: updateDonateConfig failed: 找不到频道`（退出码 1）。
- 用积分支付之前，账号要先在后台「开发设置」里配好积分接口链接；后台页面选「积分支付」时没配会被拦下（提示「使用积分支付，需要设置积分接口链接」）。公开接口不检查这一项，没配的账号也能通过 CLI 把支付方式写成 `POINT` 并读回。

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
