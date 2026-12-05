# 推广渠道

命令族：`promotion`

用途：营销推广渠道、创建渠道、查询渠道。

执行前必须先运行：

```bash
<CLI> promotion --help
```

help 描述：Manage marketing promotion channels (管理营销推广渠道)

## 直接子命令

- `promotion create`: Batch create promotion channels (批量创建推广渠道)
- `promotion list`: List all promotion channels (列出所有推广渠道)

## 常用命令

```bash
# 查询推广渠道。不带 --page 和 --page-size 时取第 1 页、每页 500 条，一条命令返回全部。
<CLI> promotion list --channelId <频道ID> -o json

# 分页查看：按服务端分页取第 2 页，每页 5 条。
<CLI> promotion list --channelId <频道ID> --page 2 --page-size 5 -o json

# 批量创建推广渠道。该命令会写入数据，确认后使用 --force。
<CLI> promotion create --channelId <频道ID> --names "渠道1,渠道2" --force -o json
```

## 分页查看

- `promotion list` 由服务端分页：`--page` 是页码，从 1 开始，默认 1；`--page-size` 是每页条数，取值 1–1000，默认 500。
- 只看某一页时两个参数一起给，例如 `--page 2 --page-size 5` 是按每页 5 条切出来的第 2 页。不带这两个参数时取第 1 页、每页 500 条，也就是一条命令拿到该频道的全部推广渠道。
- `-o json` 输出的是这一页的数组，每一项的 `promoteId` 是推广渠道 ID，`popularizationName` 是推广渠道名称。输出里没有总条数和总页数：要知道一共多少条，用默认参数取全部，再数组的长度。
- 页码超出最后一页时输出空数组 `[]`，不报错。

## 使用规则

- 需要输出给用户或后续处理时，优先加 `-o json` 或 `--output json`，但必须以 help 是否支持为准。
- 写入、删除、推送、启停、导入、批量处理类子命令必须先确认；命令支持 `--force` 时，只有用户明确授权才使用。
- 参数名、短参数和必填项必须从最深层 `--help` 获取，不要从本文件猜测。
