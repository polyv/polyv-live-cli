import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractEndpoint,
  extractMethod,
  extractRequestParams,
  requiredParamNames
} from './generate-api-inventory.mjs';
import { contentMatches } from './lib/stable-inventory-output.mjs';

const names = (markdown) => extractRequestParams(markdown).map((param) => (param.group ? `${param.group}.${param.name}` : param.name));

const standardDoc = `
# 内容保护（防录屏）设置

### 接口URL
\`\`\`
http://api.polyv.net/live/v2/channelRestrict/{channelId}/set-diyurl-marquee
\`\`\`

### 请求参数描述
| 参数名 | 必选 | 类型 | 说明 |
| --- | --- | --- | --- |
| appId | true | String | 账号appId |
| timestamp | true | Long | 当前13位毫秒级时间戳 |
| sign | true | String | 签名 |
| marqueeRestrict | true | String | 填入"Y"或"N"，自定义url内容保护
| url | true | String | 自定义url，在开关为关时可为空 |

### 示例
\`\`\`json
{}
\`\`\`

### 响应参数描述
| 参数名 | 类型 | 说明 |
| --- | --- | --- |
| code | Integer | 响应状态码 |
| status | String | 状态 |
`;

test('a standard doc yields its business params, top-level, and no response params', () => {
  const params = extractRequestParams(standardDoc);

  assert.deepEqual(
    params.map((param) => param.name),
    ['marqueeRestrict', 'url']
  );
  assert.deepEqual(
    params.map((param) => param.group),
    ['', '']
  );
  assert.deepEqual(requiredParamNames(params), ['marqueeRestrict', 'url']);
});

test('a row without its closing pipe does not end the table', () => {
  assert.deepEqual(names(standardDoc), ['marqueeRestrict', 'url']);
});

const nestedDoc = `
### 请求体参数描述
| 参数名 | 必选 | 类型 | 说明 |
| --- | --- | --- | --- |
| name | true | String | 优惠券名称 |
| rule | true | UserCouponRule | 优惠券规则 |

#### UserCouponRule

| 参数名 | 必选 | 类型 | 说明 |
| --- | --- | --- | --- |
| condition | true | String | 使用条件 |
| fullReduce | false | FullReduce | 满减 |

##### FullReduce

| 参数名 | 必选 | 类型 | 说明 |
| --- | --- | --- | --- |
| full | true | double | 满多少 |

### ReceiveInfo参数描述
| 参数名 | 必选 | 类型 | 说明 |
| --- | --- | --- | --- |
| tips | false | String | 提示 |

### 示例

### 响应参数描述
| 参数名 | 类型 | 说明 |
| --- | --- | --- |
| code | Integer | 状态码 |

### Data参数描述
| 参数名 | 类型 | 说明 |
| --- | --- | --- |
| id | Long | 主键 |
`;

test('nested objects are read under their own path, by heading level or by a level-3 heading', () => {
  const params = extractRequestParams(nestedDoc);

  assert.deepEqual(
    params.map((param) => [param.group, param.name]),
    [
      ['', 'name'],
      ['', 'rule'],
      ['UserCouponRule', 'condition'],
      ['UserCouponRule', 'fullReduce'],
      ['UserCouponRule.FullReduce', 'full'],
      ['ReceiveInfo', 'tips']
    ]
  );
});

test('a param that is required only inside a nested object is not a top-level required param', () => {
  assert.deepEqual(requiredParamNames(extractRequestParams(nestedDoc)), ['name', 'rule']);
});

const twoSectionDoc = `
### 请求参数描述
| 参数名 | 必选 | 类型 | 说明 |
| --- | --- | --- | --- |
| channelId | true | String | 频道ID |

### 请求体参数描述
| 参数名 | 必选 | 类型 | 说明 |
| --- | --- | --- | --- |
| lotteryCondition | true | String | 抽奖活动类型 |

<h6 id="x"><a data-id="CustomGroupLotterySpecified参数描述"class="anchor"><span>CustomGroupLotterySpecified参数描述</span></a></h6>

| 参数名 | 必选 | 类型 | 说明 |
| --- | --- | --- | --- |
| customGroupId | true | Long | 自定义分组ID |
`;

test('a second request section stays top-level, and a docsify h6 opens a nested object', () => {
  const params = extractRequestParams(twoSectionDoc);

  assert.deepEqual(
    params.map((param) => (param.group ? `${param.group}.${param.name}` : param.name)),
    ['channelId', 'lotteryCondition', 'CustomGroupLotterySpecified.customGroupId']
  );
  assert.deepEqual(requiredParamNames(params), ['channelId', 'lotteryCondition']);
});

const boldLabelDoc = `
## 1. 查询频道下的分组列表

- **接口地址**
  - \`GET /live-bg/v3/user/channel-viewer/group/list\`
- **请求参数**

| 参数名 | 必填 | 类型 | 说明 |
| --- | --- | --- | --- |
| channelId | 是 | Integer | 频道ID |

- **响应 data 字段**

| 参数名 | 类型 | 说明 |
| --- | --- | --- |
| id | Long | 分组ID |
`;

test('a doc that uses bold labels instead of headings is read the same way', () => {
  assert.deepEqual(names(boldLabelDoc), ['channelId']);
  assert.deepEqual(requiredParamNames(extractRequestParams(boldLabelDoc)), ['channelId']);
});

const raggedDoc = `
### 请求参数描述
| 参数名 | 类型 | 说明 |
| --- | --- | --- |
| channels | String[] | 频道号结果集 |

### 请求体参数描述
| 参数名 | 必选 | 类型 | 说明 |
| --- | --- | --- | --- |
| - | - | - | **以下为普通商品专用参数** |
| videoId | true | String | 视频ID |
| videoId | true | String | 重复行 |
`;

test('a table without a required column, short rows and placeholder rows are read without undefined cells', () => {
  const params = extractRequestParams(raggedDoc);

  assert.deepEqual(params, [
    { group: '', name: 'channels', required: '', type: 'String[]', desc: '频道号结果集' },
    { group: '', name: 'videoId', required: 'true', type: 'String', desc: '视频ID' }
  ]);
  assert.ok(params.every((param) => Object.values(param).every((value) => typeof value === 'string')));
});

test('contentMatches ignores generatedAt and rejects an undefined-valued key', () => {
  assert.equal(contentMatches({ generatedAt: '2026-01-01T00:00:00.000Z', apis: [] }, { apis: [] }), true);
  assert.equal(contentMatches({ generatedAt: '2026-01-01T00:00:00.000Z', apis: [{ type: undefined }] }, { apis: [{}] }), false);
  assert.equal(contentMatches({ apis: [] }, { apis: [{}] }), false);
  assert.equal(contentMatches(null, { apis: [] }), false);
});

const spacedLabelDoc = `
# 分页查询频道异常观看详情数据

### 接口描述

\`\`\`
分页获取频道下被系统判定为异常的观看日志明细
\`\`\`

### 接口 URL

\`\`\`
https://api.polyv.net/live/v4/statistics/{channelId}/invalid-viewlog
\`\`\`

### 请求方式

\`\`\`
GET
\`\`\`

### 请求参数描述
| 参数名 | 位置 | 必选 | 类型 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| appId | Query | true | String | 账号 appId |
| channelId | Path | true | Integer | 直播频道号 |
| currentDay | Query | false | String | 查询日期 |
`;

test('a label spaced between its Chinese and Latin words names the same section', () => {
  assert.equal(
    extractEndpoint(spacedLabelDoc),
    'https://api.polyv.net/live/v4/statistics/{channelId}/invalid-viewlog'
  );
  assert.equal(extractMethod(spacedLabelDoc), 'GET');
  assert.deepEqual(names(spacedLabelDoc), ['channelId', 'currentDay']);
  assert.deepEqual(requiredParamNames(extractRequestParams(spacedLabelDoc)), ['channelId']);
});
