# 上游同步：2026-12-22

## 基准与边界

- 项目关系：Cherry Studio 是功能完整版上游；Cherry Lite 是保留对话、翻译及其可选工具的裁剪版。本次继续按 Lite 架构回移修复，不直接合并上游主分支。
- 上次同步基准：Cherry Studio `8b3b0f4dacc2771c9509c09b7c15fb525bc8629c`（2026-11-09，v2.1.10，见 [2026-11-09 同步记录](./UPSTREAM_SYNC_2026-11-09.md)）。
- 本次审阅上限：Cherry Studio `79e4aeac8fc4a90f9cf5179e58b1fd58f7f6b229`（2026-12-22，v2.2.10 后 main）。
- 审阅区间：`8b3b0f4d..79e4aeac8f`，共 2087 个提交。这不是全量合并，本轮自动回移并适配了 57 个与 Lite 保留范围兼容的上游提交，其余提交（尤其是已裁剪模块与需要跟随上游大规模重构的提交）未纳入。
- Lite 起点：`d854e7357b`（v2.1.10 同步合并）；工作分支：`sync/upstream-2026-12-22`。

## 已回移内容

### 翻译、划词、快捷助手与输入框

| 修复 | 上游出处 |
| --- | --- |
| 删除已选中的自定义翻译语言后，修复目标语言、源语言、双向语言对及划词语言偏好；启动时恢复历史脏数据 | `b8439a9f62` |
| 开始编辑消息后立即输入的按键不再丢失 | `e8ef0474c2` |
| 快捷助手窗口关闭时释放按窗口持有的资源；响应面板跟随应用缩放 | `64383301b5`、`46824d1290` |
| 模型速度滑块拖动反馈更平滑；tooltip 按内容居中；input-group 焦点保持 | `f0f690d7bf`、`0e9b4eb828`、`b1d344c50e` |

### 聊天、消息、Markdown 与界面

| 修复 | 上游出处 |
| --- | --- |
| 编辑消息后刷新渲染消息列表 | `9fabd8fc42` |
| 聊天气泡、消息流程、分支面板与右侧栏：浏览器调整条全高可拖拽，分支面板菜单层级正确 | `20656fa020`、`9b0fdbff5a` |
| Markdown：className 运行时安全、代码块禁用连字、KaTeX 公式编号不重叠 | `25f315c071`、`e99451ef5e`、`cc62723af7` |
| Markdown 导出：处理引用时保留代码、行内代码、缩进和嵌套代码 | `05453d0471`、`e1a57b0326`、`febc55844a` |
| 错误块悬停关闭按钮、错误详情大整数/共享引用序列化、诊断 BigInt 序列化 | `9a062fdb01`、`b92f59ccef`、`56d0917f87`、`1f21087df1` |
| 本地文件预览、HTML 产物弹窗避开原生窗口按钮、favicon 深色模式可见 | `2a81b0e0ed`、`e4dbc9fa95` |
| 文件树图标离线打包等 UI 修复 | `2deaaffaa1` |

### 模型调用、提供方与流式

| 修复 | 上游出处 |
| --- | --- |
| 流式响应按命名空间合并推理块的 providerMetadata | `411ad66ad9` |
| OpenAI 兼容接口只序列化一个输出 token 限制字段；DashScope qwen-long 纯文本消息序列化为字符串 | `80a6f8dca1`、`6fe4551fef` |
| CherryIN Nano Banana 2.1 图片生成路由到 Gemini；SiliconFlow 缺省 MOSS 图片尺寸 | `7b8ddea46b`、`ba3459bfdc` |
| Provider Registry 为 AiHubMix Gemini 4 系列启用原生搜索 | `78d3d5c2b3` |
| preload 共享一个 IpcApi 事件监听器 | `2ebbedefc2` |

### 搜索、文件、OCR 与预览

| 修复 | 上游出处 |
| --- | --- |
| 话题消息全文搜索支持多语言（西里尔文等）并保留数字/带空格比较文本、邮箱自动链接 | `b94c117a89`、`d50690cbe8`、`39a074fbb0` |
| 关键词搜索保留组合附加符；设置搜索框隐藏原生清除按钮；文件扩展名忽略父目录中的点 | `c30954f423`、`2dc66685f4`、`9cb3dd2af6` |
| 文件名去除尾部空白/截断后拒绝 Windows 设备名；原子写入保留目标文件权限并跟随符号链接目标 | `5e92269c6d`、`d51bfbe279`、`68090ff62f` |
| filesystem MCP 删除符号链接时只删除链接本身；OCR 增加 PaddleOCR-VL 图片 OCR 模型选项 | `2ee5fd01a9`、`1a129b9a49` |
| 文件处理识别带参数的 ZIP 类型、MinerU prepare 缺少 data_id 时生成 data_id；文件存储清理后恢复临时目录 | `7dbfb6d1da`、`6573328b5d`、`0c701710ea` |
| 远程抓取超限错误报告已接收字节数 | `d44edbd63a` |
| 图像预览适配小尺寸 SVG；网页搜索提取文章保留表格列、Serply 查询保留标点 | `b64f9e6de6`、`19805be774`、`a0da40cb78` |

### 数据、备份、日志与基础设施

| 修复 | 上游出处 |
| --- | --- |
| 备份恢复失败以可读对话框展示；备份管理选择中移除已删除文件 | `220b7a6e6e`、`2109a4780d` |
| 空请求归档清理保留已归档项 | `6413762c62` |
| 日志轮转命名 `*.N.log` 且不再整文件读取；用量预算通知只汇总当天 token | `d28038e14f`、`f7408c7f16` |
| API 工具函数：`withoutTrailingSharp` 返回字符串、拼接 API Key 保留反斜杠转义 | `745a7b4c5d`、`44f86873e9` |
| Python 执行响应校验发送方；窗口管理器在 macOS 启用原生滚动回弹 | `b1c8a59fea`、`57229367d0` |

## Lite 适配

- 新增 `src/main/data/db/sqliteFunctions.ts`：Lite 没有上游完整版 `sqliteFunctions.ts`，本轮只保留 `unicode_lower` 与 `search_regexp`，在 `DbService` 和测试数据库初始化时注册，以支持 multilingual FTS 搜索回移。
- 新增 `src/main/data/translateLanguagePreferences.ts`：补齐删除翻译语言后的偏好修复 helper，并接入 `PreferenceService` 与翻译语言 API handler。
- `filename.ts` 补充 `WINDOWS_RESERVED_NAMES` 常量，使最终截断后再次校验保留设备名。
- 适配 `filesystem.test.ts` 的 `handleDeleteTool` 调用、`FileProcessingSettings` 中 PaddleOCR-VL 选项断言，以及 `fs.errno-warn.test.ts` 对 `stat` mock 的真实透传。
- 适配 `remoteFetch` 超限错误断言。
- 回退 `58fda9a16b` 对 `tailwind.css` 追加的 KaTeX CSS import：Lite 的聊天 Markdown 已通过 `@cherrystudio/ui/components/composites/markdown/styles` 加载 KaTeX 样式，该 Tailwind/PostCSS 链路在开发模式会解析失败；本轮不重复导入。

## 继续排除

- 不同步新增 Agent、Skills、Computer Use、知识库、笔记、绘画、MiniApp、插件/扩展市场、远程控制、设备配对（Phone Remote）、定时任务、云账户/托管模型、上游遥测及发布流水线。
- 不引入上游语音、实时音视频与 TTS 新功能；不恢复 RegionService 云端地理探测。
- 不跟随上游工具链升级（Node 26、Electron 45.8、Vite 8 等），保持 Lite 依赖集合。
- 不引入需要上游重构中间提交才能应用的改动；这批提交留在后续同步队列按功能域手工移植。

## 未纳入本轮（后续建议）

以下保留范围内的修复因 Lite 文件偏离上游（中间重构差异或上游同批修改同一文件）未能在本轮自动应用，建议下一轮按区域手工移植：

- 翻译流式输出：`9d4e33c2cb`、`85215bb9c9`、`caf76dacd1`、`8b5673b952`
- 输入框/消息/流式：`1be5c1169b`、`5d89dbebfd`、`281ae2f0f5`（已被上游 `c1e57d256c` 部分回退）、`11cd5cb671`、`e340450843`、`34f1914303`、`db0feaf480`、`0da2494038`
- MCP：`ca9b7a6592`、`587222cea4`、`d82e6d4bc5`、`7e34f347f4`、`20a361708c`
- 模型/提供方：`7f5c102d92`、`e724a534e5`、`923021dc39`、`89b020d591`、`c12fe03d82`、`cc30656722`
- 其它保留范围内修复：`9af6a7bee1`、`7ec0392150`、`fa94da295c`、`43ee260906`、`f84339b083`

## 验证

使用 Node.js 24.11.1、pnpm 11.8.0。

- `pnpm typecheck`（Main / Renderer / aiCore）：通过。
- 全量 Vitest：`pnpm exec vitest run --maxWorkers=4 --silent=true`，1301 个测试文件全部通过；16060 项通过、65 项跳过。
- `pnpm i18n:check`：通过。
- `biome format`（本轮变更文件）：无需要修复格式。
- `oxlint --deny-warnings`（本轮变更的 TS/JS 文件）：0 警告、0 错误。
- `eslint`（本轮变更的 TS/JS 文件）：0 错误，1 条既有警告（`CommandMenus.tsx` 的 `React.cloneElement` 提示）。
- 未执行：`pnpm build`（Electron 打包）、完整 e2e、正式签名/公证。
