# 播放器管理

## 概述

播放器命令用于管理频道播放器配置，包括水印设置、暖场图片和基础访问量等。

## 获取播放器配置

```bash
# 获取频道播放器配置
<CLI> player config get -c <频道ID>

# JSON输出
<CLI> player config get -c <频道ID> -o json
```

### 输出示例

```
┌─────────────────────┬──────────────────────────────┐
│ Setting             │ Value                        │
├─────────────────────┼──────────────────────────────┤
│ Watermark Enabled   │ Y                            │
│ Watermark URL       │ http://example.com/logo.png  │
│ Watermark Position  │ br (Bottom-right)            │
│ Watermark Opacity   │ 0.8                          │
│ Warmup Enabled      │ Y                            │
│ Warmup Image URL    │ http://example.com/warmup.jpg│
│ Base Page Views     │ 1000                         │
└─────────────────────┴──────────────────────────────┘
```

## 更新播放器配置

### 水印设置

```bash
# 启用水印
<CLI> player config update -c <频道ID> --watermark-enabled Y

# 设置水印图片
<CLI> player config update -c <频道ID> --watermark-url "http://example.com/logo.png"

# 设置水印位置
<CLI> player config update -c <频道ID> --watermark-position br

# 设置水印透明度
<CLI> player config update -c <频道ID> --watermark-opacity 0.8

# 完整水印配置
<CLI> player config update -c <频道ID> \
  --watermark-enabled Y \
  --watermark-url "http://example.com/logo.png" \
  --watermark-position br \
  --watermark-opacity 0.8
```

### 水印位置说明

| 值 | 位置 |
|----|------|
| `tl` | 左上角 (Top-left) |
| `tr` | 右上角 (Top-right) |
| `bl` | 左下角 (Bottom-left) |
| `br` | 右下角 (Bottom-right) |

### 水印透明度

- 范围：0 - 1
- 0 = 完全透明
- 1 = 完全不透明
- 推荐值：0.7 - 0.9

### 暖场设置

```bash
# 启用暖场图片
<CLI> player config update -c <频道ID> --warmup-enabled Y

# 设置暖场图片
<CLI> player config update -c <频道ID> --warmup-image-url "http://example.com/warmup.jpg"

# 完整暖场配置
<CLI> player config update -c <频道ID> \
  --warmup-enabled Y \
  --warmup-image-url "http://example.com/warmup.jpg"
```

### 基础访问量

```bash
# 设置基础访问量
<CLI> player config update -c <频道ID> --base-pv 1000
```

> **说明**: 基础访问量会在实际访问量基础上叠加显示，用于初始化显示数据。

## 更新选项汇总

| 选项 | 说明 | 格式 |
|------|------|------|
| `--watermark-enabled` | 启用/禁用水印 | Y / N |
| `--watermark-url` | 水印图片URL | 完整URL |
| `--watermark-position` | 水印位置 | tl / tr / bl / br |
| `--watermark-opacity` | 水印透明度 | 0 - 1 |
| `--warmup-enabled` | 启用/禁用暖场 | Y / N |
| `--warmup-image-url` | 暖场图片URL | 完整URL |
| `--base-pv` | 基础访问量 | 数字 |
| `-o, --output` | 输出格式 | table / json |

## 广告（后台「营销互动 → 广告」页）

后台这一页有四个开关，CLI 能改的是片头广告和暂停广告两个，都在 `player advert` 下：`head-update` 管片头广告，`stop-update` 管暂停广告。两条都是写命令，要带 `--force`（或全局 `--yes`）跳过确认。

**改内容和改开关分两条命令，不要写在一起。** `--enabled` 只用来改开关：带了它，接口只处理开关，同一条命令里的其它参数一律不生效（公开接口对 `enabled` 的说明是「设置开关时，其余设置参数无效」），命令却照样输出 `{"success": true, "result": true}`。

```bash
# 改片头广告的内容：不带 --enabled
<CLI> player advert head-update -c <频道ID> --head-advert-type IMAGE --head-advert-media-url <图片地址> --head-advert-duration 5 --head-advert-href <跳转地址> --force -o json
<CLI> player advert head-update -c <频道ID> --head-advert-type FLV --head-advert-media-url <视频地址> --head-advert-duration 20 --force -o json

# 只改片头广告开关：--head-advert-type 是必填，这时填 NONE，原来设好的内容还在
<CLI> player advert head-update -c <频道ID> --head-advert-type NONE --enabled <Y|N> --force -o json

# 改暂停广告的图片和跳转链接：不带 --enabled
<CLI> player advert stop-update -c <频道ID> --stop-advert-image <图片地址> --stop-advert-href <跳转地址> --force -o json

# 只改暂停广告开关
<CLI> player advert stop-update -c <频道ID> --enabled <Y|N> --force -o json
```

### 片头广告（`player advert head-update`）

| 后台「设置广告」弹窗 | 参数 | 说明 |
|------|------|------|
| 广告类型 | `--head-advert-type <NONE\|IMAGE\|FLV>` | 必填。`IMAGE` 图片广告，`FLV` 视频广告，`NONE` 无广告，只在改开关时用 |
| 广告图片 | `--head-advert-media-url <图片地址>` | 可公网访问的地址。本地图先用 `web image-upload --type startAdImage` 上传，见 web.md |
| 广告视频 | `--head-advert-media-url <视频地址>` | `FLV` 必须带，见下面的报错 |
| 广告时长 | `--head-advert-duration <秒>` | 正整数。每次写内容都带上：省略时接口会把时长清空 |
| 跳转链接里的浏览器链接 | `--head-advert-href <地址>` | 省略时保留原来的 |
| 宽、高 | `--head-advert-width <像素>`、`--head-advert-height <像素>` | 正整数 |
| 视频来源「本地视频」 | 没有命令 | 后台是先上传视频拿到 vid。`videoSource`、`vid` 不在公开接口的参数里，CLI 也没有上传视频的命令 |
| 视频来源「网络视频」 | `--head-advert-media-url <视频地址>` | 地址能存上，但后台把它当作「本地视频」的视频，弹窗里看不到这个地址 |
| 电脑端链接、微信小程序三项 | 没有参数 | `pcLink`、`wxMiniprogram*` 不在公开接口的参数里 |

`--head-advert-type FLV` 不带 `--head-advert-media-url` 时，命令不发请求就报错退出：

```
Error: --head-advert-media-url is required when --head-advert-type is FLV (without it the API keeps the stored address, such as an image, as the video address)
```

后台对同样的操作提示「请上传广告视频」或「请输入视频链接」，接口本身不拦：它会返回成功，把频道原来存的地址（比如图片广告的那张图片）当成视频地址存下来，并把广告时长清空。`IMAGE` 没有这道校验，改类型时记得把图片地址一起给，否则同样沿用原来的地址。

`--head-advert-media-url` 只收地址，不会上传本地文件：填本地路径，接口会把路径原样存成广告地址。

> 片头广告、暂停广告的内容和开关状态，CLI 都读不回来：`channel get`、`player config get` 的返回里没有广告字段，`channel advert-list` 只返回横幅广告的内容列表，和 `player advert` 写的不是同一份数据。要知道现在的设置，到后台「营销互动 → 广告」页看。
>
> 用 CLI 设过的片头广告，后台列表的「广告类型」一栏显示「视频广告」、「广告内容」一栏是空的，点「设置广告」弹窗也停在「视频广告」、看不到图片：接口把类型存成小写的 `image` / `flv`，后台按大写比较。广告时长和跳转链接显示正常，不要因此以为没写进去。
>
> 两条命令成功时 `-o json` 输出 `{"success": true, "result": true}`，只说明接口接受了这次修改。

### 暂停广告（`player advert stop-update`）

| 后台「设置广告」弹窗 | 参数 | 说明 |
|------|------|------|
| 广告图片 | `--stop-advert-image <图片地址>` | 不带 `--enabled` 时必填，空值不收。可公网访问的地址，本地图先用 `web image-upload --type stopAdImage` 上传，见 web.md |
| 跳转链接里的浏览器链接 | `--stop-advert-href <地址>` | 省略时保留原来的。地址没带 `http://` 或 `https://` 时，命令补上 `https://` 再发送，和后台弹窗一样 |
| 电脑端链接、中转链接、跳转APP、微信小程序三项 | 没有参数 | `pcLink`、`mobileLink`、`wxMiniprogram*` 不在公开接口的参数里 |

不带 `--enabled` 时这条命令只写内容：图片按传的值存，链接省略时保留原来的，开关不动（开着还是开着，关着还是关着）。带了 `--enabled` 只改开关，内容参数不生效。

**广告图片不能清空。** 后台弹窗把图片设为必填，图片为空时提示「请上传广告图片」。接口本身不拦：不带 `--enabled` 的调用没带图片、或者图片是空串，接口照样返回成功，并把频道原来存的图片删掉（公开接口对 `stopAdvertImage` 的说明是「不填代表删除」）。CLI 读不回来原来的图片地址，没法替你补上，所以下面两种写法不发请求就报错退出：

```
# --stop-advert-image 传了空值，带不带 --enabled 都一样
Error: --stop-advert-image must not be empty: the pause advert needs an image (the console answers 请上传广告图片); to turn the advert off use --enabled N

# 不带 --enabled，又没有带图片：只给了链接，或者图片、链接都没给
Error: --stop-advert-image is required when --enabled is not given (without an image the API deletes the stored one, and the console requires the image: 请上传广告图片)
```

不想用暂停广告就把开关关掉（`--enabled N`），图片和链接留着。只改链接时把图片地址一起带上。

跳转链接：`--stop-advert-href abc` 发出去、存下来的是 `https://abc`，后台弹窗里填 `abc` 也是补成这个地址。地址自带 `http://` 或 `https://` 时原样发送。

### 这一页 CLI 改不了的

| 后台「广告」页 | 说明 |
|------|------|
| 横幅广告的内容列表 | 只读：`channel advert-list --channel-id <频道ID> -o json` |
| 横幅广告开关、图标广告开关 | 后台用的是登录态接口，不在公开接口清单里 |
| 「允许关闭广告」两个开关 | 公开接口清单没有列这两个开关 |

## 常用工作流程

### 配置品牌水印

```bash
# 1. 获取当前配置
<CLI> player config get -c <频道ID>

# 2. 配置品牌水印
<CLI> player config update -c <频道ID> \
  --watermark-enabled Y \
  --watermark-url "https://cdn.example.com/brand-logo.png" \
  --watermark-position br \
  --watermark-opacity 0.7

# 3. 验证配置
<CLI> player config get -c <频道ID> -o json
```

### 配置直播暖场

```bash
# 1. 准备暖场图片（建议16:9比例）
# 2. 上传到CDN获取URL

# 3. 配置暖场图片
<CLI> player config update -c <频道ID> \
  --warmup-enabled Y \
  --warmup-image-url "https://cdn.example.com/warmup.jpg"

# 4. 直播开始后禁用暖场（可选）
<CLI> player config update -c <频道ID> --warmup-enabled N
```

### 批量配置多个频道

```bash
# 为多个频道应用相同配置
for channel in <频道ID> <频道ID2> <频道ID3>; do
  <CLI> player config update -c $channel \
    --watermark-enabled Y \
    --watermark-url "https://cdn.example.com/logo.png" \
    --watermark-position br \
    --watermark-opacity 0.8
done
```

### 导出和导入配置

```bash
# 导出配置
<CLI> player config get -c <频道ID> -o json > player-config.json

# 查看配置
cat player-config.json

# 可以用于文档记录或其他频道的参考
```

## Y/N 值说明

以下选项使用 Y/N 格式：

| 值 | 说明 |
|----|------|
| `Y` | 是/启用 |
| `N` | 否/禁用 |

## 输出格式

### 表格格式（默认）

```
┌─────────────────────┬──────────────────────────────┐
│ Setting             │ Value                        │
├─────────────────────┼──────────────────────────────┤
│ Watermark Enabled   │ Y                            │
│ Watermark URL       │ http://example.com/logo.png  │
│ ...                 │ ...                          │
└─────────────────────┴──────────────────────────────┘
```

### JSON格式

```json
{
  "channelId": "<频道ID>",
  "watermark": {
    "enabled": "Y",
    "url": "http://example.com/logo.png",
    "position": "br",
    "opacity": 0.8
  },
  "warmup": {
    "enabled": "Y",
    "imageUrl": "http://example.com/warmup.jpg"
  },
  "basePv": 1000
}
```

## 故障排除

### "水印不显示"

- 确认 `--watermark-enabled` 设置为 Y
- 检查图片URL是否可访问
- 确保图片格式为 PNG、JPG 或 GIF
- 检查透明度设置（0.5以上更明显）

### "暖场图片不显示"

- 确认 `--warmup-enabled` 设置为 Y
- 检查图片URL是否有效
- 建议使用 CDN 托管图片
- 图片建议尺寸：1920x1080（16:9）

### "配置更新失败"

- 确认频道ID正确
- 检查URL格式是否正确（需包含 http:// 或 https://）
- 确保有频道管理权限

### "参数值无效"

- `--watermark-position` 只接受 tl/tr/bl/br
- `--watermark-opacity` 范围为 0-1
- `--watermark-enabled` 和 `--warmup-enabled` 只接受 Y 或 N
