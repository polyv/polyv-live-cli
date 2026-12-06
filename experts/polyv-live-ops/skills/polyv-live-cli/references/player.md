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

## 广告开关（片头广告、暂停广告）

后台「营销互动 → 广告」页的四个开关里，CLI 能改的是片头广告和暂停广告两个，都在 `player advert` 下。两条都是写命令，要带 `--force`（或全局 `--yes`）跳过确认。

```bash
# 关掉片头广告开关
<CLI> player advert head-update -c <频道ID> --head-advert-type NONE --enabled N --force -o json

# 关掉暂停广告开关
<CLI> player advert stop-update -c <频道ID> --enabled N --force -o json

# 设置暂停广告的图片和跳转链接
<CLI> player advert stop-update -c <频道ID> --stop-advert-image <图片地址> --stop-advert-href <跳转地址> --force -o json
```

| 后台「广告」页 | 命令和参数 | 说明 |
|------|------|------|
| 片头广告开关 | `player advert head-update -c <频道ID> --enabled <Y\|N>` | `--head-advert-type` 是必填，只改开关时也要带：`NONE` 无广告、`IMAGE` 图片广告、`FLV` 视频广告。片头广告的图片或视频地址、跳转地址、时长、宽高用同一命令的 `--head-advert-*` 参数 |
| 暂停广告开关 | `player advert stop-update -c <频道ID> --enabled <Y\|N>` | 带了 `--enabled` 时只改开关，`--stop-advert-image`、`--stop-advert-href` 不生效 |
| 暂停广告的图片和链接 | `player advert stop-update -c <频道ID> --stop-advert-image <地址> --stop-advert-href <地址>` | 不带 `--enabled`。接口约定 `stopAdvertImage` 不填代表删除，只改链接时要把图片地址一起带上 |
| 横幅广告的内容列表 | `channel advert-list --channel-id <频道ID> -o json` | 只读 |
| 横幅广告开关、图标广告开关 | 没有命令 | 后台用的是登录态接口，不在公开接口清单里，CLI 改不了 |
| 「允许关闭广告」两个开关 | 没有命令 | 公开接口清单没有列这两个开关，CLI 改不了 |

> 开关是开是关，CLI 读不回来：`channel get`、`player config get` 的返回里没有广告字段，`channel advert-list` 只返回横幅广告的内容列表。要知道开关的状态，到后台「营销互动 → 广告」页看。
>
> 两条命令成功时 `-o json` 输出 `{"success": true, "result": true}`，说明接口接受了这次修改。频道已经配置了片头广告时，带上 `--head-advert-type NONE` 对原有片头广告有什么影响没有验证过，改完到后台核对。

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
