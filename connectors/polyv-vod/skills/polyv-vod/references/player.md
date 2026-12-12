# 播放器

`player list` 只读，不需要 `--force`。

## 列出播放器

```bash
<CLI> player list --source codex
<CLI> player list -o json --source codex
```

表格列是 `playerId`、`playerName`、`isDefault`、`updateTime`。

`-o json` 打印播放器数组。每一项有 `playerId`、`playerName`、`isDefault`、`updateTime`、`skin`、`logo`、`teaserTrailer`。

`isDefault` 为 1 时该播放器是默认播放器，为 0 时不是。
