# 统计分析

统计命令用于查看观看、并发、观众分布和导出报表。

## 每日观看统计

```bash
<CLI> statistics view \
  -c <频道ID> \
  --start-day 2024-01-01 \
  --end-day 2024-01-31

<CLI> statistics view \
  -c <频道ID> \
  --start-day 2024-01-01 \
  --end-day 2024-01-31 \
  -o json
```

## 历史并发数据

```bash
<CLI> statistics concurrency \
  -c <频道ID> \
  --start-date 2024-01-01 \
  --end-date 2024-01-31
```

## 历史最高并发

```bash
<CLI> statistics max-concurrent \
  -c <频道ID> \
  --start-time 1704067200000 \
  --end-time 1706745600000
```

`max-concurrent` 的时间范围不要超过 3 个月。

## 场次统计

```bash
# 最近 30 天的场次统计，只需要频道 ID
<CLI> statistics channel-session-stats -c <频道ID>

# 指定场次，场次 ID 逗号分隔
<CLI> statistics channel-session-stats -c <频道ID> --session-ids fv3ma84e63,rb2kd90wqz

# 指定时间段，毫秒时间戳
<CLI> statistics channel-session-stats -c <频道ID> --start-time 1704067200000 --end-time 1706745600000
```

接口要求时间范围和场次 ID 至少给一个。不带 `--session-ids` 时，`--end-time` 默认当前时间，`--start-time` 默认 30 天前。场次 ID 用 `<CLI> session list -c <频道ID>` 获取。没有场次的频道返回 `{"list": []}`。

## 观众统计

```bash
<CLI> statistics audience device -c <频道ID>
<CLI> statistics audience region -c <频道ID>
```

## 导出观看日志

```bash
<CLI> statistics export viewlog \
  -c <频道ID> \
  --start-time "2024-01-01 00:00:00" \
  --end-time "2024-01-31 23:59:59"
```

导出 CSV 文件：

```bash
<CLI> statistics export viewlog \
  -c <频道ID> \
  --start-time "2024-01-01 00:00:00" \
  --end-time "2024-01-31 23:59:59" \
  --watch-type live \
  --output-file ./viewlog.csv
```

| 参数 | 说明 |
| --- | --- |
| `-c, --channel-id` | 频道 ID |
| `--start-time` | 开始时间，格式 `yyyy-MM-dd HH:mm:ss` |
| `--end-time` | 结束时间，格式 `yyyy-MM-dd HH:mm:ss` |
| `--watch-type` | `live` 或 `vod` |
| `--output-file` | 导出 CSV 文件路径 |
| `-o, --output` | `table` 或 `json` |

## 异常观看明细

分页读一个频道里被系统判定为异常的点播观看记录：

```bash
# 按天查
<CLI> statistics invalid-viewlog -c <频道ID> --current-day 2026-12-24 -o json

# 按时间段查，13 位毫秒时间戳，起止必须在同一个自然月
<CLI> statistics invalid-viewlog \
  -c <频道ID> \
  --start-time 1766505600000 \
  --end-time 1766591999000 \
  -o json
```

返回一页：`{ "pageNumber": 1, "pageSize": 1000, "totalPages": 0, "totalItems": 0, "contents": [] }`。`contents` 里每条是一次异常观看，观看日志的字段之外多两个字段：`invalidReason` 是命中的规则（多条用 `;` 分隔），`evidence` 是判定依据。不带 `-o json` 时输出的也是这段 JSON。

> `--current-day` 和 `--start-time`、`--end-time` 二选一，都不给报 `currentDay or startTime, endTime must be provided.`；两样都给时按时间段查。`--start-time`、`--end-time` 必须在同一个自然月，跨月报 `unable cross month query`。
>
> 数据是 T+1 离线产出的，只能查最近 90 天，更早报 `query date exceeds the 90-day retention limit.`。查到还没产出的日期（包括当天）报 `invalid viewlog data is not ready for date(s): ...`，这时**不要当成没有异常记录**，隔一段时间再查；退出码 0 且 `contents` 是空数组，才是「数据已就绪、没有异常记录」。整段时间里只要有一天没就绪，整次查询都报未就绪，可以改成按天查。实测 2026-12-26：测试账号上 12-22 及之后的日期已就绪，12-01 至 12-15 报未就绪，早先的日期看起来不会补算。
>
> 目前只支持点播记录：`--view-log-type` 只认 `vod`（默认），传别的报 `unsupported viewLogType, only 'vod' is supported.`。
>
> 这些业务错误都退出码 1，输出 `Unexpected error: <接口的说明文字>`，CLI 不单独显示错误码（文档里的 `1177` 未就绪、`1178` 超过 90 天、`1179` 类型不支持、`10001` 参数错误）。频道不存在报 `无效的频道号: <频道ID>`，退出码 1。

| 参数 | 说明 |
| --- | --- |
| `-c, --channel-id` | 频道 ID，必填 |
| `--current-day` | 查询日期，`yyyy-MM-dd` |
| `--start-time`、`--end-time` | 13 位毫秒时间戳，同一个自然月内 |
| `--page`、`--page-size` | 页码（默认 1）、每页条数（默认 1000，1–65536） |
| `--param1`、`--param1s` | 观看用户 ID；`--param1s` 是 JSON 数组字符串，如 `["u1","u2"]`，不是数组报 `Invalid param: param1s must be a JSON array.` |
| `--param2` | 观看用户昵称 |
| `--session-ids` | 场次 ID，逗号分隔 |
| `--view-log-type` | 观看日志类型，只有 `vod` |

## 导出场次报表

```bash
<CLI> statistics export session \
  -c <频道ID> \
  --session-id fv3ma84e63

<CLI> statistics export session \
  -c <频道ID> \
  --session-id fv3ma84e63 \
  -o json
```

场次报表返回下载链接，下载链接有效期以接口返回和平台规则为准。

## 常用参数

| 参数 | 说明 |
| --- | --- |
| `-c, --channel-id` | 频道 ID |
| `--start-day`、`--end-day` | `statistics view` 使用，格式 `YYYY-MM-DD` |
| `--start-date`、`--end-date` | `statistics concurrency` 使用，格式 `YYYY-MM-DD` |
| `--start-time`、`--end-time` | 时间戳或日期时间，按具体子命令帮助为准 |
| `-o, --output` | `table` 或 `json` |

## 使用注意

- 统计数据可能存在处理延迟，刚结束的直播不一定立即可查。
- 导出观看日志的开始和结束时间需要在同一个月内。
- 自动化脚本优先使用 `-o json` 或 `--output-file`，不要解析表格输出。
