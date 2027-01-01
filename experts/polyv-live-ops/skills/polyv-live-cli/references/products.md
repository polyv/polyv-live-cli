# 商品管理

管理直播频道商品、频道商品库开关和平台商品库。常用子命令包括 `list`、`add`、`update`、`delete`、`enabled`、`update-enabled`。

## 商品列表

查询频道商品：

```bash
<CLI> product list -c <频道ID>
<CLI> product list -c <频道ID> -P 2 -s 10
<CLI> product list -c <频道ID> --status 1 -o json
<CLI> product list -c <频道ID> -o json
```

查询平台商品库：

```bash
<CLI> product list --platform
<CLI> product list --platform -P 2 -s 10 -o json
```

| 参数 | 说明 |
| --- | --- |
| `-c, --channel-id` | 频道 ID，查询频道商品时使用 |
| `--platform` | 查询账号级平台商品库，不能和 `--status` 一起用 |
| `-P, --page` | 页码，从 `1` 开始，默认 `1` |
| `-s, --size` | 每页条数，范围 `1-100`，默认 `20` |
| `--status` | 只列该状态的商品：`1` 上架，`2` 下架；只对频道商品有效 |
| `-o, --output` | `table` 或 `json` |

### 输出

`-o json` 输出一个对象：

```json
{
  "page": 1,
  "size": 2,
  "total": 4,
  "products": []
}
```

- `total` 是符合条件的商品总数，带 `--status` 时只算该状态的商品。翻页前用它算页数，不要拿一页的条数当总数。
- 没有商品时不输出 JSON，只有一行 `ℹ️  No products found for channel <频道ID>`。
- stdout 里 JSON 前面有两行 `ℹ️` 提示（`Showing products 1-2 of 4 (page 1, size 2)` 和 `Filtered by channel: <频道ID>`）。接管道时先去掉它们，例如 `<CLI> product list -c <频道ID> -o json | sed -n '/^{/,$p' | jq .total`。

每个频道商品带列表接口返回的全部字段，常用的有：

| 字段 | 说明 |
| --- | --- |
| `productId`、`channelId` | 商品 ID、频道 ID，字符串 |
| `name`、`productType`、`status` | 名称；`normal` 普通产品、`finance` 金融产品、`position` 职位产品；`1` 上架、`2` 下架 |
| `cover`、`link`、`linkType` | 封面、通用链接；`linkType` 为 `10` 通用链接、`11` 多平台链接 |
| `pcLink`、`mobileLink`、`wxMiniprogramLink`、`wxMiniprogramOriginalId`、`wxMiniprogramAppId`、`mobileAppLink`、`androidLink`、`iosLink` | 多平台链接的各端地址 |
| `btnShow`、`features`、`productDesc`、`productDetail` | 按钮文案；特色标签，JSON 数组字符串；简介；详情，指向存放富文本的 JSON 文件 |
| `params` | 自定义参数，JSON 对象字符串；职位产品的 `treatment` 在这里 |
| `yield` | 金融产品的收益率或价格文本，其它类型为 `null` |
| `priceType`、`realPrice`、`customPrice` | 普通产品的购买价格：`priceType` 为 `AMOUNT` 时看 `realPrice`，为 `CUSTOM` 时看 `customPrice` |
| `originalPriceType`、`price`、`customOriginalPrice` | 普通产品的划线价格，规则同上 |
| `tags` | 商品标签，`[{"id": 1, "name": "标签名"}]`，没有标签时为 `null` |
| `originId`、`version` | 来源：从平台商品库引用的商品带源商品 ID `originId`，`version` 为 `v3`；频道里新建的商品 `version` 为 `v1` |
| `ext` | 扩展信息，JSON 对象字符串：`coverList` 封面地址数组、`videoList` 视频、`jumpWay` 跳转方式（没有设置时没有这个键，见「跳转方式」） |
| `rank`、`toppingEnable` | 排序号；是否置顶，`Y` 或 `N` |
| `createdAt`、`updatedAt` | 创建时间、最后修改时间，ISO 8601；接口原值是毫秒时间戳 `createdTime`、`lastModified` |

表格的价格列按类型显示：普通产品是金额或自定义文本（划线价不同时附 `(was …)`），金融产品是 `yield`，职位产品是 `-`。

平台商品（`--platform`）的条目只有 `productId`、`name`、`productType`、`status`、`price`、`realPrice`、`createdAt`、`updatedAt`。

### 筛选

频道商品只能按上下架状态筛选（`--status`）。按商品类型、关键词、标签、来源筛选没有对应的接口参数：用 `-s 100` 取出全部商品（超过 100 条时按 `-P` 翻页），再在 `products` 上按 `productType`、`name`、`tags`、`version` 自己过滤。`product library list` 查的是账号级平台商品库，不能按频道筛。

## 频道商品库开关

查询频道商品库是否开启：

```bash
<CLI> product enabled -c <频道ID>
<CLI> product enabled -c <频道ID> -o json
```

开启或关闭频道商品库：

```bash
<CLI> product update-enabled -c <频道ID> --enabled Y --force -o json
<CLI> product update-enabled -c <频道ID> --enabled N --force -o json
```

| 参数 | 说明 |
| --- | --- |
| `-c, --channel-id` | 频道 ID |
| `--enabled` | `Y` 开启，`N` 关闭 |
| `-f, --force` | 跳过确认提示 |
| `-o, --output` | `table` 或 `json` |

`product enabled` 只查询状态，不会修改频道商品库；需要让观看页展示商品时，必须使用 `product update-enabled --enabled Y`。

## 添加商品

创建商品只会新增频道商品数据，不会自动打开观看页商品库开关。若用户目标是“观看页展示商品”或“直播间商品可见”，创建/上架商品后还要确认 `product enabled`，必要时执行 `product update-enabled --enabled Y`。

普通商品：

```bash
<CLI> product add \
  -c <频道ID> \
  -n "测试商品" \
  --status 1 \
  --link-type 10 \
  -l "https://example.com/product" \
  --cover "https://example.com/cover.jpg" \
  --real-price 99.9 \
  --price 199.9
```

多端链接商品：

```bash
<CLI> product add \
  -c <频道ID> \
  -n "多端商品" \
  --status 1 \
  --link-type 11 \
  --pc-link "https://example.com/pc" \
  --mobile-link "https://example.com/mobile" \
  --real-price 99.9 \
  --price 199.9
```

`add` 和 `update` 都没有 `--force` 选项，非交互环境用全局 `--yes` 跳过确认（写 `--force` 报 `error: unknown option '--force'`）。

## 更新商品

更新商品的上架状态只影响该商品是否可售，不会自动修改频道商品库开关。

```bash
<CLI> product update \
  -c <频道ID> \
  -p 12345 \
  -n "新商品名" \
  --status 1 \
  --link-type 10 \
  -l "https://example.com/product" \
  --cover "https://example.com/cover.jpg" \
  --real-price 99.9
```

下架商品：

```bash
<CLI> product update \
  -c <频道ID> \
  -p 12345 \
  -n "商品名" \
  --status 2 \
  --link-type 10 \
  --cover "https://example.com/cover.jpg" \
  --real-price 99.9
```

`update` 不是部分更新：`-n`、`--status`、`--link-type`、`--cover`、`--real-price` 每次都要带。缺前三项时 CLI 在发请求前报 `Error: name is required`、`Error: status is required`、`Error: linkType is required`；缺后两项时接口报 `Error: Failed to updateProduct: param should not be empty: cover`、`…: realPrice`。所以改之前先 `product list -c <频道ID> -o json` 读出现值，名称、封面（照抄读回的地址）和价格一起带上。其它没带的项保留原值，`--btn-show` 例外：不带时被重置为默认的「去购买」，要保留就每次带上读回的值；跳转方式 `--jump-way` 也是这样，见下。特色标签省略 `--features` 时保留原值，`--features '[]'` 存成空数组 `[]`，CLI 没有把它清回 `null` 的写法。

### 跳转方式

后台编辑商品页的「跳转方式」是通用链接（`--link-type 10`）被点开时的打开方式。`add` 和 `update` 用 `--jump-way` 设置，取值只有下面三个，区分大小写：

| 取值 | 后台的选项 |
| --- | --- |
| `POP_UP` | 弹出框打开：在当前页半屏弹出 |
| `NEW_WINDOW` | 新窗口打开：在新标签页打开 |
| `CURRENT_WINDOW` | 当前窗口打开：直接覆盖当前页 |

```bash
<CLI> product update \
  -c <频道ID> \
  -p 12345 \
  -n "商品名" \
  --status 1 \
  --link-type 10 \
  -l "https://example.com/product" \
  --cover "https://example.com/cover.jpg" \
  --real-price 99.9 \
  --jump-way CURRENT_WINDOW
```

- 不带 `--jump-way` 的商品没有跳转方式，后台的表单显示它默认的「新窗口打开」。`add` 时也可以带。
- `update` 不带 `--jump-way` 会把已经设置的跳转方式清掉：接口每次更新都按这一次的请求重建 `ext`。要保留就每次带上读回的值。
- 读回没有单独的命令，从 `product list` 的 `ext` 里解析：

  ```bash
  <CLI> product list -c <频道ID> -o json | sed -n '/^{/,$p' | jq -r '.products[] | select(.productId == "12345") | (.ext // "{}" | fromjson | .jumpWay) // "not set"'
  ```

  输出 `POP_UP`、`NEW_WINDOW`、`CURRENT_WINDOW` 之一，或者 `not set`（没有设置）。
- 写成别的值时 `add` 和 `update` 都在发请求前报错，数据不变：`Error: Jump way must be POP_UP (弹出框打开), NEW_WINDOW (新窗口打开) or CURRENT_WINDOW (当前窗口打开)`。

## 删除商品

```bash
<CLI> product delete -c <频道ID> -p 12345
<CLI> product delete -c <频道ID> -p 12345 --force
```

## 商品设置

对应后台商品库页的「商品设置」弹窗，按频道保存。

查询：

```bash
<CLI> product push-rule get -c <频道ID> -o json
```

修改时只带要改的项，没带的保持原值：

```bash
<CLI> product push-rule update -c <频道ID> --product-push-rule bigCard --force -o json
<CLI> product push-rule update -c <频道ID> --product-hot-effect-enabled Y --normal-product-hot-effect-tips 热卖中 --finance-product-hot-effect-tips 选购中 --job-product-hot-effect-tips 投送中 --force -o json
```

| 参数 | 说明 |
| --- | --- |
| `-c, --channel-id` | 频道 ID |
| `--product-push-rule <rule>` | 推送规则：`smallCard` 小卡片、`bigCard` 大卡片、`chooseCard` 推送时选择；其它值接口报「推送规则错误」 |
| `--product-explain-enabled <yn>` | 商品讲解开关 |
| `--product-explaining-auto-push-and-sticky <yn>` | 讲解中自动推送并置顶 |
| `--product-list-sort-type <type>` | 商品列表排序：`DESC`、`ASC` |
| `--product-tag-sort-type <type>` | 标签排序：`DEFAULT`、`CUSTOM` |
| `--product-tag-sort-order-ids <ids>` | `CUSTOM` 时的标签顺序，标签 ID 用逗号分隔 |
| `--product-hot-effect-enabled <yn>` | 商品热卖特效开关 |
| `--normal-product-hot-effect-tips <text>` | 普通产品的热卖文案，最多 3 个字 |
| `--job-product-hot-effect-tips <text>` | 职位产品的热卖文案，最多 3 个字 |
| `--finance-product-hot-effect-tips <text>` | 金融产品的热卖文案，最多 3 个字 |
| `--out-link-product-redirect-enabled <yn>` | 外链商品是否直接跳转 |
| `-f, --force` | 跳过确认提示 |
| `-o, --output` | `table` 或 `json` |

三条热卖文案最多 3 个字，按后台输入框的算法计：汉字算 1 个字，英文、数字、半角符号算半个字，所以 3 个汉字或 6 个半角字符都可以。按命令收到的原字符串计，首尾的空格也算在内。超长时命令在发请求前报错，整条命令都不写入，例如 `Error: --normal-product-hot-effect-tips must be at most 3 characters (a Chinese character counts 1, an ASCII character 0.5, as the console's input counts them)`。

一条要改的设置都不带时命令报 `At least one option is required`。新频道的默认值：推送规则 `chooseCard`，讲解、讲解中自动推送、热卖特效、外链直接跳转都是 `N`，文案是 `热卖中`、`投送中`、`选购中`。

`get` 还会返回没有对应修改选项的开关，例如 AI 手卡 `productAiCardEnabled`。

## 商品标签

频道的商品标签，挂在频道下，对应后台商品库页的「商品标签」弹窗。它和商品的特色标签（`features` 字段）、账号级的平台商品标签（`product tag`）都不是一回事。

```bash
<CLI> product channel-tag list -c <频道ID> -P 1 -s 100 -o json
<CLI> product channel-tag create -c <频道ID> -n "热销" --force -o json
<CLI> product channel-tag update -c <频道ID> --id <标签ID> -n "上新" --force -o json
<CLI> product channel-tag delete -c <频道ID> --id <标签ID> --force -o json
```

| 参数 | 说明 |
| --- | --- |
| `-c, --channel-id` | 频道 ID |
| `-n, --name` | 标签名称，最多 20 个字 |
| `--id` | 标签 ID，改名和删除时使用 |
| `-P, --page`、`-s, --size` | 只用于 `list`，默认第 `1` 页、每页 `20` 条 |
| `-f, --force` | 跳过确认提示 |
| `-o, --output` | `table` 或 `json` |

名称最多 20 个字，按后台输入框的算法计：汉字算 1 个字，英文、数字、半角符号算半个字，所以 20 个汉字或 40 个半角字符都可以；按命令收到的原字符串计，首尾的空格也算在内。新建和改名超出时命令都在发请求前报错，例如 `Error: --name must be at most 20 characters (a Chinese character counts 1, an ASCII character 0.5, as the console's input counts them)`。

`list -o json` 返回 `{ pageNumber, pageSize, totalPages, totalItems, contents: [{ id, channelId, name, type, createTime, updateTime }] }`，新的在前，不支持按关键字搜索。它不带每个标签下的商品数；CLI 也没有「按标签列出商品」或「把标签贴到商品上」的命令，商品带了哪些标签看 `product list -o json` 条目的 `tags` 字段。

## 常用参数

| 参数 | 说明 |
| --- | --- |
| `-c, --channel-id` | 频道 ID |
| `-p, --product-id` | 商品 ID，更新和删除时使用 |
| `-n, --name` | 商品名称，最多 50 个字，见下 |
| `--status` | `1` 上架，`2` 下架。`add`、`update` 必填；`list` 用它只列一种状态 |
| `--link-type` | `10` 通用链接，`11` 多平台链接 |
| `-t, --product-type` | `normal`、`finance`、`position`，默认 `normal`。`add`、`update` 使用，`list` 不能按它筛选 |
| `--cover` | 商品封面 URL |
| `-l, --link` | 通用链接，`--link-type 10` 时使用；必须以 `http://` 或 `https://` 开头，见下 |
| `--jump-way` | 通用链接的跳转方式：`POP_UP` 弹出框打开、`NEW_WINDOW` 新窗口打开、`CURRENT_WINDOW` 当前窗口打开，见「跳转方式」 |
| `--pc-link`、`--mobile-link` | 多平台链接 |
| `--wx-miniprogram-link`、`--wx-miniprogram-original-id` | 微信小程序链接信息 |
| `--params` | JSON 字符串 |
| `--features` | 特色标签，字符串组成的 JSON 数组，最多 2 个、每个最多 6 个字，见下 |
| `--product-desc` | 商品描述 |
| `--btn-show` | 按钮文案，最多 6 个字，见下 |
| `--yield` | 金融产品的收益率或价格文本，如 `5.5%` |
| `--price-type`、`--real-price`、`--custom-price` | 到手价配置 |
| `--original-price-type`、`--price`、`--custom-original-price` | 原价配置 |

商品名称、按钮文案和特色标签的长度上限和后台商品表单的输入框一致：名称最多 50 个字，按钮文案最多 6 个字，特色标签最多 2 个、每个最多 6 个字。字数按后台输入框的算法计：汉字算 1 个字，英文、数字、半角符号算半个字，所以 50 个汉字或 100 个半角字符的名称都可以；正好等于上限的值放行，例如 6 个汉字的按钮文案。`add` 和 `update` 超出时都在发请求前报错，整条命令都不写入，例如 `Error: --btn-show must be at most 6 characters (a Chinese character counts 1, an ASCII character 0.5, as the console's input counts them)`；几项同时超出时报错用 `; ` 把每一项列出来。`--features` 的引号要保留，写成 `'["新品", "热卖"]'`；不是字符串数组时（包括引号被 shell 吃掉的 `[新品]`）报 `--features must be a JSON array of strings`。

购买链接 `-l` 必须以 `http://` 或 `https://` 开头：后台的输入框固定 `https://` 前缀，只能填域名和路径。只写 `example.com/nohttp` 这样的域名和路径时，`add` 和 `update` 都在发请求前报 `Error: --link must start with http:// or https://`，数据不变。多平台链接（`--pc-link`、`--mobile-link` 等）不校验。

## 使用注意

- 没有单个商品的详情命令。读回一个商品的全部设置用 `product list -c <频道ID> -o json`，它的条目带列表接口返回的全部字段（封面、链接、价格、文案、标签等）。
- 频道商品库开关和商品上架状态是两层条件：商品已上架后，还需要频道商品库为 `Y`，观看页才会展示商品。
- 用户说“上架商品”通常对应 `product add` 或 `product update --status 1`；用户说“观看页展示商品”“直播间显示商品列表”还需要 `product update-enabled --enabled Y`。
- `delete` 不可撤销，建议先 `list` 核对商品 ID。
- 价格在输出中按人民币展示，脚本处理时优先使用 JSON。
