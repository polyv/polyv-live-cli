# 自然语言任务路由

使用本文件把用户的业务说法映射到 `polyv-live-cli` 命令族。选中命令族后，必须继续运行 `<CLI> <command> --help` 和必要的深层 help 校验参数。

## 频道与直播

- 创建、查询、更新、删除、复制频道：`channel`（修改连麦人数、直播封面、H5 低延迟、研讨会主持/参会人密码用 `channel update-setting`；切换横竖屏观看布局用 `channel template-update`）。观看人数上限：设上限用 `channel update --max-viewers 1..100000`，取消限制用 `channel max-viewer-set --max-viewer 0`
- 用户说“新建频道”“新建直播”：用 `channel create -n <名称>`，场景和模板有平铺参数和默认值；研讨会的主持密码、参会人密码在创建时用 `--seminar-host-password`、`--seminar-attendee-password`。要连同观看条件、回放、角色一起初始化时用 `channel create-init`，基础信息同样是平铺参数，其余配置用 JSON 选项。
- 修改频道密码、读明文密码：改一个频道用 `channel update -c <频道ID> -p <新密码>` 或 `channel password-update --user-id <用户ID> --channel-id <频道ID> --passwd <新密码>`（不带 `--channel-id` 会改账号下全部频道）；密码是 6-16 位字母数字；明文用 `channel basic-list` 的 `channelPasswd` 读，`channel get` 是脱敏的。见 channel-management.md「密码保护」
- 用户说“场次统计”：`statistics channel-session-stats -c <频道ID>`，默认最近 30 天；指定场次用 `--session-ids`，场次 ID 从 `session list -c <频道ID>` 取。
- 直播标签 / 频道标签（账号级增删改查：`viewer label list|create|update|delete`）；给频道贴标签：`viewer label channel-ref add`（别名 `channel label add`），标签 ID 来自 `viewer label list`。平台标签 `platform label`、素材标签 `material`、商品标签 `product` 是另外三种标签，不能贴到频道上。
- 直播分类 / 频道分类（账号级的分类清单：新建、改名、调整顺序或置顶、删除）：`channel category list|create|update-name|update-rank|delete`；改频道所属分类用 `channel update --category-id`。`material category` 是素材库的分类，不是直播分类。
- 观看链接 / 观看二维码：链接是 `channel basic-list --channel-ids <频道ID> -o json` 返回的 `watchUrl`（`channel get` 没有这个字段）；二维码图片用 `channel watch-qr-code -c <频道ID> --output-file <图片路径>`，在本地生成 PNG。
- 开播信息、开播链接（后台「主讲设置」列表行末「登录」打开的弹窗）：主讲昵称是主讲账号的昵称，读 `chat role teacher-get -c <频道ID> -o json` 的 `nickname`（一次读多个频道用 `channel role teacher-list --channel-ids <频道ID>`），不是 `channel get` / `channel basic-list` 的 `publisher`；密码读 `channel basic-list` 的 `channelPasswd`（`channel get` 是打码的）；网页开播的免密链接（带登录 token）用 `channel token login-url --channel-id <频道ID>`；客户端开播链接、手机开播链接用 `channel start-url --channel-id <频道ID> -o json`，在本地拼出，嘉宾、助教账号的手机开播链接（后台嘉宾「登录」弹窗里那一条）要加 `--account-id <角色账号>`，不带的话拼出来的是频道自己的链接。见 channel-management.md「开播信息与开播链接」
- 助教 / 嘉宾账号（给直播加助教或嘉宾、改他们的头衔昵称密码头像、设或改助教的角色权限和互动应用权限、嘉宾的「禁言时可发言」、读列表、删除）：`channel role account-create|account-update|list|get|delete`，新建时 `--actor` 和 `--nick-name` 必填；权限用 `--purview-list-json '[{"code":"chatListEnabled","enabled":"N"}]'`，元素只有 `code` 和 `enabled` 两个键，权限码就是 `channel role get` 读回的字段名（如 `chatWhenBannedEnabled`），权限码对照表见 channel-management.md「角色账号」
- 批量生成助教或嘉宾（后台「批量生成嘉宾」）：`channel role batch-create --channel-id <频道ID> --accounts-json '[{"role":"Guest","nickname":"嘉宾一"},{"role":"Guest","nickname":"嘉宾二"}]' --force -o json`，要关掉「禁言时可发言」加 `--chat-when-banned-enabled N`；元素字段是 `role`、`nickname`、`passwd`、`actor`、`avatar`，放不了别的权限，见 channel-management.md「角色账号」
- 主讲信息（后台「主讲设置」：频道这位主讲的头衔、昵称、密码、头像，读和改）：读用 `chat role teacher-get -c <频道ID> -o json`，改用 `chat role teacher-update -c <频道ID> --actor|--nickname|--passwd|--avatar <值> --force`，批量读用 `channel role teacher-list --channel-ids <频道ID>`。主讲密码就是频道密码。账号级的「主讲管理」（主讲列表、关联频道）是 `platform anchor`，不是这个；`channel update --publisher` 改的也不是主讲昵称。见 channel-management.md「主讲信息」
- 主讲管理（后台「主讲管理」：主讲列表、新建、编辑、主讲已关联的频道）：`platform anchor list|get|create|update|relation-list`。已关联频道按开播时间升序 / 降序用 `platform anchor relation-list --anchor-id <主讲ID> --order-by startTimeAsc|startTimeDesc -o json`，排序由接口完成，每条的 `startTime` 是毫秒时间戳。见 platform.md「主讲管理」
- 角色权限-功能配置（后台「角色权限 → 功能配置」页签，开播端的功能开关：摄像头状态跟随、混流布局默认应用、摄像头单人模式、纯视频-模板中心、提词器功能、数据大屏功能、实时字幕、画面方向切换入口、混音开关默认开启、AI抠像背景图，以及开播端展示哪些应用）：读用 `channel role config-get --channel-id <频道ID> --role Teacher|Assistant|Guest -o json`，改用 `channel role config-update --channel-id <频道ID> --role <角色> --config-json '{"键": "值"}' --force`，只写要改的键。`channel get`、`channel basic-list` 读不到这些配置，`channel update-setting` 也改不到。键名和页面文案的对照见 channel-management.md「角色权限-功能配置」
- 观众设置（后台「角色管理」下的「观众设置」页：提问区标签的开关和名称、头衔的开关和名称、等级展示的开关）：读用 `channel role viewer-get --channel-id <频道ID> -o json`，改用 `channel role viewer-update --channel-id <频道ID> --question-student-title-enabled <Y|N> --question-student-title <名称> --actor-enabled <Y|N> --actor <名称> --level-enabled <Y|N> --force -o json`。五个字段每次都要带全（整份覆盖，不是合并），只改一项时先用 `viewer-get` 取出现值。不带 `--level-enabled` 时服务端会把等级展示置为开启，每次 `viewer-update` 都会清空头衔图标和底色：`actorIcon`、`actorBgColor` 有值的频道先告诉用户，等确认后再改。`channel get` 读不到这几项；`viewer config` 是账号级的观众体系配置，不是这一页。见 channel-management.md「观众设置」
- 引导关注（后台「引导关注」页：关注公众号入口的总开关、入口文案、二维码、移动端和 PC 两段弹窗文案、主动弹窗）：读用 `channel follow list --channel-ids <频道ID> -o json`，改用 `channel follow update --channel-ids <频道ID> --qr-code-url <二维码图片地址> --enabled|--auto-show-enabled <Y|N> --entrance-text|--tips|--pc-follow-tips <文案> --force -o json`，只带要改的项。`--qr-code-url` 每次都要带，只改文案或开关时照抄读回来的地址；三段文案不能传空值（CLI 做不到清空文案，后台也不允许），入口文案最多 8 个字，两段弹窗文案最多 30 个字。见 channel-management.md「引导关注」
- 频道状态、开播状态、频道回调、PPT 设置：`channel`
- 广告（后台「营销互动 → 广告」页）：片头广告的内容（图片或视频广告、地址、时长、浏览器跳转链接）用 `player advert head-update -c <频道ID> --head-advert-type <IMAGE|FLV> --head-advert-media-url <地址> --head-advert-duration <秒> --head-advert-href <链接> --force`，暂停广告的图片和链接用 `player advert stop-update -c <频道ID> --stop-advert-image <图片地址> --stop-advert-href <链接> --force`，这两条都不要带 `--enabled`；只改开关才带 `--enabled <Y|N>`（`head-update` 还要带必填的 `--head-advert-type NONE`）。带了 `--enabled` 的那条命令只改开关，内容参数不生效。横幅广告的内容列表只读，用 `channel advert-list --channel-id <频道ID>`；横幅广告开关、图标广告开关和「允许关闭广告」没有命令；片头广告和暂停广告的内容、开关状态 CLI 都读不回来。见 player.md「广告」
- 频道装修、分发、监控配置、MR 创建、批量创建：`channel`
- 推流地址、推流密钥、直播状态、断流恢复、推流开关：`stream`
- 直播方式（后台的「直播」「伪直播」「拉流直播」「音频直播」，接口字段 `streamType`）：创建和批量创建建出来的都是普通直播，要切换用 `stream type-update -c <频道ID> --stream-type client|disk|pull|audio`，伪直播是 `disk`，见 streaming.md「直播方式」
- 转播频道、创建转播、查询转播关系：`transmit`
- 监控面板、持续看板：`monitor`
- 场景初始化、创建电商场景资源：`setup`

## 内容、回放和录制

- 回放列表、详情、标题、排序、开关、删除：`playback`
- 录制设置、录制文件、合并、转码、断点续录：`record`
- 研讨会要不要自动录制：`channel seminar-record get|update`（创建时是 `channel create --scene seminar --record-mode auto|manual`，见 `channel-management.md`）
- 文档、课件、多媒体资源关联：`document`
- 场次、场次外部 ID、场次回放/统计关联：`session`
- 素材库、素材分类、素材标签：`material`

## 观看页、播放器和访问控制

- 观看页菜单、分享、退出跳转、页面基础信息：`web`
- 后台「打赏」页的设置：读用 `donate config get -c <频道ID> -o json`；礼物打赏的开关、支付方式、礼物单位、现金礼物和积分礼物用 `donate config update`（每次都要带 `--gift-enabled`；带礼物选项的调用整份替换礼物设置，并且会把礼物打赏打开，所以 `--gift-enabled N` 只能单独用）。添加礼物、给礼物改名、改价、换图、启用或停用，是 `donate config update` 的 `--gifts`、`--point-gifts`（JSON 数组，整份写回，见 donate.md「礼物明细的写法」）；不是 `web donate good-update`，那条命令写的是旧版道具打赏，新版后台的「打赏」页不显示它写的礼物（见 web.md「观看页打赏」）。红包金额和最低打赏金额用 `web donate cash-update -c <频道ID> --cashes <六个金额> --cash-min <最低金额>`（必须带 `-c`，不带时改的是账号级的全局打赏设置），现金打赏开关 CLI 现在改不了。见 donate.md
- 播放器配置、Logo、水印、暖场、片头、暂停页：`player`
- 观看条件、鉴权、token、白名单观看模式：`watch-condition`。密码观看是 `--auth-type code` 加 `--auth-code`，不是单独的认证类型。
- 白名单成员、全局白名单、频道白名单：`whitelist`

## 聊天和互动

- 聊天消息、聊天记录、聊天开关、在线人数：`chat`
- 禁言、解禁、踢人、解踢、清空聊天：`chat`
- 严禁词的添加、查看、删除：`chat badword`
- 签到：`checkin`
- 问答卡：`qa`
- 问卷：`questionnaire`
- 抽奖、福袋、观众组、黑名单：`lottery`
- 打赏设置（`donate config get|update`）、打赏记录（`donate list`）：`donate`
- 互动脚本、互动监听事件、点赞、奖励消息：`interaction`
- 任务奖励（后台「营销互动 › 任务奖励」：活动列表，新建、修改、结束、删除活动）：读用 `interaction task-reward list -c <频道ID> -o json`（没有读单个活动的命令），`taskRule` 的 `1` 是解锁任务、`2` 是并行任务，`status` 的 `0` 是已结束、`1` 是未开始、`2` 是进行中；新建和修改用 `create` / `update`，规则写在 `--tasks-json` 里（达成条件 `sign` / `online` / `questionnaire`，奖励内容 `custom` / `nothing` / `cash` / `point` / `externalPoint`，现金金额的单位是分），这些结构 `--help` 不写，照 interaction.md「任务奖励」里的表填。见 interaction.md「任务奖励」

## 营销和商品

- 商品列表、创建、更新、删除、商品开关：`product`
- 用户说“观看页展示商品”“直播间显示商品列表”“打开商品库”：先用 `product enabled` 查询，必要时用 `product update-enabled --enabled Y` 打开；不要只创建或上架商品。
- 商品标签（频道商品标签的查询、新建、改名、删除）：`product channel-tag`；商品统计：`product stats`
- 商品设置（后台「商品设置」弹窗：推送规则、热卖特效等）：`product push-rule get|update`，见 products.md「商品设置」
- 商品的“跳转方式”（后台编辑商品页：弹出框打开 / 新窗口打开 / 当前窗口打开）是 `product add|update` 的 `--jump-way POP_UP|NEW_WINDOW|CURRENT_WINDOW`，从 `product list -o json` 的 `ext.jumpWay` 读回；`update` 不带它会清掉。见 products.md「跳转方式」
- 优惠券：`coupon`；按名称找券用 `coupon list --name`，用户说“可以加的优惠券”“未开始和进行中的券”（后台「选择优惠券」弹窗里的券）用 `coupon list --status VALID`，见 coupons.md「查询优惠券」
- 用户说“观看页展示优惠券”“直播间可领券”“打开领券入口”：先用 `coupon channel add` 绑定优惠券到频道，再用 `coupon channel enabled` 查询，必要时用 `coupon channel update-enabled --enabled Y` 打开；不要只创建账号级优惠券。
- 卡片推送、推送/取消/删除卡片：`card-push`
- 推广渠道：`promotion`
- 直播预约开关、短信提醒开关、预约提示文案、显示预约人数、自定义提醒及其回调地址：`channel booking`。预约记录的查询是 `statistics weixin-booking-list`。
- 直播预告 / 预告直播（后台「消息通知」页的「直播预告」页签，在本频道的直播中预告另一场直播）：预告了哪一场，读 `channel booking get --channel-id <频道ID> -o json` 的 `otherChannelIds`；没有能改预告的命令，添加、更换、移除要去后台。见 channel-management.md「预约与提醒开关、直播预告」
- 可以被预告的直播 / 后台「选择直播」列表（开播时间在现在之后的直播，按开播时间从早到晚）：`channel list --keyword <名称关键字> --order-by startTimeAsc --page <页码> --limit <每页条数>`。先加 `--order-by startTimeAsc` 再翻页，默认顺序是创建时间从新到旧，和后台对不上；CLI 不按开播时间筛选，要逐条看 `startTime`；`--keyword` 只按频道名称匹配。见 channel-management.md「可以被预告的直播」
- 邀请榜单、邀请销售、关注观众：`invite-sales`

## 观众、用户和平台账号

- 观众详情、观众列表、观众画像：`viewer`（频道的「观众设置」不在这个域，见上面「频道与直播」里的「观众设置」条目）
- 用户自定义字段、观众字段值：`custom-field`
- 平台账号信息、平台开关、平台回调、平台标签（账号级的标签定义，不是给频道贴标签）、主讲管理及主讲关联频道（`platform anchor`）：`platform`
- 主讲列表（一共多少个主讲、每位主讲是启用还是禁用、关联了几个频道、按昵称找主讲）：`platform anchor list -o json`，总数看 `totalItems`，`status` 的 `0` 是禁用、`1` 是启用，关联频道数看 `channelCount`，见 platform.md「主讲列表的返回字段」
- 主讲微信绑定 / 换绑的邀请链接和二维码图片：`platform anchor wechat-bind-qr-code --anchor-id <主讲ID> --output-file <图片路径> [--rebind]`，在本地生成 PNG，不访问图片服务；是否已绑定看 `platform anchor get` 的 `wxBound`
- 用户全局设置、子账号、组织、模板、账单、观看日志：`user`
- 全局账号设置、全局页面设置、全局鉴权：`global`
- 分组账号、资源分配、分组账单：`group`
- 伙伴账号、腾讯订单、客户注册：`partner`
- WebApp 角色和权限：`webapp`
- 全局机器人：`robot`
- 财务、账单、音视频审核：`finance`
- AI 数字人、AI 视频制作任务、下载视频成品和字幕：`ai`

## 统计和报表

- 直播统计、频道统计、观看日志导出：`statistics`
- 观众统计同时可能涉及：`viewer`、`statistics`
- 商品统计同时可能涉及：`product`、`statistics`

## 歧义处理

- 用户说“观看页”时，优先考虑 `web`；如果是播放器组件视觉配置，切到 `player`；如果是访问鉴权，切到 `watch-condition`。
- 用户说“聊天人数/在线人数”时，优先考虑 `chat`；如果是长期数据报表，切到 `statistics`。
- 用户说“回放文件”时，优先考虑 `record`；如果是观众可见回放列表或回放开关，切到 `playback`。
- 用户说“展示商品/优惠券”时，区分创建资源和观看页开关：商品走 `product update-enabled`，优惠券走 `coupon channel add` 加 `coupon channel update-enabled`。
- 用户说“用户”时，区分观众用户用 `viewer`，账号/子账号/组织用 `user`，平台账号信息用 `platform`。
- 用户说“主讲昵称”“主讲的名字”时，是主讲账号的 `nickname`（`chat role teacher-get` / `channel role teacher-list`），不是频道的 `publisher`（主持人）。
- 用户说“观众设置”“提问区标签”“观众头衔”“等级展示”时，是频道级的 `channel role viewer-get|viewer-update`（等级展示的开关是 `viewer-update --level-enabled <Y|N>`，不带它时每次都会把等级展示打开）：不是 `viewer` 域（观众详情、列表、标签），也不是 `viewer config`（账号级的观众体系配置）。这里的头衔是观众头衔，主讲、助教、嘉宾的头衔是 `chat role teacher-*`、`channel role account-*`。
- 用户说“标签”时，先分清对象：给频道贴标签用 `viewer label channel-ref add`，素材标签用 `material`，频道商品标签用 `product channel-tag`，平台标签用 `platform`。
- 用户说“密码观看”时，是 `watch-condition set --auth-type code --auth-code <密码>`，配合 `--rank 1 --enabled Y`。
- 用户说“直播预告”“预告直播”“预告了哪场直播”时，是频道预约设置里的 `otherChannelIds`（读 `channel booking get`）：不是 `user live-calendar`（账号的直播日历，只读），也不是直播预约开关（`channel booking update`）。
- 用户说“和后台列表的某一页对不上”“按后台的顺序列直播”时：`channel list` 默认按创建时间从新到旧，先按后台那张列表的排序加 `--order-by`（开播时间从早到晚是 `startTimeAsc`），再翻页。
- 用户说“实时字幕”时，先分清三样：开播端能不能用实时字幕（后台「角色权限 → 功能配置」里的「实时字幕」）是 `channel role config-update` 的 `asrFunctionEnabled`；频道「字幕」页的实时字幕开关是 `channel subtitle config-update --real-time-subtitle-enabled Y|N`；开播端的实时字幕入口显不显示是 `channel subtitle client-enabled-update --enabled Y|N`。三者不是一回事，见 channel-management.md「角色权限-功能配置」。
- 用户说卡片推送的“跳转方式”“弹窗打开 / 当前页打开 / 新页面打开”时，是 `card-push create|update` 的 `--redirectType`：弹窗打开是 `iframe`，当前页打开是 `current`，新页面打开是 `tab`，不要按字面猜（`--help` 只列了 `iframe|tab`，没有 `current`）。见 card-push.md「创建卡片」。这是卡片推送的；商品的跳转方式是 `product add|update --jump-way`，不要混用
- 用户说卡片推送的“扫码类型”“自定义二维码”“二维码图片”“渠道活码”时，是 `card-push create|update` 的 `--qrCodeImage`（自定义二维码，本地图先用 `web image-upload --type commonImage` 上传成地址）和 `--weixinWordQrCodeId`（企业微信渠道活码的 ID）；二维码卡片（`--cardType qrCode`）没有跳转外链，`create` 不需要 `--link`，`update` 改它的任何一项都要带上 `--cardType qrCode`。见 card-push.md「二维码卡片」
- 用户说“任务奖励”“解锁任务”“并行任务”“达成条件”“奖励份数”时，是 `interaction task-reward`（后台「营销互动 › 任务奖励」）：不是 `interaction subscribe --task-list`（监听订阅的任务类型，类型名是 `signCount`、`onlineTime`，和任务奖励达成条件的 `sign`、`online` 不是一个词表，照着写会被拒），也不是 `interaction event`（按时间监听一次的互动事件）。
- 用户说“删除、停止、关闭、推送、导入、合并、转码”时，先判断风险并确认，再执行。
