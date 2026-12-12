# 视频

搜索、查看、弹幕、修改、删除与恢复、禁播、等待转码。除 `search`、`get`、`danmu`、`size`、`wait` 外都是写操作，需要 `--force`。

## 搜索

```bash
<CLI> video search --source codex
<CLI> video search --title 关键词 --source codex
<CLI> video search --tag 课程 --cata-id <分类ID> --source codex
<CLI> video search --status 60 --sort creationTimeDesc --page 1 --page-size 50 -o json --source codex
```

| 选项 | 说明 |
|---|---|
| `--title` | 按标题或视频 ID 模糊匹配 |
| `--cata-id` | 限定分类 |
| `--tag` | 按标签模糊匹配 |
| `--status` | 状态码，逗号分隔；`60` 或 `61` 表示已发布 |
| `--sort` | `creationTimeAsc`、`creationTimeDesc`、`playTimesAsc`、`playTimesDesc` |
| `--page` / `--page-size` | 分页，`--page-size` 最大 1000 |

表格输出后有一行总数和页数。JSON 输出的结构：

```json
{
  "totalItems": 20,
  "pageNumber": 1,
  "totalPages": 1,
  "videos": [{ "vid": "…_4", "basicInfo": { "title": "…", "status": 60, "duration": 61, "size": 1048576 }, "metaData": {}, "transcodeInfos": [], "snapshotInfo": {} }]
}
```

`videos[]` 是平台返回的完整记录。`basicInfo.duration` 单位是秒，`basicInfo.size` 单位是字节。

搜索是模糊匹配，结果为空不一定代表对象不存在。要确认某个视频是否存在，用 `video get <视频ID>`。

## 弹幕

```bash
<CLI> video danmu --source codex
<CLI> video danmu --vid <视频ID> --page 1 --page-size 10 -o json --source codex
```

| 选项 | 说明 |
|---|---|
| `--vid` | 视频 ID。不传则列出账号下的弹幕 |
| `--page` / `--page-size` | 分页。对应接口的 `pageNum` 和 `numPerPage`，默认 1 和 10 |

这是只读命令。表格列是 `id`、`vid`、`time`、`msg`、`fontmode`、`origin`，后面有一行总数和页数。`-o json` 打印平台返回的整页，`contents[]` 里还有 `userid`、`fontsize`、`fontcolor`、`timestamp`、`sessionid`、`param2`、`msgtype`、`user`、`viewerId`。`user` 是字符串，不解析。

## 详情

```bash
<CLI> video get <视频ID> --source codex
<CLI> video get <视频ID1> <视频ID2> -o json --source codex
```

一次最多 100 个视频 ID。表格只显示常用列；`-o json` 返回全部字段，包括：

- `basicInfo`：标题、描述、时长、大小、状态、分类、标签、播放次数、创建和更新时间
- `metaData`：格式、码率、帧率、宽高、编码
- `transcodeInfos[]`：各清晰度的播放地址 `playUrl`、清晰度 `definition`、是否加密 `encrypt`
- `snapshotInfo`：封面和截图地址

## 等待转码

```bash
<CLI> video wait <视频ID> --source codex
<CLI> video wait <视频ID> --timeout 900 --interval 10 -o json --source codex
```

轮询到视频已发布或确定失败为止。已发布退出 `0`；转码失败或超时退出 `1`，失败原因在 stderr。

## 状态码

`basicInfo.status` 的取值：

| 状态码 | 含义 | 说明 |
|---|---|---|
| `6` | 处理中 | 刚上传，平台尚未开始转码 |
| `10` | 等待编码 | |
| `20` | 编码中 | |
| `40` | 编码失败 | 终态 |
| `41` | 不可播放 | 终态；文档未记载，见于上传了非视频内容的文件 |
| `50` | 等待审核 | |
| `51` | 审核不通过 | 终态 |
| `60` | 已发布 | 可播放 |
| `61` | 已发布 | 可播放；从回收站恢复的视频是此状态 |
| `-1` | 已删除 | 在回收站中 |

`6`、`41`、`61` 不在公开文档的状态码表里，是实测观察到的。只有 `60` 和 `61` 表示可播放。

## 修改

```bash
<CLI> video update <视频ID> --title "新标题" --force --source codex
<CLI> video update <视频ID> --description "新描述" --tag "a,b" --force --source codex
```

至少给 `--title`、`--description`、`--tag` 中的一个。

## 移动分类

```bash
<CLI> video move <视频ID1> <视频ID2> --cata-id <分类ID> --force --source codex
```

一次最多 500 个视频 ID，可以空格分隔，也可以逗号分隔。

## 禁播与解禁

```bash
<CLI> video ban <视频ID> --force --source codex
<CLI> video unban <视频ID> --force --source codex
```

只有已发布的视频能禁播，只有已禁播的能解禁。

## 删除

```bash
<CLI> video delete <视频ID> --force --source codex
<CLI> video delete <视频ID1> <视频ID2> --force -o json --source codex
<CLI> video delete <视频ID> --permanent --force --source codex
```

- 默认进回收站，可用 `video recover` 恢复。
- `--permanent` 彻底删除，不可恢复。
- 一次最多 500 个视频 ID。还在转码的视频也可以删除。

**退出码 `0` 不代表全部删除成功。** JSON 输出：

```json
{ "deleted": ["…_4"], "skipped": ["…_7"] }
```

`skipped` 是平台不认识的 ID：写错了，或早已彻底删除。其余的都已删除。表格模式下这些 ID 以 `Not deleted, the platform does not know these ids` 提示输出到 stderr。重试没有用，先核对 ID。

平台不认识批次里的**任何一个** ID 时，整条命令失败（退出码 `1`），什么都不会删除：

```
❌ The platform knows none of these video ids, so nothing was deleted
```

默认遇到不认识的 ID 会跳过它、删除其余的。加 `--strict` 则只要有一个不认识的 ID 就整批失败、什么都不删：

```
❌ The platform does not know some of these video ids, so with --strict nothing was deleted
```

要确认删除结果，用 `video get <视频ID>` 逐个核对，报“找不到视频信息”才是真的删掉了。

## 恢复

```bash
<CLI> video recover <视频ID> --force --source codex
```

一次最多 100 个。恢复后的视频回到已发布（状态码 `60` 或 `61`，都是可播放；两种实测都出现过）。

## 时长和大小

```bash
<CLI> video size --vid <视频ID1>,<视频ID2> --source codex
<CLI> video size --cata-id <分类ID> --source codex
```

`--vid` 和 `--cata-id` 至少给一个；都给时以 `--vid` 为准。返回时长（`hh:mm:ss`）和各清晰度转码文件的大小。
