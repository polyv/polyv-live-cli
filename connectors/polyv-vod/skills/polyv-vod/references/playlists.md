# 播放列表

`playlist list` 只读，不需要 `--force`。

## 列出播放列表

```bash
<CLI> playlist list --source codex
<CLI> playlist list --title 课程 --source codex
<CLI> playlist list --play-list-ids 1620153765497,1620142496099 --source codex
<CLI> playlist list --vid-style LONG_STYLE --source codex
<CLI> playlist list -o json --source codex
```

`--title` 按标题筛选。`--play-list-ids` 是逗号分隔的播放列表 id，最多 1000 个。`--vid-style` 只能是 `LONG_STYLE` 或 `SIMPLE`。`--page` 默认 1，`--page-size` 默认 10，最大 1000。

表格列是 `id`、`title`、`videoCount`、`tag`、`creationTime`。

JSON 对象有 `totalItems`、`pageNumber`、`totalPages`、`pageSize` 和 `playlists`。`playlists` 里的每一项包含 `id`、`title`、`description`、`tag`、`creationTime`、`updateTime`、`videoCount`、`videoList`。

```json
{
  "totalItems": 1,
  "pageNumber": 1,
  "totalPages": 1,
  "pageSize": 10,
  "playlists": [
    {
      "id": 1620153765497,
      "title": "课程",
      "description": "入门",
      "tag": "课程",
      "creationTime": 1600000000000,
      "updateTime": 1600000001000,
      "videoCount": 2,
      "videoList": [{ "vid": "v_1", "title": "第一课" }]
    }
  ]
}
```
